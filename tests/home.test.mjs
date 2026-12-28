import test from "node:test"; import assert from "node:assert/strict"; import fs from "node:fs"; import { EVENTS, ARCHIVE, lineup } from "../js/events.js";
test("front page moves from Lancaster to Vegas by itself", () => {
  const on = (d, E = EVENTS) => { const r = lineup(E, ARCHIVE, Date.parse(d)); return [r.main.id, r.main.phase, r.next.map(e => e.id).join(), r.past.map(e => e.name)[0]]; };
  assert.deepEqual(on("2027-01-10T12:00Z"), ["lancaster-2027", "open", "vegas-2027", "2026 Texas Ringer"]);
  assert.deepEqual(on("2027-01-22T12:00Z"), ["lancaster-2027", "live", "vegas-2027", "2026 Texas Ringer"]);
  assert.deepEqual(on("2027-01-26T12:00Z"), ["lancaster-2027", "final", "vegas-2027", "2026 Texas Ringer"]);
  assert.deepEqual(on("2027-01-29T12:00Z"), ["vegas-2027", "soon", "", "2027 Lancaster Archery Classic"]);
  const E = { ...EVENTS, "vegas-2027": { ...EVENTS["vegas-2027"], status: "ready", lockAt: "2027-03-11T09:00:00-08:00" } };
  assert.equal(on("2027-02-20T12:00Z", E)[1], "open"); assert.equal(on("2027-06-01T12:00Z", E)[0], "vegas-2027");
});
test("a local game never takes the featured spot, and is listed until it's past", () => {
  const E = { ...EVENTS, club: { name: "Club night", local: true, status: "ready", dates: "", lockAt: "2027-01-08T18:00:00-06:00", endsAt: "2027-01-08T22:00:00-06:00" } }, on = d => lineup(E, ARCHIVE, Date.parse(d));
  let r = on("2027-01-05T12:00Z"); assert.equal(r.main.id, "lancaster-2027"); assert.equal(r.local[0].phase, "open"); assert.equal(r.next.length, 1);
  r = on("2027-01-15T12:00Z"); assert.equal(r.local.length, 0); assert.equal(r.past[0].name, "Club night");
});
test("every ready league has its page and archer list", () => {
  for (const [id, e] of Object.entries(EVENTS)) if (e.status === "ready") for (const f of [id + "/index.html", e.roster]) assert.ok(fs.existsSync(new URL("../" + f, import.meta.url)), f);
});
