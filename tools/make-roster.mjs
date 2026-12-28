// node tools/make-roster.mjs <page text or saved JSON>  ->  data/lancaster-2027.json
import fs from "node:fs"; import { parseRegistrations } from "../js/import.js"; import { LANCASTER_DIVS, EVENTS } from "../js/events.js";
let t = fs.readFileSync(process.argv[2], "utf8"); try { t = JSON.parse(t).map(x => x.text || "").join("\n"); } catch {}
const { list, skipped } = parseRegistrations(t, LANCASTER_DIVS, EVENTS["lancaster-2027"].twins);
fs.writeFileSync(new URL("../data/lancaster-2027.json", import.meta.url), JSON.stringify({ pulled: process.argv[3] || "", list }));
const n = {}; list.forEach(a => n[a.d] = (n[a.d] || 0) + 1); console.log(list.length, n, "skipped", skipped, "truncated?", /output truncated/.test(t));
console.log("dupe ids", list.filter(a => /-\d+$/.test(a.id)).map(a => a.id));
