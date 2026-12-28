// node tools/add-projections.mjs  ->  adds 2026 scores and projected points to data/lancaster-2027.json
import fs from "node:fs"; import { addProjections } from "../js/project.js"; import { EVENTS } from "../js/events.js";
const f = new URL("../data/lancaster-2027.json", import.meta.url), R = JSON.parse(fs.readFileSync(f)), S = JSON.parse(fs.readFileSync(new URL("../data/scores-2026.json", import.meta.url))), ev = EVENTS["lancaster-2027"];
R.list = addProjections(R.list, S, ev.divisions, ev.scoring); fs.writeFileSync(f, JSON.stringify(R));
for (const d of Object.keys(ev.divisions)) { const L = R.list.filter(a => a.d === d), k = L.filter(a => a.p != null).sort((a, b) => b.p - a.p); console.log(d.padEnd(5), `${k.length}/${L.length}`, k.slice(0, 5).map(a => `${a.n} ${a.y}${a.yd ? "(" + a.yd + ")" : ""} -> ${a.p}`).join(" | "), "| median", k[k.length >> 1]?.p); }
console.log("with projection:", R.list.filter(a => a.p != null).length, "of", R.list.length);
