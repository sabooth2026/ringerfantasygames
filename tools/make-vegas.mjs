// node tools/make-vegas.mjs <file with rows "year|category|LAST First|score|X's">  ->  data/vegas.json
// Rows come from ianseo's Vegas Shoot pages: toId 27255 (2026) and 21640 (2025). Championship and flights shoot 90 arrows, the young adult classes 60.
// Vegas scores 10-9-8 and counts X's apart; Lancaster scores an X as 11. So (score + X's) per 60 arrows is a Lancaster-style score out of 660.
// Checked on people who shot both: Vegas 2025 against Lancaster 2026, 380 archers. Compound came out within 2 points on average with no correction.
import fs from "node:fs"; import { capsName } from "../js/import.js";
const kind = c => /^C/.test(c) ? "V_open" : /^BH/.test(c) ? "V_bh" : /^(BCh|RB)/.test(c) ? "V_bb" : "V_rc", out = { 2026: new Map(), 2025: new Map() };
for (const l of fs.readFileSync(process.argv[2], "utf8").split("\n")) { const [y, c, n, t, x] = l.split("|"); if (!out[y] || !x) continue;
  const N = /^(CO|RE|RB|BH)YA/.test(c) ? 60 : 90, r = [capsName(n), kind(c), Math.round((+t + +x) / N * 600) / 10, +t, +x]; out[y].set(r.join("|"), r); }   /* the same line in two classes counts once */
fs.writeFileSync(new URL("../data/vegas.json", import.meta.url), JSON.stringify(Object.fromEntries(Object.entries(out).map(([y, m]) => [y, [...m.values()]]))));
for (const y in out) console.log(y, out[y].size);
