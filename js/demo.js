/* Practice mode: a make-believe field of teams and results. Scores here are random, not predictions. */
import { ranking, bracket, shootUp, slotOk, suggestFinalists } from "./engine.js?v=8";
const rng = s => () => (s = (s * 48271) % 2147483647) / 2147483647;
export function fakeTeams(ev, list, n = 49) {
  const r = rng(2027), A = ["Lucky", "Flying", "Quiet", "Golden", "Crooked", "Midnight", "Rusty"], B = ["Nocks", "Robin Hoods", "Fletchers", "Limbs", "X-Hunters", "Strings", "Release Aids"];
  return Array.from({ length: n }, (_, i) => { const picks = [];
    for (const s of ev.slots) { const pool = list.filter(a => !a.out && slotOk(s, a.d) && !picks.includes(a.id)); picks.push(pool[Math.floor(r() * pool.length)].id); }
    return { id: "bot" + i, name: `${A[i % 7]} ${B[Math.floor(i / 7) % 7]}`, owner: `Practice player ${i + 1}`, picks, cap: picks[Math.floor(r() * picks.length)], at: 1e12 + i }; });
}
export function fakeResults(ev, list, stage) {
  const r = rng(99), out = {}; if (!stage) return out;
  for (const [c, d] of Object.entries(ev.divisions)) {
    const q = {}; list.filter(a => a.d === c && !a.out).forEach(a => { const s = 540 + Math.floor((r() + r()) * 59); q[a.id] = { s, x: Math.floor(r() * 45), t: Math.floor(r() * 15) }; });
    const R = out[c] = { q }; if (stage < 2) continue;
    const rank = ranking(q); R.cut = d.cut; R.seeds = rank.slice(0, d.cut).map(x => x.id); R.elim = {};
    let B, k = 0; while (!(B = bracket(R.seeds, d.cut, d.finalists, R.elim)).done && (stage > 2 || k < 1)) { k++; for (const rd of B.rounds) for (const m of rd.ms) if (m.a && m.b && !m.w) R.elim[m.id] = r() < .5 ? m.a : m.b; }
    if (stage < 3) continue;
    R.fin = suggestFinalists({ br: B, rank }); R.up = {};
    let S; while (!(S = shootUp(R.fin, R.up)).place.length) { const m = S.ms.find(m => !m.w); R.up[m.id] = r() < .5 ? m.a : m.b; }
  }
  return out;
}
