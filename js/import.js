/* Turns pasted text into archers and scores. */
export const fold = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase()
  .replace(/ø/g, "o").replace(/đ/g, "d").replace(/ł/g, "l").replace(/ß/g, "ss").replace(/æ/g, "ae");
export const key = s => fold(s).replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
const sorted = s => key(s).split(" ").sort().join(" ");
const small = new Set(["de", "da", "di", "du", "van", "von", "der", "den", "la", "le"]);
function nice(s) {
  s = s.replace(/\s+/g, " ").trim();
  const flat = s === s.toLowerCase() || (s === s.toUpperCase() && s.replace(/[^A-Z]/g, "").length > 2);
  return flat ? s.toLowerCase().replace(/(^|[\s'’-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()) : s;
}
export function flipName(s) {
  const i = s.indexOf(","); if (i < 0) return nice(s);
  const last = s.slice(0, i).trim(), first = s.slice(i + 1).trim();
  return `${nice(first)} ${small.has(last) ? last : nice(last)}`.trim();
}
const LINE = /^(Mon|Tues|Wednes|Thurs|Fri|Satur|Sun)day,?\s+\d{1,2}:\d{2}\s*[AP]M$/i;
const line = s => { const m = s.match(/^(\w{3})\w*,?\s+0?(\d{1,2}):(\d{2})\s*([AP]M)$/i); return m ? `${m[1]} ${m[2]}:${m[3]} ${m[4].toUpperCase()}` : s; };

/* The Academy's registration page, copied whole: division, then name / line time pairs. */
/* The same name twice in a division is one person entered twice, so the extra is left out. "twins" lists names known to be two people */
export function parseRegistrations(text, divisions, twins = []) {
  const two = new Set(twins.map(key));
  const L = String(text).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const byName = Object.fromEntries(Object.entries(divisions).map(([c, d]) => [key(d.name), c]));
  const out = [], skipped = {}; let div = null, head = null; const seen = {};
  for (let i = 0; i < L.length; i++) {
    if (LINE.test(L[i + 1] || "")) {
      if (!head) continue;
      if (!div) { skipped[head] = (skipped[head] || 0) + 1; i++; continue; }
      const n = flipName(L[i]), base = `${div}-${key(n).replace(/ /g, "-") || "x"}`;
      seen[base] = (seen[base] || 0) + 1;
      if (seen[base] > 1 && !two.has(key(n))) { i++; continue; }
      out.push({ id: seen[base] > 1 ? `${base}-${seen[base]}` : base, n, d: div, t: line(L[i + 1]) }); i++;
    } else if (!L[i].includes(",") && !LINE.test(L[i])) { head = L[i]; div = byName[key(L[i])] || null; }
  }
  return { list: out, skipped };
}

/* New list replaces the old one, but archers who vanish are kept and marked out so picks never break. */
/* A pick of an extra entry that has since been taken off counts as a pick of the archer */
export const realId = (id, byId) => { const b = id && !byId[id] ? id.replace(/-\d+$/, "") : id; return b && byId[b] ? b : id; };
export function mergeRoster(prev, fresh) {
  const F = new Map(fresh.map(a => [a.id, a])), P = new Set(prev.map(a => a.id));
  const gone = prev.filter(a => !F.has(a.id)).map(a => ({ ...a, out: true }));
  return { list: [...fresh, ...gone], added: fresh.filter(a => !P.has(a.id)).length, removed: gone.filter(a => !prev.find(p => p.id === a.id).out).length };
}

export function findArcher(name, pool) {
  const k = key(name), so = sorted(name);
  let h = pool.filter(a => key(a.n) === k); if (h.length === 1) return h[0]; if (h.length) return null;
  h = pool.filter(a => sorted(a.n) === so); return h.length === 1 ? h[0] : null;
}

/* Pasted results in official order. One archer per line: optional place, name, score, 11s, 10s
   (tabs, commas or spaces). "Last, First" works too. */
export function parseScores(text, pool, max = 660) {
  const q = {}, missed = [], bad = []; let o = 0;
  for (const raw of String(text).split(/\r?\n/)) {
    const s = raw.trim(); if (!s || !/\d/.test(s) || !/\p{L}/u.test(s)) continue;
    const m = s.match(/^\s*(?:\d+(?:st|nd|rd|th)?[.)]?[\s,]+)?(\D*?\p{L}[^\d]*?)[\s,]+(\d+)(?:[\s,]+(\d+))?(?:[\s,]+(\d+))?\s*$/iu);
    if (!m) { bad.push(s); continue; }
    if (+m[2] > max || +m[3] > 60 || +m[4] > 60) { bad.push(s); continue; }
    const name = m[1].replace(/[\t]+/g, " ").replace(/,\s*$/, "").trim(), a = findArcher(name, pool); o++;
    if (!a) { missed.push(name); continue; }
    if (q[a.id]) { bad.push(s + " (listed twice)"); continue; }
    q[a.id] = { s: +m[2], x: +(m[3] || 0), t: +(m[4] || 0), o };
  }
  return { q, missed, bad };
}

/* "DE LA CRUZ Maria" or "SEE II Dorman": the surname is the leading run of capitals */
export function capsName(s) {
  const w = s.trim().split(/\s+/); let k = 0; while (k < w.length - 1 && w[k] === w[k].toUpperCase()) k++;
  const last = w.slice(0, k), suf = /^(JR|SR|II|III|IV)\.?$/i, end = last.length > 1 && suf.test(last.at(-1)) ? last.pop() : "";
  const n = flipName(`${last.join(" ")}, ${w.slice(k).join(" ")}`); return end ? `${n} ${/^[JS]R/i.test(end) ? nice(end.replace(".", "").toLowerCase()) : end.toUpperCase()}` : n;
}
/* Name, then country or state, as ianseo prints them */
function splitCountry(s) {
  const m = s.match(/^(.+?) US-[A-Z]{2}(?= |$)/) || s.match(/^(.+?) USA Usa/) || s.match(/^(.+) [A-Z]{3} \S/);
  return m ? m[1] : null;
}
/* A whole ianseo qualification page, copied with select all. Works whether cells arrive on one line or several.
   Returns { year, divs: { code: { arrows, rows: [{ n, s, x, t, o }] } }, other: [divisions we don't use] } */
export function parseIanseo(text, divisions) {
  const L = String(text).split(/\r?\n/), code = Object.fromEntries(Object.entries(divisions).map(([c, d]) => [key(d.name), c]));
  const year = +(String(text).match(/(20\d\d)\s+Lancaster Archery Classic/i) || [])[1] || null, parts = [], other = [];
  L.forEach((l, i) => { const h = l.trim().match(/^([^\d\[(]+?)\s*[\[(]?[^\[(]*\bAfter\s+(\d+)\s+Arrows/i);
    if (h) parts.push({ name: h[1].replace(/\s+(UN)?OFFICIAL$/i, "").trim(), arrows: +h[2], from: i + 1 }); });
  const divs = {};
  parts.forEach((p, k) => {
    const c = code[key(p.name)]; if (!c) { other.push(p.name); return; }
    const body = L.slice(p.from, parts[k + 1] ? parts[k + 1].from - 1 : L.length).join(" ").replace(/\s+/g, " "), rows = [];
    for (const m of body.matchAll(/(?:^| )(\d{1,3}) (?:(\d{1,3}[A-Z]) )?([^\d]+?) (\d{1,3})\/ ?\d+ (\d{1,3}) (\d{1,2}) (\d{1,2})(?= |$)/g)) {
      const nm = splitCountry(m[3]); if (nm && +m[5] > 0) rows.push({ n: capsName(nm), s: +m[5], x: +m[6], t: +m[7], o: rows.length + 1, pos: +m[1], tg: m[2] || "" }); }
    if (!divs[c] || rows.length > divs[c].rows.length) divs[c] = { arrows: p.arrows, rows };
  });
  return { year, divs, other };
}

const bare = n => key(n).replace(/\b(jr|sr|ii|iii|iv)\b/g, "").trim().split(/\s+/).sort().join(" ");
const dist = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const r = [i]; for (let j = 1; j <= b.length; j++) r[j] = Math.min(p[j] + 1, r[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = r; } return p[b.length]; };

const NICK = ["william bill will billy", "robert bob rob bobby", "michael mike mick", "james jim jimmy jamie", "joseph joe joey", "thomas tom tommy", "richard rick dick rich ricky", "charles chuck charlie chas", "daniel dan danny", "david dave", "steven stephen steve", "christopher chris topher", "matthew matt", "anthony tony", "edward ed eddie ted", "kenneth ken kenny", "timothy tim", "gregory greg", "ronald ron ronnie", "donald don donnie", "john jack johnny jon jonathan", "andrew andy drew", "benjamin ben", "samuel sam", "nicholas nick", "alexander alex", "zachary zach zack zac zak", "jeffrey jeff geoffrey", "lawrence larry", "gerald jerry", "patrick pat", "frederick fred", "elizabeth liz beth lisa", "katherine kate kathy katie kat catherine", "jennifer jen jenny", "jessica jess", "samantha sam", "rebecca becky", "deborah debbie deb debra", "susan sue", "patricia pat patty", "kimberly kim", "alexandra alex lexi", "philip phil phillip", "vincent vince", "raymond ray", "peter pete", "douglas doug", "terrance terry terence", "leonard len leo"].map(x => new Set(x.split(" ")));
/* Close enough to be worth asking about: a typo, a nickname, an initial, or an extra middle name */
export function alike(p, r) {
  const T = n => key(n).replace(/\b(jr|sr|ii|iii|iv)\b/g, "").trim().split(/\s+/), a = T(p), b = T(r), A = a.join(" "), B = b.join(" ");
  const [s, l] = a.length <= b.length ? [a, b] : [b, a]; if (s.length > 1 && s.every(x => l.includes(x))) return true;
  if (dist(A, B) <= 2) return true;
  const fa = a[0], fb = b[0], la = a.at(-1), lb = b.at(-1), first = fa === fb || fa.startsWith(fb) || fb.startsWith(fa) || NICK.some(n => n.has(fa) && n.has(fb));
  return first && (la === lb || (la.length > 4 && dist(la, lb) <= 2) || (a.length + b.length > 4 && (a.slice(1).includes(lb) || b.slice(1).includes(la))));
}

/* Pairs one division's rows with the archer list. Rows nobody matches still count for ranking, under an "x-" id with
   the name kept in names. alias = { pasted name: archer id } from earlier hand matches. */
export function matchDivision(rows, div, list, alias = {}) {
  const pool = list.filter(a => a.d === div), used = new Set(), q = {}, names = {}, miss = [], hit = new Map();
  const group = (L, f) => { const m = new Map(); L.forEach(x => { const k = f(x.n); m.has(k) ? m.get(k).push(x) : m.set(k, [x]); }); return m; };
  const take = (r, a) => { if (hit.has(r) || used.has(a.id)) return; hit.set(r, a); used.add(a.id); };
  /* Two people can share a name, so those are remembered by name and target */
  const same = group(rows, key), link = r => same.get(key(r.n)).length > 1 ? `${key(r.n)}@${r.tg || r.o}` : key(r.n);
  rows.forEach(r => { const a = alias[link(r)] && pool.find(a => a.id === alias[link(r)]); if (a) take(r, a); });
  for (const f of [key, bare]) { const R = group(rows, f), P = group(pool, f); for (const [k, rs] of R) if (rs.length === 1 && (P.get(k) || []).length === 1) take(rs[0], P.get(k)[0]); }
  const late = []; rows.forEach(r => { const a = hit.get(r); if (a) q[a.id] = { s: r.s, x: r.x, t: r.t, o: r.o }; else late.push(r); });
  for (const r of late) {
    let id = `x-${div}-${key(r.n).replace(/ /g, "-") || "x"}`; while (q[id]) id += "-2";
    q[id] = { s: r.s, x: r.x, t: r.t, o: r.o }; names[id] = r.n;
    const near = pool.filter(a => !used.has(a.id) && alike(a.n, r.n)).slice(0, 5).map(a => a.id);
    const elsewhere = list.find(a => a.d !== div && bare(a.n) === bare(r.n)); miss.push({ id, n: r.n, link: link(r), tg: same.get(key(r.n)).length > 1 ? r.tg : "", s: r.s, o: r.o, near, elsewhere: elsewhere ? elsewhere.d : null });
  }
  return { q, names, miss, matched: Object.keys(q).length - miss.length };
}
/* New scores over old ones. Placeholder rows are rebuilt from each paste, so they never pile up. */
export function mergeResults(r, m, alias = {}) {
  const q = Object.fromEntries(Object.entries(r.q || {}).filter(([id]) => !id.startsWith("x-"))); return { ...r, q: { ...q, ...m.q }, names: m.names, alias: { ...(r.alias || {}), ...alias } };
}
