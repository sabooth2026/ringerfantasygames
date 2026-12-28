// node tools/parse-scores.mjs <year> <saved page text or JSON> [more files]  ->  data/scores-<year>.json
// Qualifying scores (60 arrows, 11 = X) from https://info.ianseo.net/26LAC/ (2026) and /25LAC/ (2025).
// When a division is in two files, the longer reading is kept, in case one was cut off.
import fs from "node:fs"; import { parseIanseo } from "../js/import.js"; import { LANCASTER_DIVS as D } from "../js/events.js";
const year = process.argv[2], out = {};
for (const f of process.argv.slice(3)) {
  let t = fs.readFileSync(f, "utf8"); try { t = JSON.parse(t).map(x => x.text || "").join("\n"); } catch {}
  if (/\[cut off here/.test(t)) console.log("NOTE: cut off:", f);
  for (const [k, r] of Object.entries(parseIanseo(t, D).divs)) if (r.rows.length > (out[k] || []).length) out[k] = r.rows;
}
const list = Object.entries(out).flatMap(([d, r]) => r.map(({ n, s, x, t }) => ({ n, d, s, x, t })));
fs.writeFileSync(new URL(`../data/scores-${year}.json`, import.meta.url), JSON.stringify(list));
for (const [d, v] of Object.entries(out)) console.log(d, v.length, "top", v[0].n, v[0].s, "low", v.at(-1).s, "last pos", v.at(-1).pos);
console.log("total", list.length);
