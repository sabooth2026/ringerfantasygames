import test from "node:test"; import assert from "node:assert/strict"; import { parseIanseo, matchDivision, mergeResults, capsName, alike } from "../js/import.js"; import { ranking, points } from "../js/engine.js"; import { LANCASTER_DIVS as D, SCORING as S } from "../js/events.js";
const T = "\t", row = (p, t, n, c, w, s, x, z, e = "") => [p, t, n, "", c, w, `${s}/ ${p} `, s, x, z, e].join(T);
const page = ["Qualification Round", "Open Pro", "Barebow", "2027 Lancaster Archery Classic", "Open Pro [OFFICIAL After 60 Arrows]", "2027-01-23 02:52:02 UTC", "POS.\tTARGET\tATHLETE\tCOUNTRY\t18M-1\tTOT.\t11\t10\tDROPS",
  row(1, "31A", "SCHLOESSER Mike", "NED", "Netherlands", 659, 59, 1, "56X/10"), row(2, "27B", "DE LA CRUZ Maria", "MEX", "Mexico", 658, 58, 2, "0X/10, 1X/9"), row(3, "1A", "SEE II Dorman", "US-WV", "USA - West Virginia", 650, 50, 10),
  row(4, "2A", "JIANG Min", "CHN", "PR China", 640, 40, 20), row(5, "3A", "LAVRENTIEV Oleg", "AIN", "AIN", 635, 39, 17), row(6, "4A", "TRELOAR Chris", "USA", "Usa - Az", 626, 30, 26), row(7, "5A", "WALKIN Late", "US-PA", "USA - Pennsylvania", 600, 20, 10), "\t83B\tGONE Away\t\tUS-MS\tUSA - Mississippi\t\tDNS",
  "Youth Open [OFFICIAL After 60 Arrows]", row(1, "9A", "KID Some", "US-PA", "USA - Pennsylvania", 640, 40, 10), "Women's Barebow [UNOFFICIAL After 45 Arrows]", row(1, "101C", "JONES Ava", "US-PA", "USA - Pennsylvania", 420, 20, 9), row(2, "9C", "LATER Not", "US-PA", "USA - Pennsylvania", 0, 0, 0)].join("\n");
test("reads every division we use, skips youth and people who haven't shot", () => {
  const R = parseIanseo(page, D); assert.equal(R.year, 2027); assert.deepEqual(Object.keys(R.divs), ["OP", "WBB"]); assert.deepEqual(R.other, ["Youth Open"]);
  assert.deepEqual(R.divs.OP.rows.map(r => r.n), ["Mike Schloesser", "Maria De La Cruz", "Dorman See II", "Min Jiang", "Oleg Lavrentiev", "Chris Treloar", "Late Walkin"]);
  assert.deepEqual([R.divs.OP.rows[1].s, R.divs.OP.rows[1].x, R.divs.OP.rows[1].t], [658, 58, 2]); assert.equal(R.divs.WBB.arrows, 45); assert.equal(R.divs.WBB.rows.length, 1);
});
test("same answer when the browser puts each cell on its own line", () => { const a = parseIanseo(page, D), b = parseIanseo(page.replace(/\t+/g, "\n"), D); assert.deepEqual(b.divs, a.divs); });
test("people not on our list still push others down; hand matches are remembered", () => {
  const L = [["a", "Mike Schloesser"], ["b", "Dorman See"], ["c", "Kris Treloar"], ["d", "Oleg Lavrentiev"]].map(([id, n]) => ({ id, n, d: "OP" })), rows = parseIanseo(page, D).divs.OP.rows;
  const m = matchDivision(rows, "OP", L); assert.equal(m.matched, 3); assert.equal(m.miss.length, 4); assert.deepEqual(m.miss.find(x => x.n === "Chris Treloar").near, ["c"]); assert.deepEqual(m.miss.find(x => x.n === "Late Walkin").near, []);
  assert.equal(ranking(m.q).find(r => r.id === "d").rank, 5); assert.equal(points({ OP: { q: m.q } }, D, S).b.q, 30);
  const saved = mergeResults({}, m, { "chris treloar": "c" }), again = matchDivision(rows, "OP", L, saved.alias); assert.equal(again.q.c.s, 626); assert.equal(again.matched, 4);
  const twice = mergeResults(saved, again); assert.equal(Object.keys(twice.q).length, 7); assert.equal(Object.keys(twice.names).length, 3);
});
test("two people with one name are never guessed", () => { const r = [{ n: "Jason Myers", s: 639, x: 1, t: 1, o: 1 }, { n: "Jason Myers", s: 611, x: 1, t: 1, o: 2 }], m = matchDivision(r, "OPEN", [{ id: "j", n: "Jason Myers", d: "OPEN" }]); assert.equal(m.matched, 0); assert.equal(Object.keys(m.q).length, 2);
  const two = [{ ...r[0], tg: "22C" }, { ...r[1], tg: "31C" }], L = ["j1", "j2"].map(id => ({ id, n: "Jason Myers", d: "OPEN" })), k = matchDivision(two, "OPEN", L); assert.deepEqual(k.miss.map(x => x.link), ["jason myers@22C", "jason myers@31C"]);
  const g = matchDivision([two[1], two[0]], "OPEN", L, { "jason myers@22C": "j1", "jason myers@31C": "j2" }); assert.equal(g.q.j1.s, 639); assert.equal(g.q.j2.s, 611);
  const fam = matchDivision([{ n: "William O'Brien II", s: 644, x: 1, t: 1, o: 1 }, { n: "William O'Brien", s: 570, x: 1, t: 1, o: 2 }], "OPEN", [{ id: "sr", n: "William O'Brien", d: "OPEN" }, { id: "ii", n: "William O'Brien II", d: "OPEN" }]); assert.equal(fam.q.ii.s, 644); assert.equal(fam.q.sr.s, 570); });
test("suffixes", () => { assert.equal(capsName("BAKER JR Brad"), "Brad Baker Jr"); assert.equal(capsName("HOLMES III Lewis"), "Lewis Holmes III"); });
test("only close names are worth asking about", () => {
  for (const [a, b] of [["Bill Ogden", "William Ogden"], ["Staš Modič", "Stas Modik"], ["Michael T Astolfi", "Michael Astolfi"], ["Zack Bisinger", "Zackary Bisinger"], ["Catalina GNoriega", "Catalina Gnoriega Lopez"]]) assert.ok(alike(a, b), a);
  for (const [a, b] of [["Jacob Marlow", "Jacob Miller"], ["Matthew Young", "Matthew Tibbals"], ["Greg Baker", "Rick Baker"]]) assert.ok(!alike(a, b), a);
});
