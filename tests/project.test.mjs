import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { simulate, lastYear, addProjections } from "../js/project.js"; import { EVENTS, SCORING as S, LANCASTER_DIVS as D } from "../js/events.js";
let z = 5; const rnd = () => (z = (z * 48271) % 2147483647) / 2147483647;
test("every point the league can pay out is shared out, no more and no less", () => {
  for (const [d, n] of [["OP", 68], ["BB", 210], ["WBB", 96]]) { const div = D[d], f = Array.from({ length: n }, (_, i) => i % 3 ? 640 - i : null);
    let wins = 0; for (let k = div.cut; k > div.finalists; k /= 2) wins += k / 2;
    const want = 32 * 33 / 2 + 5 * div.cut + 10 * wins + 65, got = simulate(f, [20, 40, 60, 90], div, S, 200, rnd).reduce((a, b) => a + b, 0);
    assert.ok(Math.abs(got - want) < 1e-6, `${d} ${got} ${want}`); }
});
test("better scores project higher", () => { const p = simulate([655, 640, 625, 600, ...Array(60).fill(null)], [20, 30, 40, 50, 60], D.OPEN, S, 3000, rnd); assert.ok(p[0] > p[1] && p[1] > p[2] && p[2] > p[3]); });
test("matching: accents, suffixes, other division of the same bow, and what to leave out", () => {
  const sc = [["Stas Modic", "OP", 650], ["David Catalano SR", "MO", 623], ["Bo Hunt", "BH", 620], ["Jo Twin", "OPEN", 640], ["Jo Twin", "OPEN", 610], ["Al Quit", "MO", 28], ["Mo Move", "OPEN", 641], ["X Y", "MO", 600], ["X Z", "MO", 610], ["B Z", "BH", 610]].map(([n, d, s]) => ({ n, d, s }));
  const L = [["1", "Staš Modic", "OP"], ["2", "David Catalano", "MO"], ["3", "Bo Hunt", "OPEN"], ["4", "Jo Twin", "OPEN"], ["5", "Al Quit", "MO"], ["6", "Mo Move", "MO"]].map(([id, n, d]) => ({ id, n, d }));
  assert.deepEqual(lastYear(L, sc), { 1: { s: 650, d: "OP" }, 2: { s: 623, d: "MO" }, 6: { s: 641, d: "OPEN" } });
});
test("an older year only fills gaps, and never an unclear name", () => {
  const L = [["1", "A One"], ["2", "B Two"], ["3", "C Three"], ["4", "D Four"]].map(([id, n]) => ({ id, n, d: "MO" }));
  const now = [["A One", 630], ["C Three", 620], ["C Three", 610], ["E", 600], ["F", 605]].map(([n, s]) => ({ n, d: "MO", s })), old = [["A One", 500], ["B Two", 625], ["C Three", 615]].map(([n, s]) => ({ n, d: "MO", s }));
  const r = addProjections(L, [{ year: 2026, scores: now }, { year: 2025, scores: old }], { MO: D.MO }, S, 50);
  assert.deepEqual(r.map(a => [a.y, a.yy]), [[630, undefined], [625, 2025], [undefined, undefined], [undefined, undefined]]);
});
test("published list: spot checks against the official 2026 results", () => {
  const { list } = JSON.parse(fs.readFileSync(new URL("../data/lancaster-2027.json", import.meta.url))), by = n => list.find(a => a.n === n);
  assert.equal(by("Mike Schloesser").y, 659); assert.equal(by("Ava Jones").y, 556); assert.equal(by("Drew Hortman").y, 655); assert.equal(by("Casey Kaufhold").y, 607);
  assert.ok(list.every(a => (a.p == null) === (a.y == null)));
  const ev = EVENTS["lancaster-2027"], Y = ev.past.map(x => ({ year: x.year, scores: JSON.parse(fs.readFileSync(new URL("../" + x.file, import.meta.url))) })); assert.deepEqual(addProjections(list, Y, ev.divisions, ev.scoring), list);
});
