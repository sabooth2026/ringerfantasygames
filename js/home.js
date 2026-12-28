import { EVENTS, ARCHIVE, lineup } from "./events.js?v=8";
import { drawTimer } from "./timer.js?v=1";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const at = new URLSearchParams(location.search).get("on"), now = at ? Date.parse(at) || Date.now() : Date.now(); /* ?on=2027-02-01 previews the page on that date */
const { main: m, next, local, past } = lineup(EVENTS, ARCHIVE, now);
const phase = m ? m.phase : "";
const lock = m && m.lockAt ? new Date(m.lockAt).toLocaleString("en-US", { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" }).replace(":00", "") + " Central" : "";
const btn = { open: ["Make your picks", ""], live: ["Follow the standings", "#standings"], final: ["See the final standings", "#standings"] }[phase];
const list = (h, L) => L.length ? `<h2>${h}</h2><ul class="list" style="margin-bottom:44px">${L.join("")}</ul>` : "";
const TARGET = `<svg class="target" aria-hidden="true" viewBox="0 0 400 400"><circle cx="200" cy="200" r="200" fill="#fff"/><circle cx="200" cy="200" r="164"/><circle cx="200" cy="200" r="128" fill="var(--deep)"/><circle cx="200" cy="200" r="92" fill="var(--red)"/><circle cx="200" cy="200" r="56" fill="var(--gold)"/><circle cx="200" cy="200" r="24" fill="none" stroke="#000" stroke-width="2"/><g transform="rotate(-38 192 206)"><path d="M52 203H192V209H52z"/><path d="M54 206l-18-15h32l16 15-16 15h-32z" fill="#fff" stroke="#000" stroke-width="3"/></g></svg>`;
const count = n => ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve"][n];
const kind = s => !s.divs ? "flex" : /Pro/.test(s.label) ? "pro" : /bow$|Recurve/.test(s.label) ? "trad" : "";
const status = { open: `Locks ${esc(lock)}`, live: "Lineups are locked", final: "The results are in", soon: "Picks aren't open yet. Check back closer to the tournament." }[phase];
document.getElementById("hero").innerHTML = m ? `<section class="wrap event">${TARGET}<h1>${esc(phase === "soon" ? m.name : m.title.join(" "))}</h1><p class="pitch">${esc(m.blurb)}${m.prize && phase !== "final" ? ` ${m.free ? "Free to join. " : ""}${esc(m.prize)}` : ""}</p>${btn ? `<a class="btn" href="${m.id}/${btn[1]}">${btn[0]}</a>` : ""}<p class="key">${status}</p><p>${esc(m.dates)}<br>${esc(m.where)}</p></section>` : "";
document.getElementById("home").innerHTML = `${m && m.slots ? `<div class="split"><section><h2>${count(m.slots.length)} spots to fill</h2><ul class="spots">${m.slots.map(s => `<li class="${kind(s)}">${esc(s.label)}${s.divs ? "" : ": any adult division"}</li>`).join("")}${m.slots.length % 3 === 2 ? `<li class="flex">One of them is your captain</li>` : ""}</ul></section>
<section><h2>How you score</h2><dl class="score">${[["Qualifying rank, 1st to " + m.scoring.qualDepth + "nd", m.scoring.qualDepth + " to 1"], ["Makes the cut", m.scoring.cutBonus], ["Each elimination win", m.scoring.elimWin], ["Shoot-up: 1st, 2nd, 3rd", m.scoring.finish.join(", ")], ["Your captain", m.captain + "×"]].map(([t, v]) => `<div><dt>${t}</dt><dd>${v}</dd></div>`).join("")}</dl></section></div>` : ""}
${next.map((e, i) => `<section class="next"><div><h2>${i ? "" : "Next up: "}${esc(e.name)}</h2><p>${esc(e.dates)} · ${esc(e.where)}</p></div>${e.status === "ready" ? `<a href="${e.id}/">Open league</a>` : `<p>Picks open later</p>`}</section>`).join("")}
${list("Local games", local.map(e => `<li><div><b>${esc(e.name)}</b><small class="mut">${esc(e.dates)} · ${esc(e.where)}</small></div>${e.phase === "soon" ? `<small class="mut">Picks open later</small>` : `<a href="${e.id}/${e.phase === "open" ? "" : "#standings"}">${e.phase === "open" ? "Make your picks" : "Standings"}</a>`}</li>`))}
${list("Past leagues", past.map(e => `<li><div><b>${esc(e.name)}</b><small class="mut">${esc(e.dates)}</small></div><a href="${esc(e.url)}">Final standings</a></li>`))}`;
document.getElementById("legal").textContent = "Fan-run fantasy leagues. " + [m, ...next].filter(Boolean).map(e => e.disclaimer).filter(Boolean).join(" ");

/* ?on= previews run the clock from that date */
if (phase === "open") { const start = Date.now(), tick = () => { const t = now + Date.now() - start; drawTimer(document.getElementById("timer"), Date.parse(m.lockAt), lock, { text: "Make your picks", href: `${m.id}/` }, t); if (t >= Date.parse(m.lockAt) && !at) { clearInterval(iv); location.reload(); } }, iv = setInterval(tick, 1000); tick(); }
