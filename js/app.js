import { EVENTS, LOOK } from "./events.js?v=10";
import { divResult, points, standings, teamProblems, slotOk, reseat, suggestFinalists, pruneElim, pruneUp, ranking } from "./engine.js?v=8";
import { fold, key, realId, parseRegistrations, mergeRoster, parseScores, parseIanseo, matchDivision, mergeResults } from "./import.js?v=8";
import { placeFinder, splitName } from "./places.js?v=8";
import { drawTimer } from "./timer.js?v=1";
import { liveStore, demoStore, isLocked } from "./store.js?v=9";
import { fakeTeams, fakeResults } from "./demo.js";

/* The league is the folder name, so a new league page is a copy of this folder */
const LID = location.pathname.split("/").filter(x => x && x !== "index.html").pop(), ev = EVENTS[LID], DIV = ev.divisions, SC = ev.scoring, CODES = Object.keys(DIV);
const DEMO = new URLSearchParams(location.search).has("demo"), DRAFT = `rfg-draft:${DEMO ? "demo:" : ""}${LID}`;
const $ = s => document.querySelector(s), esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const n1 = x => Number.isInteger(x) ? String(x) : x.toFixed(1), ord = n => n + (["th", "st", "nd", "rd"][(n % 100 >> 3) ^ 1 && n % 10] || "th");
const TABS = [["team", "My Team"], ["archers", "Archers"], ["standings", "Standings"], ["results", "Results"], ["talk", "Talk"], ["rules", "Rules"], ["commish", "Commissioner"]];
const BLANK = () => ({ name: "", picks: ev.slots.map(() => null), cap: null });

let store, st, base = [], list = [], BY = {}, EXTRA = {}, P = {}, owned = {}, me = BLANK(), dirty = false, saving = false, note = "", seen = "", saveT;
let cutNames = [], from = () => null, openId = null;
let ui = { div: Object.keys(DIV)[0], q: "", adiv: "", show: 100, sort: "n", slot: null, authUp: false, cdiv: Object.keys(DIV)[0], preview: null, order: null, contacts: null, armed: "" };
try { me = { ...me, ...JSON.parse(localStorage.getItem(DRAFT) || "{}") }; } catch {}
if (!Array.isArray(me.picks)) me = BLANK();

