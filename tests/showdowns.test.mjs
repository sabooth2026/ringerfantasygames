import test from "node:test"; import assert from "node:assert";
import { newCode, newId, cleanCode, cleanName } from "../js/showdowns.js";
test("codes", () => { const S = new Set(Array.from({ length: 500 }, newCode)); assert.ok(S.size > 498); for (const c of S) { assert.match(c, /^[A-Z2-9]{6}$/); assert.doesNotMatch(c, /[AEIOUL01]/); assert.equal(cleanCode(c.toLowerCase()), c); } assert.equal(newId().length, 20); });
test("typed and pasted codes", () => { assert.equal(cleanCode(" rngr-42 "), "RNGR42"); assert.equal(cleanCode("https://fantasyarchery.live/lancaster-2027/#join/RNGR42"), "RNGR42"); assert.equal(cleanCode("nope"), ""); assert.equal(cleanCode("<b>x</b>"), ""); });
test("names", () => { assert.equal(cleanName("  Booth   Family Showdown "), "Booth Family"); assert.equal(cleanName("Tuesday Night"), "Tuesday Night"); assert.equal(cleanName("showdown"), ""); assert.equal(cleanName("x".repeat(50)).length, 30); });
