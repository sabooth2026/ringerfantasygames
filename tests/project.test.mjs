import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { simulate, lastYear, addProjections, pastScores } from "../js/project.js"; import { EVENTS, SCORING as S, LANCASTER_DIVS as D } from "../js/events.js";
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
  assert.ok(list.every(a => (a.p != null) === !!(a.y || a.vg) && !(a.y && a.vg) && (a.p != null) !== (a.g != null)));
  assert.deepEqual(by("Chloe Nelsen").vg, [899, 75, 2026]); assert.equal(by("Mike Schloesser").vg, undefined); assert.deepEqual(by("Aljaz Brenk").vg, [898, 78, 2026]);
  const ev = EVENTS["lancaster-2027"], Y = ev.past.map(x => pastScores(x, JSON.parse(fs.readFileSync(new URL("../" + x.file, import.meta.url))))); assert.deepEqual(addProjections(list, Y, ev.divisions, ev.scoring), list);
});
test("Vegas: X's separate equal scores, Lancaster scores come first, newcomers share the division average", () => {
  const V = JSON.parse(fs.readFileSync(new URL("../data/vegas.json", import.meta.url))), row = V[2026].find(r => r[0] === "Mike Schloesser");
  assert.deepEqual(row, ["Mike Schloesser", "V_open", 659.3, 900, 89]);
  const L = ["A A", "B B", "C C", "D D", "E E"].map((n, i) => ({ id: "" + i, n, d: "WOP" })), now = [["C C", 640], ["Z Z", 630], ["Y Y", 620], ["X X", 610]].map(([n, s]) => ({ n, d: "WOP", s }));
  const vegas = pastScores({ year: 2026, vegas: true }, { 2026: [["A A", "V_open", 656.7, 900, 85], ["B B", "V_open", 640, 900, 60], ["C C", "V_open", 600, 880, 20]] });
  const r = addProjections(L, [{ year: 2026, scores: now }, vegas], { WOP: { ...D.WOP, cut: 4, finalists: 2 } }, S, 2000);
  assert.ok(r[0].p > r[1].p); assert.deepEqual(r[0].vg, [900, 85, 2026]); assert.equal(r[2].y, 640); assert.equal(r[2].vg, undefined);
  assert.ok(r[3].p == null && r[3].g > 0 && r[3].g === r[4].g); });
