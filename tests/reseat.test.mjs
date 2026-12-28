import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { EVENTS } from "../js/events.js"; import { reseat, teamProblems } from "../js/engine.js";
const ev = EVENTS["lancaster-2027"], BY = Object.fromEntries(JSON.parse(fs.readFileSync(new URL("../data/lancaster-2027.json", import.meta.url))).list.map(a => [a.id, a]));
const pick = (d, n = 0) => Object.values(BY).filter(a => a.d === d)[n].id;
test("eleven spots, no flex, each its own division", () => { assert.equal(ev.slots.length, 11); assert.equal(new Set(ev.slots.map(s => s.divs.join())).size, 11); });
test("a nine-pick team moves over; only an archer without a spot comes off", () => {
  const old = ["OP", "WOP", "BB", "WBB", "RC", "WRC", "OPEN", "WO"].map(d => pick(d)).concat(pick("OP", 1)), now = reseat(old, ev.slots, BY);
  assert.equal(now.length, 11); assert.deepEqual(now.filter(Boolean).sort(), old.slice(0, 8).sort()); assert.ok(now.every((id, i) => !id || ev.slots[i].divs.includes(BY[id].d))); assert.deepEqual(reseat(now, ev.slots, BY), now); });
test("nothing moves if an archer isn't recognized yet", () => { const old = [pick("WOP"), "OP-new-person"]; assert.deepEqual(reseat(old, ev.slots, BY).filter(Boolean), old); });
