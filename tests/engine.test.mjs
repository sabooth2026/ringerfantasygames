import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import * as E from "../js/engine.js"; import * as I from "../js/import.js"; import { EVENTS, LANCASTER_DIVS as D, SCORING as S } from "../js/events.js";
const ids = n => Array.from({ length: n }, (_, i) => "a" + (i + 1));

test("ranking: 11s, then 10s, then official order; true ties share a rank", () => {
  const r = E.ranking({ a: { s: 650, x: 40, t: 15 }, b: { s: 650, x: 41, t: 10 }, c: { s: 651 }, d: { s: 650, x: 40, t: 15 }, e: { s: 640 } });
  assert.deepEqual(r.map(x => [x.id, x.rank]), [["c", 1], ["b", 2], ["a", 3], ["d", 3], ["e", 5]]);
  assert.equal(E.ranking({ a: { s: 9, o: 2 }, b: { s: 9, o: 1 } })[0].id, "b");
});
test("seed order: 1 v last, and seeds 1 and 2 only meet at the end", () => {
  assert.deepEqual(E.seedOrder(8), [1, 8, 4, 5, 2, 7, 3, 6]);
  for (const n of [16, 32, 64]) { const o = E.seedOrder(n); assert.equal(new Set(o).size, n);
    for (let i = 0; i < n; i += 2) assert.equal(o[i] + o[i + 1], n + 1); assert.ok(o.indexOf(1) < n / 2 && o.indexOf(2) >= n / 2); }
});
test("rounds: 64 to 8 and 32 to 4 take three, 16 to 4 takes two", () => {
  for (const [c, f, n] of [[64, 8, 3], [32, 4, 3], [16, 4, 2]]) assert.equal(E.bracket(ids(c), c, f).rounds.length, n);
});
test("byes advance; unplayed matches don't", () => {
  const b = E.bracket(ids(15), 16, 4); const m = b.rounds[0].ms.find(m => m.bye); assert.equal(m.w, "a1");
  assert.equal(b.rounds[0].ms.filter(m => m.w).length, 1);
});
test("worked example from the plan: 5th seed climbs to 3rd", () => {
  const fin = ids(8), up = { 0: "a7", 1: "a6", 2: "a5", 3: "a5", 4: "a5", 5: "a2", 6: "a1" };
  const s = E.shootUp(fin, up); assert.equal(s.ms.length, 7); assert.deepEqual(s.place, ["a1", "a2", "a5"]);
});
test("changing an early winner clears what depended on it", () => {
  const s = ids(16), e = { r0m0: "a1", r0m1: "a8", r1m0: "a1" };
  assert.deepEqual(E.pruneElim(s, 16, 4, { ...e, r0m0: "a16" }), { r0m0: "a16", r0m1: "a8" });
  assert.deepEqual(E.pruneUp(ids(4), { 0: "a4", 1: "a3" }), { 0: "a4" });
});
test("whole tournament matches a separate hand-rolled tally", () => {
  let z = 7; const rnd = () => (z = (z * 48271) % 2147483647) / 2147483647;
  for (const [code, div] of Object.entries(D)) {
    const n = div.cut + 9, q = {}; ids(n).forEach(i => q[i] = { s: 560 + Math.floor(rnd() * 100), x: Math.floor(rnd() * 40), t: Math.floor(rnd() * 20) });
    const order = E.ranking(q).map(r => r.id), want = Object.fromEntries(order.map(i => [i, Math.max(0, 33 - E.ranking(q).find(r => r.id === i).rank)]));
    const seeds = order.slice(0, div.cut); seeds.forEach(i => want[i] += 5);
    const elim = {}; let B;
    while (!(B = E.bracket(seeds, div.cut, div.finalists, elim)).done) for (const rd of B.rounds) for (const m of rd.ms) if (m.a && m.b && !m.w) { const w = rnd() < .5 ? m.a : m.b; elim[m.id] = w; want[w] += 10; }
    const fin = E.suggestFinalists({ br: B, rank: E.ranking(q) }); assert.equal(fin.length, div.finalists);
    const up = {}; let climber = fin.at(-1), prev = [];
    for (let k = 0, i = fin.length - 2; i >= 0; i--, k++) { const w = rnd() < .5 ? climber : fin[i]; prev.push(w === climber ? fin[i] : climber); climber = up[k] = w; }
    want[climber] += 35; want[prev.at(-1)] += 20; want[prev.at(-2)] += 10;
    const P = E.points({ [code]: { q, seeds, elim, fin, up } }, D, S);
    for (const i of ids(n)) assert.equal(P[i].tot, want[i], code + i);
  }
});
test("best possible score, captain and tiebreak", () => {
  const P = { a: { tot: 102 }, b: { tot: 10 } };
  assert.equal(E.teamTotal({ picks: ["a", "b", null], cap: "a" }, P, 1.5), 163);
  assert.deepEqual(E.standings([{ id: 1, picks: ["b"], at: 9 }, { id: 2, picks: ["b"], at: 3 }], P, 1.5).map(t => t.id), [2, 1]);
});
test("real archer list: unique ids, every division known, picks validate", () => {
  const { list } = JSON.parse(fs.readFileSync(new URL("../data/lancaster-2027.json", import.meta.url))); const ev = EVENTS["lancaster-2027"];
  assert.equal(new Set(list.map(a => a.id)).size, list.length); assert.ok(list.every(a => D[a.d] && a.n && a.t));
  const by = Object.fromEntries(list.map(a => [a.id, a])), f = d => list.filter(a => a.d === d);
  const picks = [f("OP")[0], f("WOP")[0], f("BB")[0], f("WBB")[0], f("RC")[0], f("WRC")[0], f("OPEN")[0], f("WO")[0], f("LB")[0]].map(a => a.id);
  assert.deepEqual(E.teamProblems({ picks, cap: picks[0] }, ev, by), []);
  assert.equal(E.teamProblems({ picks: [picks[1], ...picks.slice(1)], cap: "zz" }, ev, by).length, 3);
});
test("score paste: common layouts, accents, Last, First, and unknown names", () => {
  const pool = [{ id: 1, n: "Staš Modic" }, { id: 2, n: "Paige Pearce" }, { id: 3, n: "Jarvis Green III" }, { id: 4, n: "Marcus D'Almeida" }];
  const r = I.parseScores("Place\tName\tScore\n1\tStas Modic\t655\t55\t5\n2. Pearce, Paige, 650, 50, 9\nJarvis Green III 640\n4 D'Almeida, Marcus 630 30\n5 Nobody Here 600\nStas Modic 1\nStas Modic 999", pool);
  assert.deepEqual(r.q[1], { s: 655, x: 55, t: 5, o: 1 }); assert.deepEqual(r.q[2], { s: 650, x: 50, t: 9, o: 2 });
  assert.equal(r.q[3].s, 640); assert.equal(r.q[4].x, 30); assert.deepEqual(r.missed, ["Nobody Here"]); assert.equal(r.bad.length, 2);
});
test("re-import keeps vanished archers but marks them out", () => {
  const m = I.mergeRoster([{ id: "x", n: "X" }, { id: "y", n: "Y" }], [{ id: "y", n: "Y" }, { id: "z", n: "Z" }]);
  assert.deepEqual([m.added, m.removed, m.list.find(a => a.id === "x").out], [1, 1, true]);
});
