// node tools/make-places.mjs <file with rows "source|place|LAST First;LAST First">  ->  data/places.json, { place: [name keys] }
// place = "US-TX" or a three-letter country code, as ianseo prints them. Sources, best first: L26 and L25 (Lancaster), 2026 and 2025 (Vegas).
// Only names already in our saved score files are kept, so nobody from a youth class is listed.
import fs from "node:fs"; import { capsName } from "../js/import.js"; import { nameKey, wordsOf } from "../js/places.js";
const J = f => JSON.parse(fs.readFileSync(new URL("../data/" + f, import.meta.url))), V = J("vegas.json");
const FIX = { "Ryan Booth": "US-TX" };   /* told to us, and wins over any results page */
const known = new Set([...J("scores-2026.json"), ...J("scores-2025.json")].map(r => nameKey(r.n)).concat(Object.values(V).flat().map(r => nameKey(r[0]))));
const src = { L26: new Map(), L25: new Map(), 2026: new Map(), 2025: new Map() };
for (const l of fs.readFileSync(process.argv[2], "utf8").split("\n")) { const [s, p, names] = l.split("|"); if (!src[s]) continue;
  for (const n of names.split(";")) { const k = nameKey(capsName(n)); if (known.has(k)) (src[s].get(k) || src[s].set(k, new Set()).get(k)).add(p); } }
const at = {}, unclear = [];
for (const k of known) for (const s of ["L26", "L25", "2026", "2025"]) { let S = [...(src[s].get(k) || [])]; if (S.length > 1) S = S.filter(p => p !== "USA");
  if (S.length > 1) { const other = Object.values(src).filter(m => m !== src[s]).flatMap(m => [...(m.get(k) || [])]), both = S.filter(p => other.includes(p)); if (both.length === 1) S = both; }   /* two homes listed: the one another event agrees with */
  if (S.length > 1) { unclear.push(k); break; }
  if (S.length && (!at[k] || at[k] === "USA")) at[k] = S[0]; }
for (const [n, p] of Object.entries(FIX)) at[nameKey(n)] = p;
/* An archer on this year's list may leave out a middle name: same first name, every word of the shorter name in the longer, and only one such person */
const list = J("lancaster-2027.json").list, taken = new Set(list.map(a => nameKey(a.n))), long = Object.keys(at).filter(k => !taken.has(k)), full = new Map();
for (const m of Object.values(src)) for (const k of m.keys()) full.set(k, k); let loose = 0;
const firsts = new Map(); for (const l of fs.readFileSync(process.argv[2], "utf8").split("\n")) for (const n of (l.split("|")[2] || "").split(";")) if (n) { const f = capsName(n); firsts.set(nameKey(f), wordsOf(f)[0]); }
for (const a of list) { const k = nameKey(a.n), t = wordsOf(a.n); if (at[k] || unclear.includes(k) || t.length < 2) continue;
  const m = long.filter(j => { const u = j.split(" "), [x, y] = t.length < u.length ? [t, u] : [u, t]; return x.length > 1 && x.length < y.length && firsts.get(j) === t[0] && x.every(w => y.includes(w)); });
  if (m.length === 1) { at[k] = at[m[0]]; loose++; } }
const out = {}; Object.keys(at).sort().forEach(k => (out[at[k]] ??= []).push(k));
fs.writeFileSync(new URL("../data/places.json", import.meta.url), JSON.stringify(out));
console.log("names", Object.keys(at).length, "places", Object.keys(out).length, "loose", loose, "unclear", unclear.length);
console.log(Object.keys(out).filter(p => !p.startsWith("US-")).sort().join(" "));
