import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs";
import { EVENTS } from "../js/events.js"; import { reseat, teamProblems } from "../js/engine.js";
const ev = EVENTS["lancaster-2027"], BY = Object.fromEntries(JSON.parse(fs.readFileSync(new URL("../data/lancaster-2027.json", import.meta.url))).list.map(a => [a.id, a]));
const pick = (d, n = 0) => Object.values(BY).filter(a => a.d === d)[n].id;
test("nine spots, including women's Olympic recurve", () => { assert.equal(ev.slots.length, 9); assert.deepEqual(ev.slots.filter(s => (s.divs || []).includes("WRC")).map(s => s.divs), [["WRC"]]); });
test("a team made with the old spots moves over whole", () => {
  const old = ["OP", "WOP", "BB", "WBB", "RC", "OPEN", "WO"].map(d => pick(d)).concat(pick("OP", 1), pick("WRC")), now = reseat(old, ev.slots, BY);
  assert.deepEqual([...now].sort(), [...old].sort()); assert.deepEqual(teamProblems({ picks: now, cap: now[0] }, ev, BY), []); assert.equal(reseat(now, ev.slots, BY), now); });
test("an archer with no matching spot is kept and flagged", () => {
  const old = ["OP", "WOP", "BB", "WBB", "RC", "OPEN", "WO", "LB", "BH"].map(d => pick(d)), now = reseat(old, ev.slots, BY);
  assert.deepEqual([...now].sort(), [...old].sort()); assert.equal(teamProblems({ picks: now, cap: now[0] }, ev, BY).length, 1); });
