import test from "node:test"; import assert from "node:assert"; import fs from "node:fs";
import { placeFinder, splitName } from "../js/places.js";
const file = JSON.parse(fs.readFileSync(new URL("../data/places.json", import.meta.url))), from = placeFinder(file);
test("states, countries and unknowns", () => {
  assert.equal(from("Ryan Booth").code, "US-TX"); assert.equal(from("Ryan Booth").label, "TX"); assert.equal(from("Mathias Fullerton").label, "Denmark"); assert.equal(from("Mike Schloesser").name, "Netherlands");
  assert.equal(from("Nobody Atall"), null); assert.equal(placeFinder(null)("Ryan Booth"), null);
});
test("every flag that can show has a picture", () => { for (const L of Object.values(file)) { const h = from(L[0]); if (h) assert.ok(fs.existsSync(new URL(`../img/flags/${h.code}.png`, import.meta.url)), h.code); } });
test("nobody is listed in two places", () => { const all = Object.values(file).flat(); assert.equal(new Set(all).size, all.length); });
test("names split for the cards", () => {
  assert.deepEqual(splitName("Mathias Fullerton"), ["Mathias", "Fullerton"]); assert.deepEqual(splitName("Maria de la Cruz"), ["Maria", "de la Cruz"]); assert.deepEqual(splitName("Jarvis Green III"), ["Jarvis", "Green III"]); assert.deepEqual(splitName("Cher"), ["", "Cher"]);
});
