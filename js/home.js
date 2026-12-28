import { EVENTS, ARCHIVE, lineup } from "./events.js";
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const at = new URLSearchParams(location.search).get("on"), now = at ? Date.parse(at) || Date.now() : Date.now(); /* ?on=2027-02-01 previews the page on that date */
const { main: m, next, local, past } = lineup(EVENTS, ARCHIVE, now);
const phase = m ? m.phase : "";
const lock = m && m.lockAt ? new Date(m.lockAt).toLocaleString("en-US", { weekday: "long", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: "America/Chicago" }).replace(":00", "") + " Central" : "";
const btn = { open: ["Make your picks", ""], live: ["Follow the standings", "#standings"], final: ["See the final standings", "#standings"] }[phase];
const list = (h, L) => L.length ? `<h3>${h}</h3><ul class="list" style="margin-bottom:44px">${L.join("")}</ul>` : "";
document.getElementById("home").innerHTML = `<div class="hero"><h2 style="font-size:clamp(42px,7vw,78px)">Pick your archers. Name your captain.</h2><p>Fantasy leagues for the biggest tournaments in archery.</p></div>
${m ? `<section class="event"><div><h2>${esc(phase === "soon" ? m.name : m.title.join(" "))}</h2><p>${esc(m.blurb)}</p>${m.prize && phase !== "final" ? `<p class="prize">${m.free ? "<b>Free to join.</b> " : ""}${esc(m.prize)}</p>` : ""}${btn ? `<a class="btn" href="${m.id}/${btn[1]}">${btn[0]}</a>` : `<p class="mut">Picks aren't open yet. Check back closer to the tournament.</p>`}</div>
<dl><div><dt>Tournament</dt><dd>${esc(m.dates)}</dd></div>${phase === "open" ? `<div><dt>Lineups lock</dt><dd>${esc(lock)}</dd></div>` : phase === "live" ? `<div><dt>Lineups</dt><dd>Locked</dd></div>` : `<div><dt>Where</dt><dd>${esc(m.where)}</dd></div>`}</dl></section>
<section class="steps">${(phase === "open" && m.steps || []).map(([h, t]) => `<div><h3>${esc(h)}</h3><p class="mut">${esc(t)}</p></div>`).join("")}</section>` : ""}
${list("Coming up", next.map(e => `<li><div><b>${esc(e.name)}</b><small class="mut">${esc(e.dates)} · ${esc(e.where)}</small></div>${e.status === "ready" ? `<a href="${e.id}/">Open league</a>` : `<small class="mut">Picks open later</small>`}</li>`))}
${list("Local games", local.map(e => `<li><div><b>${esc(e.name)}</b><small class="mut">${esc(e.dates)} · ${esc(e.where)}</small></div>${e.phase === "soon" ? `<small class="mut">Picks open later</small>` : `<a href="${e.id}/${e.phase === "open" ? "" : "#standings"}">${e.phase === "open" ? "Make your picks" : "Standings"}</a>`}</li>`))}
${list("Past leagues", past.map(e => `<li><div><b>${esc(e.name)}</b><small class="mut">${esc(e.dates)}</small></div><a href="${esc(e.url)}">Final standings</a></li>`))}`;
document.getElementById("legal").textContent = "Fan-run fantasy leagues. " + [m, ...next].filter(Boolean).map(e => e.disclaimer).filter(Boolean).join(" ");
