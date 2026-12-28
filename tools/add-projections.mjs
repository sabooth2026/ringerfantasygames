// node tools/add-projections.mjs  ->  adds past scores and projected points to data/lancaster-2027.json
import fs from "node:fs"; import { addProjections, pastScores } from "../js/project.js"; import { EVENTS } from "../js/events.js";
const f = new URL("../data/lancaster-2027.json", import.meta.url), R = JSON.parse(fs.readFileSync(f)), ev = EVENTS["lancaster-2027"];
const Y = ev.past.map(x => pastScores(x, JSON.parse(fs.readFileSync(new URL("../" + x.file, import.meta.url)))));
R.list = addProjections(R.list, Y, ev.divisions, ev.scoring); fs.writeFileSync(f, JSON.stringify(R));
for (const d of Object.keys(ev.divisions)) { const L = R.list.filter(a => a.d === d), k = L.filter(a => a.p != null).sort((a, b) => b.p - a.p); console.log(d.padEnd(5), `${k.length}/${L.length}`, k.slice(0, 5).map(a => `${a.n} ${a.y}${a.yd ? "(" + a.yd + ")" : ""} -> ${a.p}`).join(" | "), "| median", k[k.length >> 1]?.p); }
console.log("from older year:", R.list.filter(a => a.yy).length, R.list.filter(a => a.yy).sort((a, b) => b.p - a.p).slice(0, 14).map(a => `${a.n} ${a.d} ${a.y}${a.yd ? "(" + a.yd + ")" : ""} -> ${a.p}`).join(" | "));
const vg = R.list.filter(a => a.vg).sort((a, b) => b.p - a.p); console.log("from Vegas:", vg.length, vg.slice(0, 30).map(a => `${a.n} ${a.d} ${a.vg.join("/")} -> ${a.p}`).join(" | "));
console.log("division average:", Object.keys(ev.divisions).map(d => d + " " + (R.list.find(a => a.d === d && a.g != null) || {}).g).join(", "));
console.log("with projection:", R.list.filter(a => a.p != null).length, "of", R.list.length);
