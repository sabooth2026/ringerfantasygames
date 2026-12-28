import { test } from "node:test"; import assert from "node:assert/strict"; import { onTarget } from "../js/target.js";
const T = vs => vs.map((v, i) => ({ id: "team" + i * 17, place: vs.indexOf(v) + 1, v }));
test("better teams sit closer to the middle, inside the target, without covering each other", () => {
  for (const vs of [[625], [625, 548, 467, 421], [625, 548, 467, 421, 409, 388, 352, 327, 301, 266], [421, 420, 420, 419, 418, 418, 417, 417, 416, 415], [300, 300, 300], [0, 0], Array.from({ length: 50 }, (_, i) => 600 - i * 9)]) {
    const rows = T(vs), me = rows.at(-1).id, P = onTarget(rows, me); assert.equal(P.length, Math.min(vs.length, vs.length > 10 ? 11 : 10)); assert.ok(P.some(p => p.me));
    P.forEach((p, i) => { assert.ok(Math.hypot(p.x - 200, p.y - 200) + p.size <= 200, "inside"); if (i) assert.ok(p.d >= P[i - 1].d, "in order");
      for (const q of P.slice(0, i)) assert.ok(Math.hypot(p.x - q.x, p.y - q.y) >= p.size + q.size - 1, `overlap ${vs}`); });
    if (vs.length > 1 && vs[0] > vs[1]) assert.deepEqual([P[0].x, P[0].y], [200, 200]);
  }
  assert.deepEqual(onTarget([], "x"), []);
});
test("a team keeps its spot when nothing changes", () => { const r = T([9, 8, 7]); assert.deepEqual(onTarget(r, "a"), onTarget(r, "a")); });
