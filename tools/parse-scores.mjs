// node tools/parse-scores.mjs <year> <saved page text or JSON> [more files]  ->  data/scores-<year>.json
// Qualifying scores (60 arrows, 11 = X) from https://info.ianseo.net/26LAC/ (2026) and /25LAC/ (2025).
// When a division is in two files, the longer reading is kept, in case one was cut off.
import fs from "node:fs"; import { flipName, key } from "../js/import.js"; import { LANCASTER_DIVS as D } from "../js/events.js";
const code = Object.fromEntries(Object.entries(D).map(([c, d]) => [key(d.name), c])), out = {}, year = process.argv[2]; let bad = [];
for (const f of process.argv.slice(3)) {
  let t = fs.readFileSync(f, "utf8"); try { t = JSON.parse(t).map(x => x.text || "").join("\n"); } catch {}
  if (/\[cut off here/.test(t)) console.log("NOTE: cut off:", f);
  let d = null; const got = {};
  for (const l of t.split("\n")) {
    const h = l.match(/^(.+?) \[OFFICIAL/); if (h) { d = code[key(h[1])] || null; if (d) got[d] = {}; continue; }
    if (!d || !/^\d+ \d+[A-Z] /.test(l)) continue;
    const m = l.match(/^(\d+) \d+[A-Z] (.+?) ([A-Z]{2,3}(?:-[A-Z]{2})?) (?:.*?)(\d+)\/ ?\d+ (\d+) (\d+) (\d+)/);
    if (!m) { bad.push(l); continue; }
    /* "DE LA CRUZ Maria" -> surname is the leading run of capitals */
    const w = m[2].split(" "); let k = 0; while (k < w.length - 1 && w[k] === w[k].toUpperCase()) k++;
    got[d][m[1]] = [flipName(`${w.slice(0, k).join(" ")}, ${w.slice(k).join(" ")}`), +m[5], +m[6], +m[7]];
  }
  for (const [k, r] of Object.entries(got)) if (Object.keys(r).length > Object.keys(out[k] || {}).length) out[k] = r;
}
const list = Object.entries(out).flatMap(([d, r]) => Object.values(r).map(([n, s, x, t]) => ({ n, d, s, x, t })));
fs.writeFileSync(new URL(`../data/scores-${year}.json`, import.meta.url), JSON.stringify(list));
for (const [d, r] of Object.entries(out)) { const v = Object.values(r); console.log(d, v.length, "top", v[0][0], v[0][1], "low", v.at(-1)[1], "last pos", Object.keys(r).at(-1)); }
console.log("total", list.length, "unread", bad.length, bad.slice(0, 12));
