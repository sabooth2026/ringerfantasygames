/* Projections from past qualifying scores: last year's, or the year before for archers who weren't there. Used by tools/add-projections.mjs and when a commissioner saves a new archer list.
   Each division is played out many times: last year's score, plus normal year-to-year swing, gives a qualifying score; then the
   bracket and shoot-up are played as 12-arrow matches, scored with the league's own points, and averaged.
   Archers with no usable score take part as a random member of last year's field, but get no projection of their own. */
import { key } from "./import.js?v=8"; import { seedOrder } from "./engine.js?v=8";
/* Year-to-year change in points dropped, and shot-to-shot scatter. Checked by projecting 2026 from 2025 scores:
   959 archers, correlation .74 with the qualifying and cut points they really earned. */
const MAX = 660, FORM = .18, LUCK = 1.2;
/* Scores carry over between divisions that shoot the same kind of bow */
const STYLE = { OP: "open", WOP: "open", MOP: "open", OPEN: "open", WO: "open", MO: "open", WMO: "open", SO: "open", BH: "bh", WBH: "bh", RC: "rc", WRC: "rc", MRC: "rc", BB: "bb", WBB: "bb", LB: "lb",
  V_open: "open", V_bh: "bh", V_rc: "rc", V_bb: "bb" };   /* The Vegas Shoot, already turned into a Lancaster-style score */
/* One entry of an event's "past" list, with its file loaded, in the shape addProjections wants */
export const pastScores = (x, data) => ({ year: x.year, vegas: !!x.vegas, scores: x.vegas ? data[x.year].map(([n, d, s, t, xs]) => ({ n, d, s, vg: [t, xs] })) : data });
const nameKey = n => key(n).replace(/\b(jr|sr|ii|iii|iv)\b/g, "").trim().split(/\s+/).sort().join(" ");
const median = L => { const s = [...L].sort((a, b) => a - b); return s[s.length >> 1]; };

/* { archerId: { s, d } }: the score from one year and the division it was shot in. Unclear names are left out;
   their ids go in "unclear" so that an older year can't fill them in by mistake. */
export function lastYear(list, scores, unclear = new Set()) {
  const byDiv = {}; scores.forEach(r => (byDiv[r.d] ??= []).push(r.s));
  const mid = Object.fromEntries(Object.entries(byDiv).map(([d, L]) => [d, median(L)]));
  const S = new Map(), count = {}, out = {};
  for (const r of scores) if (r.s >= .6 * mid[r.d]) { const k = nameKey(r.n) + "|" + STYLE[r.d]; S.has(k) ? S.get(k).push(r) : S.set(k, [r]); }   /* far below the field = didn't finish */
  /* Someone may leave out a middle name or second surname in one place: same first name, and every word of the shorter name is in the longer */
  const words = n => key(n).replace(/\b(jr|sr|ii|iii|iv)\b/g, "").trim().split(/\s+/), taken = new Set(list.map(a => nameKey(a.n) + "|" + STYLE[a.d])), long = [...S].filter(([k]) => !taken.has(k)).map(([k, v]) => [v[0].n, STYLE[v[0].d], v]);
  const loose = a => { const t = words(a.n), m = long.filter(([n, st]) => { if (st !== STYLE[a.d]) return false; const u = words(n), [x, y] = t.length < u.length ? [t, u] : [u, t]; return x.length > 1 && x.length < y.length && t[0] === u[0] && x.every(w => y.includes(w)); }); return m.length === 1 ? m[0][2] : []; };
  for (const a of list) if (!a.out) { const k = nameKey(a.n) + "|" + a.d; count[k] = (count[k] || 0) + 1; }
  for (const a of list) { if (a.out) continue; if (count[nameKey(a.n) + "|" + a.d] > 1) { unclear.add(a.id); continue; }
    const h = S.get(nameKey(a.n) + "|" + STYLE[a.d]) || loose(a), same = h.filter(r => r.d === a.d), use = same.length ? same : h;
    if (use.length === 1) out[a.id] = { s: use[0].s, d: use[0].d, ...(use[0].vg ? { vg: use[0].vg } : {}) }; else if (use.length) unclear.add(a.id); }
  return out;
}