const locked = () => isLocked(ev, st.game), lockMs = () => st.game && st.game.lockAt || +new Date(ev.lockAt);
const when = (ms, tz) => new Date(ms).toLocaleString("en-US", { weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit", timeZone: tz });
const lockWords = () => `${when(lockMs(), "America/Chicago")} Central (${new Date(lockMs()).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", timeZone: "America/New_York" })} Eastern)`;
const tag = d => `<span class="tag" style="background:${look(d)[0]}">${esc(DIV[d].short)}</span>`;
const nm = id => id ? esc(BY[id] ? BY[id].n : EXTRA[id] || "Unknown archer") : `<span class="mut">To come</span>`;
const route = () => { const r = location.hash.slice(1); return TABS.some(t => t[0] === r) ? r : "team"; };
const toast = m => { const t = $("#toast"); t.textContent = m; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 3200); };
const oops = e => { console.warn(e); toast(e && e.code === "permission-denied" ? (locked() ? "Lineups are locked, so that can't be saved." : "The database refused that. Check that the new rules are published.") : "That didn't save. Check your connection and try again."); };

function changed(s) {
  st = s; list = (st.roster || { list: base }).list; BY = Object.fromEntries(list.map(a => [a.id, a]));
  EXTRA = Object.assign({}, ...Object.values(st.results).map(r => r.names || {}));
  st.teams = st.teams.map(t => ({ ...t, picks: (t.picks || []).map(id => realId(id, BY)), cap: realId(t.cap, BY) }));
  P = points(st.results, DIV, SC); owned = {}; st.teams.forEach(t => (t.picks || []).forEach(i => i && (owned[i] = (owned[i] || 0) + 1)));
  /* First look at this account's team: a saved team wins over a draft; with no saved team, the draft is entered */
  const who = st.user && st.mineReady && sizeOk() ? st.user.uid : "";
  if (!st.user) seen = "";
  else if (who && who !== seen) { seen = who; if (st.mine) dirty = false; else if (me.name.trim() && me.picks.some(Boolean) && canSave()) { dirty = true; queueSave(); } }
  if (st.mine && !dirty && !saving) me = { name: st.mine.name || "", picks: st.mine.picks || [], cap: st.mine.cap || null };
  me.picks = me.picks.map(id => realId(id, BY)); me.cap = realId(me.cap, BY);
  if (list.length && !locked()) {
    const was = me.picks, now = reseat(was, ev.slots, BY), off = was.filter(id => id && !now.includes(id)); me.picks = now;
    if (off.length) { cutNames = off.map(id => BY[id].n); if (off.includes(me.cap)) me.cap = null; if (st.mine && canSave()) { dirty = true; queueSave(); } }
  }
  render(); showEntry(); shareProj();
}

/* ---------- saving my team ---------- */
/* The database only accepts teams of the size saved in the league settings, so entries wait if the roster changed */
const sizeOk = () => DEMO || !!(st.game && st.game.picks === ev.slots.length), canSave = () => st.user && st.mineReady && !locked() && sizeOk();
function edit(fn) { if (locked()) return toast("Lineups are locked."); fn(); dirty = true; try { localStorage.setItem(DRAFT, JSON.stringify(me)); } catch {} queueSave(); render(); }
function queueSave() { clearTimeout(saveT); if (!canSave()) return; if (!me.name.trim()) { note = "Name your team to save it."; return; } note = "Saving…"; saveT = setTimeout(doSave, 600); }
async function doSave() {
  const snap = JSON.stringify(me); saving = true;
  try { await store.saveTeam({ ...me, name: me.name.trim().slice(0, 40) }); if (snap === JSON.stringify(me)) { dirty = false; note = "Saved"; if (!DEMO) try { localStorage.removeItem(DRAFT); } catch {} } saving = false; if (dirty) queueSave(); }
  catch (e) { saving = false; note = "Not saved"; oops(e); }
  const s = $("#savenote"); if (s) s.textContent = note;
}

/* A complete team's projected total is public, its picks are not. Also catches up when a new archer list changes the projections */
let shared = "";
function shareProj() {
  const m = st.mine, e = m && st.entries.find(x => x.id === st.user.uid); if (!e || !e.full || dirty || saving || !canSave()) return;
  const proj = sumOf(m), k = `${e.name}|${proj}|${e.at}`; if (e.proj === proj || shared === k || !(m.picks || []).every(id => BY[id])) return; shared = k;
  store.saveProj(m, proj).catch(x => console.warn("projected total", x));
}

/* Says plainly whether this team is in the league, right under its name */
function entryLine() {
  if (locked()) return "";
  if (st.user && st.mine) { const p = teamProblems(me, ev, BY).length; return `<p class="entry in"><b>You're in the league.</b> ${p ? "Finish your lineup before it locks." : "Your lineup is complete."} Changes save by themselves.</p>`; }
  if (!me.name.trim() && !me.picks.some(Boolean)) return "";
  return `<p class="entry"><b>You're not entered yet.</b> ${!st.user ? "Sign in to enter this team." : !me.name.trim() ? "Type a team name above to save your picks and enter." : canSave() ? "Saving your team…" : "Your picks are kept on this device for now."}</p>`;
}
const showEntry = () => { const e = $("#entry"); if (e) e.innerHTML = entryLine(); };

/* ---------- views ---------- */
function signIn() {
  return `<section class="card signin"><h3>Sign in to enter</h3><p class="mut">Your picks are kept on this device until you sign in. Texas Ringer fantasy accounts work here too. League commissioners can see your email address.</p>
  <button class="btn" data-a="google">Continue with Google</button>
  <details${ui.authUp ? " open" : ""}><summary>Use email and password</summary><form id="emailform">
  <label>Name<input name="n" autocomplete="name" maxlength="40" placeholder="Only for a new account"></label>
  <label>Email<input name="e" type="email" required autocomplete="email"></label>
  <label>Password<input name="p" type="password" required minlength="6" autocomplete="current-password"></label>
  <div class="row"><button class="btn sm" name="in">Sign in</button><button class="btn sm ghost" name="up">Create account</button><button type="button" class="link" data-a="reset">Forgot password</button></div></form></details></section>`;
}
function teamView() {
  const L = locked(), tot = st.teams.length ? standings(st.teams, P, ev.captain).find(t => st.user && t.id === st.user.uid) : null;
  const probs = teamProblems(me, ev, BY), filled = me.picks.filter(Boolean).length, any = Object.keys(P).length;
  const rows = ev.slots.map((s, i) => { const a = BY[me.picks[i]], p = a && P[a.id], c = !!a && me.cap === a.id, x = c ? ev.captain : 1;
    if (!a) return `<li class="slot empty-slot" style="--c:${look(s.divs && s.divs[0])[0]}"><span class="flag"><b>${i + 1}</b></span><div class="who"><span class="dv">${esc(s.label)}</span>${L ? `<b class="mut">Empty</b>` : `<button class="btn ghost sm" data-a="pick" data-i="${i}">Choose archer</button>`}</div></li>`;
    const [first, last] = splitName(a.n), home = from(a.n);
    return `<li class="slot${c ? " cap" : ""}${openId === a.id ? " open" : ""}" style="--c:${look(a.d)[0]}">${L ? `<span class="flag">${flagArt(a)}${c ? `<i>C</i>` : ""}</span>` : `<button class="flag" data-a="cap" data-i="${i}" aria-pressed="${c}" aria-label="${esc(a.n)}${home ? ", " + esc(home.name) : ""}: ${c ? "your captain" : "make captain"}">${flagArt(a)}${c ? `<i>C</i>` : ""}</button>`}
    <button class="who" data-a="info" data-id="${esc(a.id)}" aria-expanded="${openId === a.id}"><span class="fn">${esc(first)}</span><span class="ln${last.length > 11 ? " long" : ""}">${esc(last)}</span><span class="dv">${esc(s.label)}${DIV[a.d].name !== s.label ? " · " + esc(DIV[a.d].name) : ""}</span>
    ${a.out ? `<small class="warn">No longer registered. Pick someone else.</small>` : p ? `<small class="mut">${breakdown(p)}</small>` : `<small class="mut more">${home ? esc(home.name) + "<br>" : ""}${pastScore(a)}<br>${esc(a.t)} Eastern</small>`}</button>
    ${any ? `<span class="worth"><b>${p ? n1(p.tot * x) : 0}</b><small class="unit">points</small></span>` : a.p != null ? `<span class="worth"><b>${Math.round(a.p * x)}</b><small class="unit">projected</small></span>` : a.g != null ? `<span class="worth avg"><b>~${Math.round(a.g * x)}</b><small>average</small></span>` : ""}
    ${L ? "" : `<button class="cbtn" data-a="drop" data-i="${i}" aria-label="Remove ${esc(a.n)}">✕</button>`}</li>`; }).join("");
  const sum = teamSum();
  return `${L || !ev.prize ? "" : `<p class="prize">${ev.free ? "<b>Free to join.</b> " : ""}${esc(ev.prize)}</p>`}<div class="cols"><section><h2>${L ? esc(me.name || "My team") : "Build your team"}</h2>
  ${L ? "" : `<label class="tname">Team name<input id="tname" maxlength="40" value="${esc(me.name)}" placeholder="Name your team"></label><div id="entry" role="status">${entryLine()}</div>`}
  ${L || !cutNames.length ? "" : `<p class="entry in"><b>The roster spots changed.</b> ${esc(cutNames.join(" and "))} came off your team because there's no longer a spot for ${cutNames.length > 1 ? "them" : "that pick"}.</p>`}${L ? "" : `<div class="rhead"><span>${filled ? `Tap a flag to make that archer your captain, who scores ${ev.captain}×.` : ""}</span>${sum && !any ? `<b>${sum} projected</b>` : ""}</div>`}<ol class="roster">${rows}</ol></section>
  <aside><section class="card panel">${any ? "" : teamProj()}${tot && any ? `<p class="lbl">Points</p><div class="big">${n1(tot.pts)}</div><p>${ord(tot.place)} of ${st.teams.length} teams</p>` : `<p><b>${filled} of ${ev.slots.length}</b> archers picked</p>`}
  ${L ? `<p class="mut">${st.user && !st.mine ? "This account doesn't have a team in this league." : "Lineups are locked. Good luck!"}</p>` : probs.length ? `<ul class="todo">${probs.slice(0, 4).map(x => `<li>${esc(x)}</li>`).join("")}${probs.length > 4 ? `<li>and ${probs.length - 4} more</li>` : ""}</ul>` : `<p class="ok">Your lineup is complete.</p>`}
  ${st.user && !L ? `<p class="mut" id="savenote" role="status">${esc(note || (st.mine ? "Saved" : ""))}</p>` : ""}
  ${L ? "" : `<p class="mut">You can change anything until ${lockWords()}.</p>`}</section>
  ${st.user ? "" : signIn()}</aside></div>`;
}
const breakdown = p => [p.rank ? `${ord(p.rank)} in qualifying +${p.q}${p.live ? " (provisional)" : ""}` : "", p.cut ? `Cut +${p.cut}` : "", p.e ? `${p.wins} win${p.wins > 1 ? "s" : ""} +${p.e}` : "", p.f ? `${ord(p.place)} in shoot-up +${p.f}` : ""].filter(Boolean).join(" · ");

/* A real projection, or for someone with no past score, their division's average, marked as a guess */
const worth = a => a.p ?? a.g, proj = (a, x) => a.p != null ? `<span class="proj"><b>${Math.round(a.p * x)}</b><small>projected</small></span>` : a.g != null ? `<span class="proj avg"><b>~${Math.round(a.g * x)}</b><small>average</small></span>` : "";
/* The flag of an archer's state or country, or the division's bow when no results page says where they're from */
const look = d => LOOK[d] || ["#26336b", "target"];
const flagArt = a => { const h = from(a.n); return h ? `<img src="../img/flags/${h.code}.png" alt="" width="57" height="38" loading="lazy"><span>${esc(h.label)}</span>` : `<img class="bow" src="../img/bows/${look(a.d)[1]}.svg" alt="" loading="lazy">`; };
const sumOf = t => Math.round((t.picks || []).map(id => BY[id]).filter(a => a && !a.out && worth(a) != null).reduce((n, a) => n + worth(a) * (t.cap === a.id ? ev.captain : 1), 0)), teamSum = () => sumOf(me);
/* Projected places: highest total first, equal totals share a place */
const projRank = E => { const S = E.filter(e => e.proj != null && e.full).sort((a, b) => b.proj - a.proj || a.name.localeCompare(b.name)); return S.map(e => ({ ...e, place: 1 + S.filter(x => x.proj > e.proj).length })); };
const projRow = e => `<span class="num">${e.place}</span><span class="who"><b>${esc(e.name)}</b><small>${esc(e.owner)}</small></span><span class="worth"><b>${e.proj}</b><small>projected</small></span>`;
const pastScore = a => a.vg ? `${a.vg[0]} with ${a.vg[1]} X${a.vg[1] === 1 ? "" : "'s"} at Vegas ${a.vg[2]}` : a.y ? `${a.y} in ${a.yy || ev.past[0].year}${a.yd ? ` (${esc(DIV[a.yd].name)})` : ""}` : "No past score";
const projPlace = () => { if (locked() || !st.user) return ""; const R = projRank(st.entries), r = R.find(e => e.id === st.user.uid); return r && R.length > 1 ? `<p><b>Projected ${ord(r.place)}</b> of ${R.length} finished teams</p>` : ""; };
/* Adds up the picks, and says how many are only an average */
function teamProj() {
  const A = me.picks.map(id => BY[id]).filter(a => a && !a.out), K = A.filter(a => worth(a) != null), no = K.filter(a => a.p == null).length; if (!K.length) return "";
  return `<p class="lbl">Team projection</p><div class="big">${teamSum()}</div>${projPlace()}${no ? `<p>${no} pick${no > 1 ? "s have" : " has"} no past score, so ${no > 1 ? "they count" : "it counts"} as an average for the division</p>` : ""}`;
}
function pool(divs, q) {
  const k = fold(q).trim(); return list.filter(a => (!divs || divs.includes(a.d)) && (!k || fold(a.n).includes(k)))
    .sort((a, b) => !!a.out - !!b.out || ((P[b.id] || {}).tot || 0) - ((P[a.id] || {}).tot || 0) || (ui.sort === "p" ? (worth(b) ?? -1) - (worth(a) ?? -1) : 0) || a.n.split(" ").at(-1).localeCompare(b.n.split(" ").at(-1)));
}
/* Divisions that have a roster spot. With no flex spot, the others can't be picked, so they aren't offered */
const PICK = CODES.filter(c => ev.slots.some(s => slotOk(s, c)));
const chips = (act, cur, all, codes = CODES) => `<div class="chips" role="group" aria-label="Division">${all ? `<button data-a="${act}" data-d="" aria-pressed="${!cur}">All</button>` : ""}${codes.map(c => `<button data-a="${act}" data-d="${c}" aria-pressed="${cur === c}">${esc(DIV[c].short)}</button>`).join("")}</div>`;
function archerRows() {
  const slot = ui.slot != null ? ev.slots[ui.slot] : null, divs = ui.adiv ? [ui.adiv] : slot && slot.divs || PICK, L = pool(divs, ui.q), T = st.teams.length;
  return `<div class="sortrow"><span class="mut">${L.length} archer${L.length === 1 ? "" : "s"}</span><span>Sort by <button class="link" data-a="sort" data-v="n" aria-pressed="${ui.sort === "n"}">last name</button> <button class="link" data-a="sort" data-v="p" aria-pressed="${ui.sort === "p"}">projection</button></span></div><ul class="list">${L.slice(0, ui.show).map(a => { const mine = me.picks.includes(a.id), p = P[a.id];
    const h = from(a.n); return `<li${a.out ? ' class="gone"' : ""}><span class="flag sm" style="--c:${look(a.d)[0]}"${h ? ` title="${esc(h.name)}"` : ""}>${flagArt(a)}</span><div><b>${esc(a.n)}</b><small>${tag(a.d)} ${a.out ? "No longer registered" : p ? breakdown(p) : `${pastScore(a)} · ${esc(a.t)} Eastern`}${locked() && T ? ` · on ${Math.round(100 * (owned[a.id] || 0) / T)}% of teams` : ""}</small></div>
    ${p ? `<b class="pts">${n1(p.tot)}</b>` : a.out ? "" : proj(a, 1)}${locked() || a.out ? "" : `<button class="btn sm${mine ? " ghost" : ""}" data-a="${mine ? "dropid" : "add"}" data-id="${esc(a.id)}">${mine ? "Remove" : "Add"}</button>`}</li>`; }).join("")}</ul>
    ${L.length > ui.show ? `<button class="btn ghost" data-a="more">Show more</button>` : ""}`;
}
function archersView() {
  const slot = ui.slot != null ? ev.slots[ui.slot] : null, pulled = (st.roster || {}).pulled || archersView.pulled;
  return `<h2>${slot ? `Pick ${ui.slot + 1}: ${esc(slot.label)}` : "Archers"}</h2>${slot ? `<p><button class="link" data-a="noslot">← Back to my team</button></p>` : `<p class="mut">Registered archers${pulled ? ` as of ${esc(pulled)}` : ""}. Late entries are added before lineups lock.</p>`}
  <input id="aq" type="search" placeholder="Search by name" value="${esc(ui.q)}" aria-label="Search archers">
  ${slot && slot.divs && slot.divs.length === 1 ? "" : slot && slot.divs ? `<div class="chips"><button data-a="adiv" data-d="" aria-pressed="${!ui.adiv}">Both</button>${slot.divs.map(c => `<button data-a="adiv" data-d="${c}" aria-pressed="${ui.adiv === c}">${esc(DIV[c].name)}</button>`).join("")}</div>` : chips("adiv", ui.adiv, true, PICK)}
  <div id="arows">${archerRows()}</div>`;
}
function standingsView() {
  if (!locked()) { const E = [...st.entries].sort((a, b) => a.at - b.at), R = projRank(E), rest = E.filter(e => !R.some(r => r.id === e.id)), mine = e => st.user && e.id === st.user.uid ? " me" : "";
    return `<h2>Projected standings</h2><p class="mut">${E.length} team${E.length === 1 ? "" : "s"} so far. A team shows up here once it has all ${ev.slots.length} picks and a captain. Only projected totals are shown. Picks stay hidden until lineups lock ${lockWords()}.</p>
    ${R.length ? `<ol class="board">${R.map(e => `<li class="still${mine(e)}">${projRow(e)}</li>`).join("")}</ol>` : E.length ? `<p class="empty">No projected totals yet.</p>` : `<p class="empty">No teams yet. Be the first to enter.</p>`}
    ${rest.length ? `<h3>Also in</h3><ul class="list">${rest.map(e => `<li><div><b>${esc(e.name)}</b><small>${esc(e.owner)}</small></div><small class="${e.full ? "ok" : "mut"}">${e.full ? "Lineup complete" : "Still picking"}</small></li>`).join("")}</ul>` : ""}`; }
  /* Between the lock and the first scores, teams are listed by projection */
  const early = !Object.keys(P).length, S = early ? projRank(st.teams.map(t => ({ ...t, full: true, proj: sumOf(t) }))) : standings(st.teams, P, ev.captain), open = new Set([...document.querySelectorAll("details[data-t][open]")].map(d => d.dataset.t));
  return `<h2>${early ? "Projected standings" : "Standings"}</h2><p class="mut">${early ? "Real points replace these projections when the first scores come in." : "Ties go to the team that was saved first."} Tap a team to see its archers.</p>${S.length ? `<ol class="board">${S.map(t => `<li${st.user && t.id === st.user.uid ? ' class="me"' : ""}><details data-t="${esc(t.id)}"${open.has(t.id) ? " open" : ""}><summary>${early ? projRow(t) : `<span class="num">${t.place}</span><span class="who"><b>${esc(t.name)}</b><small>${esc(t.owner)}</small></span><b class="pts">${n1(t.pts)}</b>`}</summary>
  <ul class="mini">${(t.picks || []).filter(Boolean).map(id => { const p = P[id], c = t.cap === id; return `<li><span>${c ? "<b>C</b> " : ""}${nm(id)} ${BY[id] ? tag(BY[id].d) : ""}<small>${p ? breakdown(p) : "No score yet"}</small></span><b>${p ? n1(p.tot * (c ? ev.captain : 1)) : 0}</b></li>`; }).join("")}</ul></details></li>`).join("")}</ol>` : `<p class="empty">No teams were entered.</p>`}`;
}
const matchCard = (m, act, tags) => `<div class="match">${[["a", m.seedA], ["b", m.seedB]].map(([k, sd]) => { const id = m[k], w = id && m.w === id, l = m.w && !w;
  const inner = `<span>${tags[id] || sd ? `<i>${tags[id] || sd}</i>` : ""}${id ? nm(id) : m.bye ? `<span class="mut">Bye</span>` : `<span class="mut">To come</span>`}</span>${w ? "<b>✓</b>" : ""}`;
  return act && m.a && m.b && !m.bye ? `<button class="${w ? "w" : l ? "l" : ""}" data-a="${act}" data-m="${m.id}" data-id="${esc(id)}">${inner}</button>` : `<div class="${w ? "w" : l ? "l" : ""}">${inner}</div>`; }).join("")}</div>`;
function bracketView(D, act) {
  const seeds = Object.fromEntries((D.raw.seeds || []).map((id, i) => [id, i + 1]));
  return D.br.rounds.map(rd => `<h4>Round of ${rd.size}</h4><div class="matches">${rd.ms.filter(m => m.a || m.b).map(m => matchCard(m, act, seeds)).join("") || `<p class="mut">Waiting on the round before.</p>`}</div>`).join("");
}
const shootView = (D, act) => `<ol class="ladder">${D.su.ms.map(m => `<li>${matchCard(m, act, Object.fromEntries((D.raw.fin || []).map((id, i) => [id, i + 1])))}</li>`).join("")}</ol>`;
function resultsView() {
  const d = ui.div, D = divResult(st.results[d], DIV[d]);
  return `<h2>Results</h2>${chips("div", d)}<h3>${esc(DIV[d].name)}</h3>
  ${D.su ? `<h4 class="sec">Shoot-up finals</h4>${D.su.place.length ? `<p class="podium">${D.su.place.map((id, i) => `<span><small>${ord(i + 1)}</small><b>${nm(id)}</b></span>`).join("")}</p>` : ""}${shootView(D)}` : ""}
  ${D.br ? `<details${D.su ? "" : " open"}><summary>Elimination matches</summary>${bracketView(D)}</details>` : ""}
  ${D.rank.length ? `<h4 class="sec">Qualifying</h4><p class="mut">${D.br ? "" : "Provisional until the bracket is set. "}Top ${D.cut} advance.</p><table><thead><tr><th>Rank</th><th>Archer</th><th class="r">Score</th><th class="r">11s</th></tr></thead><tbody>${D.rank.slice(0, D.cut + 10).map(r => `<tr${r.rank > D.cut ? ' class="under"' : ""}><td>${r.rank}</td><td>${nm(r.id)}${me.picks.includes(r.id) ? ' <span class="ok">★</span>' : ""}</td><td class="r">${r.s}</td><td class="r">${r.x || ""}</td></tr>`).join("")}</tbody></table>` : `<p class="empty">No scores yet for this division. Qualifying starts ${esc(ev.firstDay)}.</p>`}`;
}
function talkView() {
  return `<h2>League talk</h2>${st.user ? `<form id="post"><textarea name="t" maxlength="280" rows="3" required aria-label="Your message" placeholder="Say something to the league"></textarea><button class="btn sm">Post</button></form>` : `<p class="note">Sign in on <a href="#team">My Team</a> to post.</p>`}
  ${st.posts.length ? `<ul class="list">${st.posts.map(p => `<li><div><small><b>${esc(p.name)}</b> · ${esc(when(p.at))}</small><p>${esc(p.text)}</p></div>${st.commish || (st.user && st.user.uid === p.uid) ? `<button class="link" data-a="delpost" data-id="${esc(p.id)}">Delete</button>` : ""}</li>`).join("")}</ul>` : `<p class="empty">Nobody has posted yet.</p>`}`;
}
function rulesView() {
  const best = SC.qualDepth + SC.cutBonus + 3 * SC.elimWin + SC.finish[0];
  return `<div class="prose"><h2>How it works</h2>${ev.free ? `<p>This league is free to join.</p>` : ""}${ev.prize ? `<h3>Prizes</h3><p>${esc(ev.prize)}</p>` : ""}<h3>Pick ${ev.slots.length} archers</h3><ul>${ev.slots.map(s => `<li><b>${esc(s.label)}</b>${s.divs ? s.divs.length > 1 ? ": men's or women's division" : "" : ": any adult division"}</li>`).join("")}</ul>
  <p>Anyone can pick the same archer. Choose one captain, whose points count ${ev.captain}×. Lineups lock ${lockWords()}, just as the first line starts shooting. Until then nobody else can see your picks, including the commissioner on this site. Once your team is complete, everyone can see its projected total and projected place on the Standings tab.</p>
  <h3>Scoring</h3><table><tbody><tr><td>Qualifying rank in the division</td><td class="r">1st = ${SC.qualDepth}, 2nd = ${SC.qualDepth - 1} … ${SC.qualDepth}nd = 1</td></tr><tr><td>Makes the elimination cut</td><td class="r">+${SC.cutBonus}</td></tr><tr><td>Each elimination match won, byes included</td><td class="r">+${SC.elimWin}</td></tr><tr><td>Shoot-up finish: 1st / 2nd / 3rd</td><td class="r">+${SC.finish.join(" / +")}</td></tr></tbody></table>
  <p>The most one archer can score is ${best}, or ${n1(best * ev.captain)} as captain. Divisions with a 16-archer bracket have one fewer elimination round, so their best is ${best - SC.elimWin}.</p>
  <h3>Projections</h3><p>A projection is a rough guess at an archer's league points. We play out the tournament thousands of times, allowing for good and bad days, and average the points. Each archer's guess is based on the first of these we can find:</p>
  <ol>${ev.past.map(x => `<li><a href="${x.url}">${x.vegas ? "The Vegas Shoot" : "Lancaster qualifying"}, ${x.year}</a></li>`).join("")}</ol>
  <p>Vegas scores an X as 10 and Lancaster scores it as 11, so we add an archer's X's to their Vegas score. Someone who shoots 900 with 85 X's projects higher than someone who shoots 900 with 60.</p>
  <p>If we can't find a score, you'll see a gray number with a <b>~</b> in front. That's only the average for newcomers in that division. It says nothing about that archer, who could be a beginner or one of the best in the world.</p>
  <h3>Flags</h3><p>A flag shows the state or country listed for the archer at Lancaster or The Vegas Shoot. If we can't find one, you'll see a bow.</p>
  <h3>How the shoot-up works</h3><p>The two lowest-ranked finalists shoot first. Each winner moves up to face the next seed, until someone beats or is beaten by the top seed.</p>
  <h3>Cut and finals by division</h3><table><thead><tr><th>Division</th><th class="r">Cut</th><th class="r">Finalists</th></tr></thead><tbody>${CODES.map(c => `<tr><td>${esc(DIV[c].name)}</td><td class="r">${DIV[c].cut}</td><td class="r">${DIV[c].finalists}</td></tr>`).join("")}</tbody></table>
  <h3>Ties and withdrawals</h3><p>If teams tie, the one saved first wins, so changing your lineup later moves you back in line. An archer who withdraws after lineups lock scores what they earned, or zero.</p>
  <p class="mut">Scores are entered by the commissioner and may trail the <a href="${ev.official}">official results</a>. ${esc(ev.disclaimer)}</p></div>`;
}
/* One paste of the whole ianseo qualification page */
function pasteCard() {
  const p = ui.preview && ui.preview.k === "all" ? ui.preview : null, count = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const miss = p && p.divs ? p.divs.flatMap(v => v.skip ? [] : v.miss.filter(m => m.near.length).map(m => ({ ...m, d: v.d }))) : [], others = p && p.divs ? p.divs.flatMap(v => v.skip ? [] : v.miss.filter(m => !m.near.length).map(m => ({ ...m, d: v.d }))) : [];
  return `<section class="card"><h3>Paste all scores</h3><p>On the ianseo results site, open the qualification page showing every division. Select all, copy, and paste it here. Paste again whenever scores change.</p>
  <form id="all"><textarea name="t" rows="4" aria-label="ianseo qualification page" placeholder="Paste the whole results page"></textarea><button class="btn sm">Check the scores</button></form>
  ${!p ? "" : p.err ? `<p class="note">${esc(p.err)}</p>` : `<div class="note"><p><b>${count(p.total, "score")} in ${count(p.divs.filter(v => !v.skip).length, "division")}.</b> Nothing is saved yet.</p>
  <table><thead><tr><th>Division</th><th class="r">Arrows</th><th class="r">Matched</th><th class="r">Not matched</th></tr></thead><tbody>${p.divs.map(v => `<tr><td>${esc(DIV[v.d].name)}</td>${v.skip ? `<td colspan="3" class="r mut">${esc(v.skip)}</td>` : `<td class="r">${v.arrows}</td><td class="r">${v.matched}</td><td class="r">${v.miss.length || ""}</td>`}</tr>`).join("")}</tbody></table>
  ${miss.length ? `<h4>Is this the same person?</h4><p class="mut">Choose a match, or leave it if they're someone else. Your choices are remembered for the next paste.</p><ul class="mini">${miss.map(m => `<li><span>${esc(m.n)} <small>${esc(DIV[m.d].name)} · ${m.s}${m.tg ? ` · target ${esc(m.tg)}` : ""}</small></span><select data-link="${esc(m.id)}" data-d="${m.d}" data-n="${esc(m.link)}" aria-label="Match for ${esc(m.n)}"><option value="">Someone else</option>${m.near.map(id => `<option value="${esc(id)}"${p.links[m.d + "|" + m.link] === id ? " selected" : ""}>${esc(BY[id].n)}</option>`).join("")}</select></li>`).join("")}</ul>` : ""}
  ${others.length ? `<details><summary>${count(others.length, "archer")} not on our list</summary><p class="mut">They still count toward everyone's ranking. Nobody can have them on a team.</p><ul class="mini">${others.map(m => `<li><span>${esc(m.n)} <small>${esc(DIV[m.d].name)} · ${m.s}${m.elsewhere ? ` · on our list in ${esc(DIV[m.elsewhere].name)}` : ""}</small></span></li>`).join("")}</ul></details>` : ""}
  <button class="btn sm" data-a="allsave">Save all scores</button></div>`}</section>`;
}
function checkAll(text) {
  const R = parseIanseo(text, DIV), codes = CODES.filter(c => R.divs[c]);
  if (!codes.length) return { k: "all", err: "No qualification scores found. Open the page that lists every division's scores, select all, and copy it again." };
  const want = ev.year; if (R.year && R.year !== want && !DEMO) return { k: "all", err: `That's the ${R.year} results page. This league is for ${want}, so nothing was changed.` };
  const divs = codes.map(d => { const cur = st.results[d] || {}, { arrows, rows } = R.divs[d];
    if (cur.seeds) return { d, skip: "Bracket already started" }; if (!rows.length) return { d, skip: "No scores yet" };
    return { d, arrows, ...matchDivision(rows, d, list, cur.alias) }; });
  return { k: "all", divs, links: {}, total: divs.reduce((n, v) => n + (v.skip ? 0 : v.matched + v.miss.length), 0) };
}
async function saveAll(p) {
  let ok = 0; const bad = [];
  for (const v of p.divs) { if (v.skip) continue; const alias = {}, q = { ...v.q }, names = { ...v.names };
    for (const m of v.miss) { const to = p.links[v.d + "|" + m.link]; if (to && !q[to]) { q[to] = q[m.id]; delete q[m.id]; delete names[m.id]; alias[m.link] = to; } }
    try { await store.mutateDiv(v.d, r => r.seeds ? r : mergeResults(r, { q, names }, alias)); ok++; } catch (e) { console.warn(v.d, e); bad.push(DIV[v.d].name); } }
  if (bad.length) toast(`Not saved: ${bad.join(", ")}. Paste again to retry.`); else toast(`Scores saved in ${ok} division${ok === 1 ? "" : "s"}`);
}
function commishView() {
  if (!st.commish) return `<h2>Commissioner</h2><p class="empty">Sign in with a commissioner account to set up the league and enter results.</p>${st.user ? "" : signIn()}`;
  const d = ui.cdiv, D = divResult(st.results[d], DIV[d]), g = st.game, local = new Date(lockMs()).toLocaleString("sv-SE", { timeZone: "America/Chicago" }).replace(" ", "T").slice(0, 16);
  const full = st.entries.filter(e => e.full).length, order = ui.order && ui.order.d === d ? ui.order.ids : D.raw.fin || suggestFinalists(D);
  const arm = (k, label, cls = "ghost") => `<button class="btn sm ${ui.armed === k ? "danger" : cls}" data-a="${k}">${ui.armed === k ? "Tap again to confirm" : label}</button>`;
  return `<h2>Commissioner</h2>
  ${DEMO ? `<section class="card"><h3>Practice tournament</h3><p class="mut">Fills this browser with make-believe teams and random scores. Nothing is shared.</p><div class="row">${["Before the event", "Qualifying done", "First elimination round", "All finished"].map((t, i) => `<button class="btn sm ghost" data-a="sim" data-i="${i}">${t}</button>`).join("")}<button class="link" data-a="wipe">Start over</button></div></section>` : ""}
  <section class="card"><h3>League</h3>${g && !sizeOk() ? `<p class="note"><b>Teams now have ${ev.slots.length} picks.</b> The league is still set to ${esc(g.picks)}. Press Save below to update it and reopen entries.</p>` : ""}${g ? `<p>${st.entries.length} teams, ${full} complete. Lineups are <b>${locked() ? "locked" : "open"}</b>.</p>` : `<p>This league hasn't been opened yet. Save these settings to open it for picks.</p>`}
  <form id="game" class="row"><label>Lock time (Central)<input type="datetime-local" name="at" value="${local}" required></label><label>Lineups<select name="lock">${[["auto", "Lock automatically"], ["open", "Keep open"], ["locked", "Lock now"]].map(([v, t]) => `<option value="${v}"${(g ? g.lock : "auto") === v ? " selected" : ""}>${t}</option>`).join("")}</select></label><button class="btn sm">${g ? "Save" : "Open the league"}</button></form>
  ${g && !DEMO ? `<p><button class="link" data-a="contacts">Show player emails</button></p>${ui.contacts ? `<textarea readonly rows="3" aria-label="Player emails">${esc(ui.contacts.map(c => c.email).join(", "))}</textarea>` : ""}` : ""}
  ${st.entries.length ? `<details><summary>Teams</summary><ul class="mini">${st.entries.map(e => `<li><span>${esc(e.name)} <small>${esc(e.owner)} · ${e.full ? "complete" : "incomplete"}</small></span><button class="link" data-a="rmteam" data-id="${esc(e.id)}">${ui.armed === "rm" + e.id ? "Tap again to remove" : "Remove"}</button></li>`).join("")}</ul></details>` : ""}</section>
  <section class="card"><h3>Archer list</h3><p>${list.filter(a => !a.out).length} archers. To update, open the <a href="${ev.registrations}" target="_blank" rel="noopener">registration page</a>, select all, copy, and paste here.</p>
  <form id="roster"><textarea name="t" rows="3" aria-label="Registration page text" placeholder="Paste the whole page"></textarea><button class="btn sm">Check the list</button></form>
  ${ui.preview && ui.preview.k === "roster" ? `<div class="note"><p>${esc(ui.preview.msg)}</p>${ui.preview.ok ? `<button class="btn sm" data-a="rostersave">Save this list</button>` : ""}</div>` : ""}</section>
  ${pasteCard()}
  <section class="card"><h3>One division at a time</h3>${chips("cdiv", d)}<h4>${esc(DIV[d].name)}</h4>
  <h4 class="sec">1. Qualifying (${D.rank.length} scores in)</h4>${D.br ? `<p class="mut">The bracket has started, so qualifying is closed. Reset the bracket to change scores.</p>` : `<p class="mut">Paste scores in official order, one archer per line: name, score, 11s, 10s. New scores are added to what's already in.</p>
  <form id="scores"><textarea name="t" rows="5" aria-label="Qualifying scores" placeholder="Mike Example, 658, 58, 2"></textarea><button class="btn sm">Check scores</button></form>
  ${ui.preview && ui.preview.k === "scores" && ui.preview.d === d ? `<div class="note"><p>${esc(ui.preview.msg)}</p>${ui.preview.bad.length ? `<ul>${ui.preview.bad.map(b => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}${ui.preview.ok ? `<button class="btn sm" data-a="scoresave">Save ${ui.preview.ok} scores</button>` : ""}</div>` : ""}
  <details><summary>Enter or fix one archer</summary><form id="one" class="row"><label>Archer<select name="id">${pool([d], "").map(a => `<option value="${esc(a.id)}">${esc(a.n)}</option>`).join("")}</select></label><label>Score<input name="s" type="number" min="0" max="${ev.maxScore}" required></label><label>11s<input name="x" type="number" min="0" max="60"></label><label>10s<input name="t" type="number" min="0" max="60"></label><button class="btn sm">Save score</button></form></details>`}
  <h4 class="sec">2. Elimination matches</h4>${D.br ? `<p class="mut">Tap each winner. Tap again to undo.</p>${bracketView(D, "elim")}<p>${arm("resetbr", "Reset this bracket")}</p>` : `<form id="start" class="row"><label>Cut<select name="cut">${[16, 32, 64].map(n => `<option${n === DIV[d].cut ? " selected" : ""}>${n}</option>`).join("")}</select></label><button class="btn sm"${D.rank.length > 1 ? "" : " disabled"}>Start the bracket</button></form><p class="mut">Only start once every line has shot. Seeds come from the qualifying ranks above.</p>`}
  <h4 class="sec">3. Shoot-up finals</h4>${D.su ? `<p class="mut">Tap each winner, starting with the first match.</p>${shootView(D, "up")}<p>${arm("resetup", "Reset the shoot-up")}</p>` : D.br && D.br.done ? `<p class="mut">Put finalists in official seed order. Officials seed by qualifying plus elimination score, so check this against their list.</p><ol class="mini order">${order.map((id, i) => `<li><span>${i + 1}. ${nm(id)}</span><span><button class="cbtn" data-a="mv" data-i="${i}" data-v="-1" aria-label="Move up"${i ? "" : " disabled"}>↑</button><button class="cbtn" data-a="mv" data-i="${i}" data-v="1" aria-label="Move down"${i < order.length - 1 ? "" : " disabled"}>↓</button></span></li>`).join("")}</ol><button class="btn sm" data-a="startup">Start the shoot-up</button>` : `<p class="mut">Opens when every elimination match has a winner.</p>`}</section>`;
}

/* ---------- drawing ---------- */
const VIEWS = { team: teamView, archers: archersView, standings: standingsView, results: resultsView, talk: talkView, rules: rulesView, commish: commishView };
let lastRoute = "", waiting = false;
function render(force) {
  if (!st) return; const r = route(), act = document.activeElement, main = $("#main");
  /* Don't redraw under someone who is typing */
  if (!force && r === lastRoute && act && main.contains(act) && /^(INPUT|TEXTAREA|SELECT)$/.test(act.tagName) && !["aq"].includes(act.id)) { waiting = true; head(); return; }
  waiting = false; head();
  const sel = act && act.id === "aq" ? act.selectionStart : null, y = scrollY;
  const setup = !DEMO && st.ready && !st.game && r !== "commish" && r !== "rules" && r !== "archers";
  const warn = st.err === "rules" ? "The league database isn't set up yet." : st.err ? "Can't reach the league right now. Showing what we have." : setup ? "This league isn't open for entries yet. You can browse archers and draft a team on this device." : !sizeOk() && st.game && !locked() && r === "team" ? "Entries are paused while the lineup is updated. You can pick archers now, and they'll be saved once entries reopen." : "";
  main.innerHTML = (warn ? `<p class="note">${warn}</p>` : "") + VIEWS[r]();
  if (sel != null && $("#aq")) { $("#aq").focus(); $("#aq").setSelectionRange(sel, sel); }
  if (r !== lastRoute) { lastRoute = r; if (y > 320) scrollTo(0, $("#nav").offsetTop - 8); }
}
let navAt = "", wasLocked = null;
/* What this visitor still has to do before the lock */
function reminder() {
  const n = me.picks.filter(id => BY[id] && !BY[id].out).length, more = ev.slots.length - n;
  const text = more === ev.slots.length ? "Make your picks" : more ? `${more} pick${more > 1 ? "s" : ""} left to make` : !me.cap ? "Choose your captain" : !st.user ? "Sign in to enter your team" : !me.name.trim() ? "Name your team" : "Your picks are in";
  return { text, href: "#team" };
}
function clock() {
  const L = locked(), open = !L && st.game && st.game.lock === "open";
  drawTimer($("#timer"), L || open ? 0 : lockMs(), `${when(lockMs(), "America/Chicago")} Central`, reminder());
  if (wasLocked === false && L) { wasLocked = L; render(true); } wasLocked = L;   /* the moment picks lock, the page stops taking them */
}
function head() {
  $("#lock").textContent = locked() ? "Lineups locked" : st.game && st.game.lock === "open" ? "Lineups open" : ""; clock();
  $("#nav").innerHTML = TABS.filter(t => t[0] !== "commish" || st.commish || route() === "commish").map(([k, t]) => `<a href="#${k}"${route() === k ? ' aria-current="page"' : ""}>${t}</a>`).join("");
  const N = $("#nav"), on = N.querySelector("[aria-current]"); if (on && navAt !== route()) { navAt = route(); N.scrollLeft = on.offsetLeft - N.offsetLeft - 40; } /* keep the open tab in view on phones */
  $("#acct").innerHTML = DEMO ? `Practice mode · <a href="./">Leave</a>` : st.user ? `${esc(st.user.name)} · <button class="link" data-a="signout">Sign out</button>` : `<a href="#team">Sign in</a>`;
}

/* ---------- actions ---------- */
/* A new archer list gets fresh projections. If that can't run, the list is still saved without them. */
async function newProjections(l) {
  try { const [{ addProjections, pastScores }, ...S] = await Promise.all([import("./project.js?v=8"), ...ev.past.map(x => fetch(new URL("../" + x.file, import.meta.url)).then(r => r.json()))]); return addProjections(l, ev.past.map((x, i) => pastScores(x, S[i])), DIV, SC); }
  catch (e) { console.warn("projections", e); toast("Saved without new projections."); return l; }
}
const mut = (d, fn, ok) => store.mutateDiv(d, fn).then(() => ok && toast(ok)).catch(oops);
function arm(k, go) { if (ui.armed === k) { ui.armed = ""; go(); } else { ui.armed = k; setTimeout(() => { if (ui.armed === k) { ui.armed = ""; render(); } }, 5000); } render(true); }
function addArcher(id) {
  const a = BY[id]; if (!a || me.picks.includes(id)) return; const free = i => !me.picks[i] && slotOk(ev.slots[i], a.d);
  let i = ui.slot != null && slotOk(ev.slots[ui.slot], a.d) ? ui.slot : ev.slots.findIndex((s, k) => s.divs && free(k)); if (i < 0) i = ev.slots.findIndex((_, k) => free(k));
  if (i < 0) return toast(`No open spot for ${DIV[a.d].name}. Remove someone first.`);
  const back = ui.slot != null; edit(() => { if (me.cap === me.picks[i]) me.cap = null; me.picks[i] = id; }); toast(`${a.n} added as pick ${i + 1}`);
  if (back) { ui.slot = null; ui.q = ""; ui.adiv = ""; location.hash = "team"; }
}
const AUTH = { "auth/invalid-credential": "That email and password don't match.", "auth/email-already-in-use": "That email already has an account. Sign in instead.", "auth/weak-password": "Use at least 6 characters.", "auth/unauthorized-domain": "Sign-in isn't switched on for this web address yet.", "auth/popup-blocked": "Your browser blocked the sign-in window. Allow pop-ups and try again." };
const authErr = e => { if (!/popup-closed|cancelled-popup/.test(e.code || "")) toast(AUTH[e.code] || "Sign-in didn't work. Please try again."); };
const drop = i => edit(() => { if (me.cap === me.picks[i]) me.cap = null; me.picks[i] = null; });

document.addEventListener("click", async e => {
  const b = e.target.closest("[data-a]"); if (!b) return; const a = b.dataset.a, i = +b.dataset.i, d = ui.cdiv, id = b.dataset.id;
  if (a === "pick") { ui.slot = i; ui.q = ""; ui.adiv = ""; ui.show = 100; location.hash = "archers"; }
  else if (a === "noslot") { ui.slot = null; ui.adiv = ""; ui.q = ""; location.hash = "team"; }
  else if (a === "cap") edit(() => { me.cap = me.cap === me.picks[i] ? null : me.picks[i]; });
  else if (a === "info") { openId = openId === id ? null : id; render(true); document.querySelector(`[data-a=info][data-id="${CSS.escape(id)}"]`)?.focus({ preventScroll: true }); }
  else if (a === "drop") drop(i); else if (a === "dropid") drop(me.picks.indexOf(id)); else if (a === "add") addArcher(id);
  else if (a === "more") { ui.show += 200; $("#arows").innerHTML = archerRows(); }
  else if (a === "sort") { ui.sort = b.dataset.v; ui.show = 100; $("#arows").innerHTML = archerRows(); }
  else if (a === "adiv") { ui.adiv = b.dataset.d; ui.show = 100; render(true); } else if (a === "div") { ui.div = b.dataset.d; render(true); }
  else if (a === "cdiv") { ui.cdiv = b.dataset.d; ui.preview = null; ui.order = null; render(true); }
  else if (a === "google") store.google().catch(authErr); else if (a === "signout") { clearTimeout(saveT); me = BLANK(); dirty = false; note = ""; try { localStorage.removeItem(DRAFT); } catch {} store.signOut(); }
  else if (a === "reset") { const v = $("#emailform").e.value.trim(); if (!v) return toast("Type your email first."); store.reset(v).then(() => toast("Password reset email sent.")).catch(authErr); }
  else if (a === "delpost") store.delPost(id).catch(oops);
  else if (!st.commish) return;
  else if (a === "elim") mut(d, r => { const E = { ...r.elim }, m = b.dataset.m; if (E[m] === id) delete E[m]; else E[m] = id; const D = divResult(r, DIV[d]); return { ...r, elim: pruneElim(r.seeds, D.cut, D.finalists, E), fin: null, up: {} }; });
  else if (a === "up") mut(d, r => { const U = { ...r.up }, m = b.dataset.m; if (U[m] === id) delete U[m]; else U[m] = id; return { ...r, up: pruneUp(r.fin, U) }; });
  else if (a === "resetbr") arm(a, () => mut(d, r => ({ q: r.q || {}, names: r.names || {}, alias: r.alias || {} }), "Bracket reset")); else if (a === "resetup") arm(a, () => mut(d, r => ({ ...r, fin: null, up: {} }), "Shoot-up reset"));
  else if (a === "mv") { const D = divResult(st.results[d], DIV[d]), L = [...(ui.order && ui.order.d === d ? ui.order.ids : suggestFinalists(D))], j = i + +b.dataset.v; [L[i], L[j]] = [L[j], L[i]]; ui.order = { d, ids: L }; render(true); }
  else if (a === "startup") { const D = divResult(st.results[d], DIV[d]), ids = ui.order && ui.order.d === d ? ui.order.ids : suggestFinalists(D); if ([...ids].sort().join() !== [...D.br.finalists].sort().join()) { ui.order = null; render(true); return toast("The finalists changed. Check the order again."); } ui.order = null; mut(d, r => ({ ...r, fin: ids, up: {} }), "Shoot-up started"); }
  else if (a === "scoresave") { const p = ui.preview; ui.preview = null; mut(p.d, r => r.seeds ? r : { ...r, q: { ...(r.q || {}), ...p.q } }, "Scores saved"); }
  else if (a === "allsave") { const p = ui.preview; ui.preview = null; toast("Saving…"); saveAll(p).then(() => render(true)); render(true); }
  else if (a === "rostersave") { const p = ui.preview; ui.preview = null; newProjections(p.list).then(l => store.saveRoster({ pulled: new Date().toLocaleDateString("en-CA"), list: l })).then(() => toast("Archer list saved")).catch(oops); }
  else if (a === "contacts") store.contacts().then(c => { ui.contacts = c; render(true); }).catch(oops);
  else if (a === "rmteam") arm("rm" + id, () => store.removeTeam(id).catch(oops));
  else if (a === "wipe") store.wipe();
  else if (a === "sim") { const T = fakeTeams(ev, list); if (st.mine) T.push(st.mine); store.load({ teams: T, entries: T.map(t => ({ id: t.id, name: t.name, owner: t.owner, at: t.at, full: teamProblems(t, ev, BY).length === 0, proj: sumOf(t) })), results: fakeResults(ev, list, i), game: { ...st.game, lock: i ? "locked" : "open" } }); toast(i ? "Practice results loaded" : "Practice teams loaded"); }
});
document.addEventListener("submit", async e => {
  e.preventDefault(); const f = e.target, v = Object.fromEntries(new FormData(f)), d = ui.cdiv; if (document.activeElement) document.activeElement.blur();
  if (f.id === "emailform") { ui.authUp = true; const up = e.submitter && e.submitter.name === "up"; (up ? store.emailUp(v.e.trim(), v.p, v.n.trim()) : store.emailIn(v.e.trim(), v.p)).catch(authErr); }
  else if (f.id === "post") { const t = v.t.trim(); if (t) store.post(t).then(() => { f.reset(); render(true); }).catch(oops); }
  else if (!st.commish) return;
  else if (f.id === "game") { /* Central time, allowing for daylight saving on the chosen date */
    const guess = Date.parse(v.at + ":00Z"), off = guess - Date.parse(new Date(guess).toLocaleString("sv-SE", { timeZone: "America/Chicago" }).replace(" ", "T") + "Z"); store.setGame({ lockAt: guess + off, lock: v.lock, picks: ev.slots.length }).then(() => toast("League saved")).catch(oops); }
  else if (f.id === "roster") { const { list: fresh } = parseRegistrations(v.t, DIV, ev.twins), m = mergeRoster(list, fresh), now = list.filter(a => !a.out).length;
    const ok = fresh.length > 20 && fresh.length > now * .7; ui.preview = { k: "roster", ok, list: m.list, msg: ok ? `Found ${fresh.length} archers: ${m.added} new, ${m.removed} no longer registered.` : `Found only ${fresh.length} archers, against ${now} now. That looks like part of the page, so nothing was changed. Copy the whole page and try again.` }; render(true); }
  else if (f.id === "all") { ui.preview = checkAll(v.t); render(true); }
  else if (f.id === "scores") { const r = parseScores(v.t, list.filter(a => a.d === d), ev.maxScore), n = Object.keys(r.q).length;
    ui.preview = { k: "scores", d, q: r.q, ok: n, bad: [...r.missed.map(x => `Not matched: ${x}`), ...r.bad.map(x => `Couldn't read: ${x}`)], msg: `Matched ${n} score${n === 1 ? "" : "s"}.${r.missed.length + r.bad.length ? " These lines need a look:" : ""}` }; render(true); }
  else if (f.id === "one") mut(d, r => r.seeds ? r : { ...r, q: { ...(r.q || {}), [v.id]: { s: +v.s, x: +v.x || 0, t: +v.t || 0 } } }, "Score saved");
  else if (f.id === "start") { const cut = +v.cut; mut(d, r => ({ q: r.q || {}, names: r.names || {}, alias: r.alias || {}, cut, seeds: ranking(r.q).slice(0, cut).map(x => x.id), elim: {}, fin: null, up: {} }), "Bracket started"); }
});
document.addEventListener("input", e => {
  if (e.target.id === "tname") { me.name = e.target.value; dirty = true; try { localStorage.setItem(DRAFT, JSON.stringify(me)); } catch {} queueSave(); showEntry(); }
  else if (e.target.id === "aq") { ui.q = e.target.value; ui.show = 100; $("#arows").innerHTML = archerRows(); }
});
document.addEventListener("change", e => { const s = e.target.closest && e.target.closest("[data-link]"); if (s && ui.preview && ui.preview.links) ui.preview.links[s.dataset.d + "|" + s.dataset.n] = s.value; });
document.addEventListener("focusout", () => setTimeout(() => { if (waiting) render(); }, 150));
addEventListener("hashchange", () => { if (route() !== "archers") ui.slot = null; ui.armed = ""; render(true); });
setInterval(() => { if (st) head(); }, 30000); setInterval(() => { if (st) clock(); }, 1000);

document.title = `${ev.title.join(" ")} · Ringer Fantasy Games`;
$("#title").innerHTML = esc(ev.title.join(" ")); $("#legal").textContent = "Fan-run fantasy league. " + (ev.disclaimer || "");
try { const r = await (await fetch(new URL("../" + ev.roster, import.meta.url))).json(); base = r.list; archersView.pulled = r.pulled; } catch (e) { console.warn("archer list", e); }
if (ev.places) try { from = placeFinder(await (await fetch(new URL("../" + ev.places + "?v=1", import.meta.url))).json()); } catch (e) { console.warn("flags", e); }
try { store = await (DEMO ? demoStore : liveStore)(LID, ev, s => { if (store) changed(s); }); changed(store.st); }
catch (e) { console.warn(e); $("#main").innerHTML = `<p class="note">Can't reach the league right now. Check your connection and reload.</p>`; }
/* This address used to forward to texasringer.live, and browsers that visited then still remember it.
   Asking for the front page fresh replaces that memory. The logo links to index.html for the same reason. */
if (!DEMO) fetch(new URL("../", import.meta.url), { cache: "reload", redirect: "manual" }).catch(() => {});
