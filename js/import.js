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
export function parseRegistrations(text, divisions) {
  const L = String(text).split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const byName = Object.fromEntries(Object.entries(divisions).map(([c, d]) => [key(d.name), c]));
  const out = [], skipped = {}; let div = null, head = null; const seen = {};
  for (let i = 0; i < L.length; i++) {
    if (LINE.test(L[i + 1] || "")) {
      if (!head) continue;
      if (!div) { skipped[head] = (skipped[head] || 0) + 1; i++; continue; }
      const n = flipName(L[i]), base = `${div}-${key(n).replace(/ /g, "-") || "x"}`;
      seen[base] = (seen[base] || 0) + 1;
      out.push({ id: seen[base] > 1 ? `${base}-${seen[base]}` : base, n, d: div, t: line(L[i + 1]) }); i++;
    } else if (!L[i].includes(",") && !LINE.test(L[i])) { head = L[i]; div = byName[key(L[i])] || null; }
  }
  return { list: out, skipped };
}

/* New list replaces the old one, but archers who vanish are kept and marked out so picks never break. */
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