/* field: one entry per archer: null, a score from last year, or { s, old: true } for a score from the year before */
export function simulate(field, pastDrops, div, sc, runs, rnd) {
  const gauss = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(6.283185307 * rnd());
  const n = field.length, tot = new Float64Array(n), cut = div.cut, order = seedOrder(cut), drop = new Float64Array(n), scr = new Float64Array(n), idx = Array.from({ length: n }, (_, i) => i);
  const known = field.map(f => f == null ? null : Math.log(MAX - (f.s ?? f) + 1)), form = field.map(f => f && f.old ? FORM * 1.4 : FORM), fieldMean = pastDrops.reduce((a, x) => a + Math.log(x + 1), 0) / pastDrops.length;
  const mu = known.map(k => k == null ? null : k + .12 * (fieldMean - k));   /* extreme years drift back toward the field */
  const shoot = i => { const m = drop[i] / 5; return Math.max(0, Math.round(m + gauss() * Math.sqrt(m * LUCK + .05))); };
  const beats = (a, b) => { const x = shoot(a), y = shoot(b); return x < y || (x === y && rnd() < .5); };
  for (let r = 0; r < runs; r++) {
    for (let i = 0; i < n; i++) { const base = mu[i] == null ? Math.log(pastDrops[Math.floor(rnd() * pastDrops.length)] + 1) : mu[i];
      drop[i] = Math.max(.3, Math.exp(base + gauss() * form[i]) - 1);
      scr[i] = Math.max(0, Math.round(drop[i] + gauss() * Math.sqrt(drop[i] * LUCK + .05))) + rnd() * .9; }
    idx.sort((a, b) => scr[a] - scr[b]);
    for (let k = 0; k < Math.min(n, sc.qualDepth); k++) tot[idx[k]] += sc.qualDepth - k;
    for (let k = 0; k < Math.min(n, cut); k++) tot[idx[k]] += sc.cutBonus;
    let line = order.map(s => s <= n ? idx[s - 1] : -1);
    while (line.length > div.finalists) { const next = [];
      for (let i = 0; i < line.length; i += 2) { const a = line[i], b = line[i + 1], w = a < 0 ? b : b < 0 ? a : beats(a, b) ? a : b; if (w >= 0) tot[w] += sc.elimWin; next.push(w); }
      line = next; }
    const fin = line.filter(i => i >= 0).sort((a, b) => scr[a] - scr[b]); let c = fin[fin.length - 1]; const lost = [];
    for (let i = fin.length - 2; i >= 0; i--) { if (beats(c, fin[i])) lost.push(fin[i]); else { lost.push(c); c = fin[i]; } }
    [c, lost.at(-1), lost.at(-2)].forEach((i, k) => { if (i != null) tot[i] += sc.finish[k]; });
  }
  return Array.from(tot, x => x / runs);
}

/* Vegas scores give vg [score, X's, year] in place of y. Archers with no usable score get g, the average points of everyone like them
   in the division, in place of p, so the page can show it as an average and not as a projection. */
/* Adds y (past score), yy (its year, when it isn't last year's), yd (its division, when different) and p (projected points).
   years: [{ year, scores }], newest first */
export function addProjections(list, years, divisions, sc, runs = 3000) {
  let z = 20270121; const rnd = () => (z = (z * 48271) % 2147483647) / 2147483647, past = {}, unclear = new Set(), scores = years[0].scores, P = {}, G = {};
  years.forEach(({ year, scores: S }, i) => { const u = new Set(unclear), got = lastYear(list, S, unclear); for (const [id, r] of Object.entries(got)) if (!past[id] && !u.has(id)) past[id] = { ...r, year, old: i > 0 }; });
  for (const [code, div] of Object.entries(divisions)) {
    const A = list.filter(a => a.d === code && !a.out); if (A.length < 2) continue;
    const drops = scores.filter(r => r.d === code).map(r => MAX - r.s), mid = median(drops.length ? drops : [60]), ok = drops.filter(x => MAX - x >= .6 * (MAX - mid));
    simulate(A.map(a => past[a.id] || null), ok.length ? ok : [60], div, sc, runs, rnd).forEach((v, i) => { P[A[i].id] = v; });
    const U = A.filter(a => !past[a.id]), g = U.reduce((n, a) => n + P[a.id], 0) / U.length; U.forEach(a => { G[a.id] = Math.round(g * 10) / 10; });
  }
  return list.map(({ y, yy, yd, p, vg, g, ...a }) => { const h = past[a.id]; if (!h || P[a.id] == null) return G[a.id] != null ? { ...a, g: G[a.id] } : a;
    const from = h.vg ? { vg: [...h.vg, h.year] } : { y: h.s, ...(h.old ? { yy: h.year } : {}), ...(h.d !== a.d ? { yd: h.d } : {}) }; return { ...a, ...from, p: Math.round(P[a.id] * 10) / 10 }; });
}
