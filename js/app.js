import { EVENTS, LOOK, LANCASTER_DIVS, lineup } from "./events.js?v=13";
import { divResult, points, standings, teamProblems, slotOk, reseat, suggestFinalists, pruneElim, pruneUp, ranking } from "./engine.js?v=8";
import { fold, key, realId, parseRegistrations, mergeRoster, parseScores, parseIanseo, matchDivision, mergeResults } from "./import.js?v=8";
import { placeFinder, splitName } from "./places.js?v=9";
import { cleanCode, cleanName, isYouth, MAX_SHOWS } from "./showdowns.js?v=4";
import { drawTimer } from "./timer.js?v=1";
import { onTarget } from "./target.js?v=1";
import { bigBoard, qrSvg, mover, pages, countdown, TURN } from "./bigboard.js?v=1";
import { liveStore, demoStore, isLocked } from "./store.js?v=14";
import { fakeTeams, fakeResults } from "./demo.js?v=2";

/* The league is the folder name, so a new league page is a copy of this folder */
const LID = location.pathname.split("/").filter(x => x && x !== "index.html").pop(), ev = EVENTS[LID], DIV = ev.divisions, SC = ev.scoring, CODES = Object.keys(DIV);
/* KID: this is the youth page, which is only played inside Youth Showdowns. OTHER: the page where the other kind of Showdown lives */
const KID = !!ev.parent, OTHER = KID ? ev.parent : ev.youth || "";
const DEMO = new URLSearchParams(location.search).has("demo"), DRAFT = `rfg-draft:${DEMO ? "demo:" : ""}${LID}`;
const $ = s => document.querySelector(s), esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const n1 = x => Number.isInteger(x) ? String(x) : x.toFixed(1), ord = n => n + (["th", "st", "nd", "rd"][(n % 100 >> 3) ^ 1 && n % 10] || "th");
const TABS = [["team", "My Team"], ["showdowns", "Showdowns"], ["archers", "Archers"], ["standings", "Everyone"], ["results", "Results"], ["rules", "Rules"], ["commish", "Commissioner"]];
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
const SHOWS = !!(ev.showdowns || DEMO), otherUrl = hash => `../${OTHER}/${DEMO ? "?demo=1" : ""}#${hash}`;
const shows = () => st.shows.filter(s => isYouth(s.id) === KID), others = () => OTHER ? st.shows.filter(s => isYouth(s.id) !== KID) : [];
const kidWord = KID ? "Youth Showdown" : "Showdown";
const route = () => { const r = location.hash.slice(1); if (KID && (r === "board" || r === "standings")) return "showdowns"; if (r === "board" || r.startsWith("board/")) return "board"; if (SHOWS && r.startsWith("show/")) return "showdowns"; if (SHOWS && r.startsWith("join/")) return "showdowns"; if (SHOWS && r === "talk") return "showdowns"; if (r === "showdowns" && !SHOWS) return "team"; return TABS.some(t => t[0] === r) ? r : "team"; };
const toast = m => { const t = $("#toast"), D = $("#signin"); (D && D.open ? D : document.body).append(t); t.textContent = m; t.classList.add("on"); clearTimeout(toast.t); toast.t = setTimeout(() => t.classList.remove("on"), 3200); };
const oops = e => { console.warn(e); toast(e && e.code === "permission-denied" ? (locked() ? "Lineups are locked, so that can't be saved." : "The database refused that. Check that the new rules are published.") : "That didn't save. Check your connection and try again."); };

function changed(s) {
  st = s; if (st.user && $("#signin") && $("#signin").open) $("#signin").close(); list = (st.roster || { list: base }).list; BY = Object.fromEntries(list.map(a => [a.id, a]));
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
  render(); showEntry(); shareProj(); if (SHOWS) lookUp();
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
  if (KID) return;
  const m = st.mine, e = m && st.entries.find(x => x.id === st.user.uid); if (!e || !e.full || dirty || saving || !canSave()) return;
  const proj = sumOf(m), k = `${e.name}|${proj}|${e.at}`; if (e.proj === proj || shared === k || !(m.picks || []).every(id => BY[id])) return; shared = k;
  store.saveProj(m, proj).catch(x => console.warn("projected total", x));
}

/* Says plainly whether this team is in the league, right under its name */
function entryLine() {
  if (locked()) return "";
  if (st.user && st.mine) { const p = teamProblems(me, ev, BY).length, only = p === 1 && !captain(); return `<p class="entry in"><b>${KID ? "Your youth team is saved." : "You're in the league."}</b> ${only ? "All you need now is a captain." : p ? "Finish your lineup before it locks." : "Your lineup is complete."} Changes save by themselves.</p>`; }
  if (!me.name.trim() && !me.picks.some(Boolean)) return "";
  return `<p class="entry"><b>You're not entered yet.</b> ${!st.user ? `<a href="#signin">Sign in</a> to enter this team.` : !me.name.trim() ? "Type a team name above to save your picks and enter." : canSave() ? "Saving your team…" : "Your picks are kept on this device for now."}</p>`;
}
const showEntry = () => { const e = $("#entry"); if (e) e.innerHTML = entryLine(); };

/* ---------- on the home screen ---------- */
const HOMED = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true, NOPE = "rfg-noapp";
const said = () => { try { return localStorage.getItem(NOPE); } catch { return ""; } };
const appBtn = () => HOMED || said() || !st.user ? "" : `<div class="getapp"><a class="btn gold" href="../install/"><svg viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2.500"/><path d="M12 6.500v8M8.800 11.500l3.200 3.200 3.200-3.200"/></svg>Get the app on your phone</a><button class="link" data-a="noapp">Hide this</button></div>`;
/* An icon can sit open on last month's league, so point the way once picks open for the next one */
const newer = () => { const { main } = lineup(EVENTS, [], Date.now()); return !DEMO && main && main.id !== (ev.parent || LID) && main.phase === "open" ? `<p class="note"><b>Picks are open for the ${esc(main.title[0])}.</b> <a href="../${main.id}/">Make your picks</a></p>` : ""; };
/* Coming back to a page that's been sitting: pick up a newer version of the site, but never while someone is in the middle of something */
let left0 = 0; document.addEventListener("visibilitychange", async () => {
  if (document.hidden) { left0 = Date.now(); return; } if (!left0 || Date.now() - left0 < 6e4 || DEMO) return; left0 = 0;
  try { const h = await (await fetch(location.pathname, { cache: "no-cache" })).text(), v = (h.match(/src="[^"]*app\.js\?v=(\d+)"/) || [])[1], mine = new URL(import.meta.url).searchParams.get("v"), act = document.activeElement;
    if (v && mine && v !== mine && !dirty && !saving && !($("#signin") && $("#signin").open) && !(act && /^(INPUT|TEXTAREA|SELECT)$/.test(act.tagName))) location.reload(); } catch {}
});

/* ---------- views ---------- */
/* The sign-in box every "Sign in" button opens, on any tab */
function openSignIn() {
  let D = $("#signin"); if (!D) { D = document.createElement("dialog"); D.id = "signin"; D.setAttribute("aria-label", "Sign in"); document.body.append(D); D.addEventListener("click", e => { if (e.target === D) D.close(); }); D.addEventListener("close", () => document.body.append($("#toast"))); }
  ui.authUp = false; D.innerHTML = `<button class="shut" data-a="shut" aria-label="Close">✕</button>${signIn()}`; if (!D.open) D.showModal();
}
function signIn() {
  return `<section class="card signin"><h3>Sign in to enter</h3><p class="mut">Your picks are kept on this device until you sign in. Texas Ringer fantasy accounts work here too. League commissioners can see your email address.</p>
  <button class="btn" data-a="google">Continue with Google</button>
  <details${ui.authUp ? " open" : ""}><summary>Use email and password</summary><form id="emailform">
  <label>Name<input name="n" autocomplete="name" maxlength="40" placeholder="Only for a new account"></label>
  <label>Email<input name="e" type="email" required autocomplete="email"></label>
  <label>Password<input name="p" type="password" required minlength="6" autocomplete="current-password"></label>
  <div class="row"><button class="btn sm" name="in">Sign in</button><button class="btn sm ghost" name="up">Create account</button><button type="button" class="link" data-a="reset">Forgot password</button></div></form></details></section>`;
}
/* The captain, spelled out: a warning until there is one, then a name */
const captain = () => me.cap && me.picks.includes(me.cap) && BY[me.cap] && !BY[me.cap].out ? BY[me.cap] : null;
function capLine() {
  const c = captain(), L = locked(), mine = me.picks.map((id, i) => [i, BY[id]]).filter(([, a]) => a && !a.out); if (!mine.length) return "";
  if (c) return `<p class="capis"><i>C</i> <span><b>Captain: ${esc(c.n)}</b> · scores ${ev.captain}×${L ? "" : ". Tap another flag to change."}</span></p>`;
  if (L) return `<p class="nocap"><b>No captain was picked for this team.</b></p>`;
  return `<section class="nocap"><div><b>You haven't picked a captain</b><p>Your captain scores ${ev.captain}×. Choose one here, or tap an archer's flag.</p></div><select id="capsel" aria-label="Choose your captain"><option value="">Choose your captain</option>${mine.map(([i, a]) => `<option value="${i}">${esc(a.n)}</option>`).join("")}</select></section>`;
}
/* The youth page opens up once you're in a Youth Showdown */
const gated = () => KID && !shows().length;
function gate() {
  const btns = `<div class="two"><button class="btn" data-a="showform" data-v="start">Create a Youth Showdown</button><button class="btn ghost" data-a="showform" data-v="code">Join with a code</button></div>`;
  return `${swap()}<h2>Pick the next generation</h2><p>Pick ${ev.slots.length} youth archers, one from each division, plus a captain. Youth teams are only played in a Showdown, so start one with your family, club or friends, or join one with a code.</p>${st.user ? st.showsReady ? btns : `<p class="empty">Loading…</p>` : signIn()}`;
}
const swap = () => KID ? `<p class="swap"><a href="${otherUrl("team")}">← Main league</a></p>` : "";
function teamView() {
  if (gated()) return gate();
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
  return `${swap()}${newer()}${appBtn()}${showStrip()}${L || !ev.prize ? "" : `<p class="prize">${ev.free ? "<b>Free to join.</b> " : ""}${esc(ev.prize)}</p>`}<div class="cols"><section><div class="hrow"><h2>${L ? esc(me.name || "My team") : "Build your team"}</h2>${st.user ? "" : `<button class="btn" data-a="signin">${L ? "Sign in to see your team" : "Sign in to enter"}</button>`}</div>${st.user || L ? "" : `<p class="need">You need to sign in for your team to count.</p>`}
  ${L ? "" : `<label class="tname">Team name<input id="tname" maxlength="40" value="${esc(me.name)}" placeholder="Name your team"></label><div id="entry" role="status">${entryLine()}</div>`}
  ${L || !cutNames.length ? "" : `<p class="entry in"><b>The roster spots changed.</b> ${esc(cutNames.join(" and "))} came off your team because there's no longer a spot for ${cutNames.length > 1 ? "them" : "that pick"}.</p>`}${capLine()}${L ? "" : `<div class="rhead"><span></span>${sum && !any ? `<b>${sum} projected</b>` : ""}</div>`}<ol class="roster">${rows}</ol></section>
  <aside><section class="card panel">${any ? "" : teamProj()}${tot && any ? `<p class="lbl">Points</p><div class="big">${n1(tot.pts)}</div><p>${ord(tot.place)} of ${st.teams.length} teams</p>` : `<p><b>${filled} of ${ev.slots.length}</b> archers picked</p>`}
  ${L ? `<p class="mut">${st.user && !st.mine ? "This account doesn't have a team in this league." : "Lineups are locked. Good luck!"}</p>` : probs.length ? `<ul class="todo">${probs.slice(0, 4).map(x => `<li>${esc(x)}</li>`).join("")}${probs.length > 4 ? `<li>and ${probs.length - 4} more</li>` : ""}</ul>` : `<p class="ok">Your lineup is complete.</p>`}
  ${st.user && !L ? `<p class="mut" id="savenote" role="status">${esc(note || (st.mine ? "Saved" : ""))}</p>` : ""}
  ${L ? "" : `<p class="mut">You can change anything until ${lockWords()}.</p>`}</section></aside></div>`;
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
const pastScore = a => a.vg ? `${a.vg[0]}${KID ? ` of ${a.vg[3] || 900}` : ""} with ${a.vg[1]} X${a.vg[1] === 1 ? "" : "'s"} at Vegas ${a.vg[2]}` : a.y ? `${a.y} in ${a.yy || ev.past[0].year}${a.yd ? ` (${esc((DIV[a.yd] || LANCASTER_DIVS[a.yd]).name)})` : ""}` : "No past score";
const projPlace = () => { if (locked() || !st.user) return ""; const R = projRank(st.entries), r = R.find(e => e.id === st.user.uid); return r && R.length > 1 ? `<p><b>Projected ${ord(r.place)}</b> of ${R.length} finished teams</p>` : ""; };
/* Adds up the picks, and says how many are only an average */
function teamProj() {
  const A = me.picks.map(id => BY[id]).filter(a => a && !a.out), K = A.filter(a => worth(a) != null), no = K.filter(a => a.p == null).length; if (!K.length) return "";
  return `<p class="lbl">Team projection</p><div class="big">${teamSum()}</div>${projPlace()}${no ? `<p>${no} pick${no > 1 ? "s have" : " has"} no past score, so ${no > 1 ? "they count" : "it counts"} as an average for the division</p>` : ""}`;
}
/* Youth archers have no projection, so their list sorts by past score, with Vegas turned into the same scale as Lancaster */
const sortBy = a => KID ? a.y ?? (a.vg ? (a.vg[0] + a.vg[1]) / (a.vg[3] || 900) * 600 : -1) : worth(a) ?? -1;
function pool(divs, q) {
  const k = fold(q).trim(); return list.filter(a => (!divs || divs.includes(a.d)) && (!k || fold(a.n).includes(k)))
    .sort((a, b) => !!a.out - !!b.out || ((P[b.id] || {}).tot || 0) - ((P[a.id] || {}).tot || 0) || (ui.sort === "p" ? sortBy(b) - sortBy(a) : 0) || a.n.split(" ").at(-1).localeCompare(b.n.split(" ").at(-1)));
}
/* Divisions that have a roster spot. With no flex spot, the others can't be picked, so they aren't offered */
const PICK = CODES.filter(c => ev.slots.some(s => slotOk(s, c)));
const chips = (act, cur, all, codes = CODES) => `<div class="chips" role="group" aria-label="Division">${all ? `<button data-a="${act}" data-d="" aria-pressed="${!cur}">All</button>` : ""}${codes.map(c => `<button data-a="${act}" data-d="${c}" aria-pressed="${cur === c}">${esc(DIV[c].short)}</button>`).join("")}</div>`;
function archerRows() {
  const slot = ui.slot != null ? ev.slots[ui.slot] : null, divs = ui.adiv ? [ui.adiv] : slot && slot.divs || PICK, L = pool(divs, ui.q), T = st.teams.length;
  return `<div class="sortrow"><span class="mut">${L.length} archer${L.length === 1 ? "" : "s"}</span><span>Sort by <button class="link" data-a="sort" data-v="n" aria-pressed="${ui.sort === "n"}">last name</button> <button class="link" data-a="sort" data-v="p" aria-pressed="${ui.sort === "p"}">${KID ? "past score" : "projection"}</button></span></div><ul class="list">${L.slice(0, ui.show).map(a => { const mine = me.picks.includes(a.id), p = P[a.id];
    const h = from(a.n); return `<li${a.out ? ' class="gone"' : ""}><span class="flag sm" style="--c:${look(a.d)[0]}"${h ? ` title="${esc(h.name)}"` : ""}>${flagArt(a)}</span><div><b>${esc(a.n)}</b><small>${tag(a.d)} ${a.out ? "No longer registered" : p ? breakdown(p) : `${pastScore(a)} · ${esc(a.t)} Eastern`}${locked() && T && !KID ? ` · on ${Math.round(100 * (owned[a.id] || 0) / T)}% of teams` : ""}</small></div>
    ${p ? `<b class="pts">${n1(p.tot)}</b>` : a.out ? "" : proj(a, 1)}${locked() || a.out ? "" : `<button class="btn sm${mine ? " ghost" : ""}" data-a="${mine ? "dropid" : "add"}" data-id="${esc(a.id)}">${mine ? "Remove" : "Add"}</button>`}</li>`; }).join("")}</ul>
    ${L.length > ui.show ? `<button class="btn ghost" data-a="more">Show more</button>` : ""}`;
}
function archersView() {
  if (gated()) return gate();
  const slot = ui.slot != null ? ev.slots[ui.slot] : null, pulled = (st.roster || {}).pulled || archersView.pulled;
  return `<h2>${slot ? `Pick ${ui.slot + 1}: ${esc(slot.label)}` : "Archers"}</h2>${slot ? `<p><button class="link" data-a="noslot">← Back to my team</button></p>` : `<p class="mut">Registered archers${pulled ? ` as of ${esc(pulled)}` : ""}. Late entries are added before lineups lock.</p>`}
  <input id="aq" type="search" placeholder="Search by name" value="${esc(ui.q)}" aria-label="Search archers">
  ${slot && slot.divs && slot.divs.length === 1 ? "" : slot && slot.divs ? `<div class="chips"><button data-a="adiv" data-d="" aria-pressed="${!ui.adiv}">Both</button>${slot.divs.map(c => `<button data-a="adiv" data-d="${c}" aria-pressed="${ui.adiv === c}">${esc(DIV[c].name)}</button>`).join("")}</div>` : chips("adiv", ui.adiv, true, PICK)}
  <div id="arows">${archerRows()}</div>`;
}
/* You vs. Everyone: your place, and the top ten on the target with you */
function versus(S, val) {
  const me = st.user && S.find(r => r.id === st.user.uid), ask = "How good were your picks against everyone else?";
  if (!S.length) return `<h2>You vs. Everyone</h2><p class="mut">${ask}</p>`;
  const spots = onTarget(S.map(r => ({ id: r.id, place: r.place, v: val(r) })), me ? me.id : ""), name = Object.fromEntries(S.map(r => [r.id, r.name]));
  const up = me && S.filter(r => val(r) > val(me)).at(-1), under = me ? S.filter(r => r.place > me.place).length : 0, d = up && val(up) - val(me), next = me && S.find(r => r.place > me.place), tie = me && S.some(r => r.id !== me.id && val(r) === val(me));
  const line = !me ? "" : up ? `${n1(d)} point${d === 1 ? "" : "s"} to catch ${esc(up.name)} in ${ord(up.place)}.` : tie ? "You're tied for the lead." : next ? `You're ${n1(val(me) - val(next))} ahead of ${esc(next.name)} in ${ord(next.place)}.` : "You're the first one on the target.";
  const card = me ? `<section class="vs"><div><span class="n">${ord(me.place)}</span><b>of ${S.length} team${S.length === 1 ? "" : "s"}</b></div><div><span class="n">${under}</span><b>team${under === 1 ? "" : "s"} behind you</b></div></section><p class="gap"><b>${line}</b></p>`
    : locked() ? "" : st.user ? `<p class="note">Finish your team, with a captain and a name, to see where you land. <a href="#team">Go to My Team</a></p>` : `<p class="note">Want to see where you'd land? <button class="btn sm" data-a="signin">Sign in to enter</button></p>`;
  return `<div class="hrow"><h2>You vs. Everyone</h2>${boardBtn("")}</div><p class="mut ask">${ask}</p><div class="aim"><div><div class="bull"><svg viewBox="0 0 400 400" role="img" aria-label="${S.length > 10 ? "The top ten teams" : "Every team"} on a target, best team closest to the middle"><image href="../img/target.svg?v=1" width="400" height="400"/>${spots.slice().sort((a, b) => a.me - b.me || b.place - a.place).map(p => { const L = p.x > 330 ? -(p.size + 52) : p.size + 6; return `<g${p.me ? ' class="me"' : ""}><title>${ord(p.place)}: ${esc(name[p.id])}</title><circle cx="${p.x}" cy="${p.y}" r="${p.size}"/><text x="${p.x}" y="${p.y + 6}">${p.place}</text>${p.me ? `<rect x="${p.x + L}" y="${p.y - 14}" width="46" height="28" rx="5"/><text class="y" x="${p.x + L + 23}" y="${p.y + 6}">You</text>` : ""}</g>`; }).join("")}</svg></div><p class="mut cap2">The closer to the middle, the better the picks.${S.length > spots.length ? ` Showing the top 10${me && me.place > 10 ? " and you" : ""}.` : ""}</p></div><div>${card}`;
}
function standingsView() {
  if (!locked()) { const E = [...st.entries].sort((a, b) => a.at - b.at), R = projRank(E), rest = E.filter(e => !R.some(r => r.id === e.id)), mine = e => st.user && e.id === st.user.uid ? " me" : "";
    return `${versus(R, e => e.proj)}${R.length ? `</div></div>` : ""}<h3>Projected standings</h3><p class="mut">${E.length} team${E.length === 1 ? "" : "s"} so far. A team shows up here once it has all ${ev.slots.length} picks and a captain. Only projected totals are shown. Picks stay hidden until lineups lock ${lockWords()}.</p>
    ${R.length ? `<ol class="board">${R.map(e => `<li class="still${mine(e)}">${projRow(e)}</li>`).join("")}</ol>` : E.length ? `<p class="empty">No projected totals yet.</p>` : `<p class="empty">No teams yet. Be the first to enter.</p>`}
    ${rest.length ? `<h3>Also in</h3><ul class="list">${rest.map(e => `<li><div><b>${esc(e.name)}</b><small>${esc(e.owner)}</small></div><small class="${e.full ? "ok" : "mut"}">${e.full ? "Lineup complete" : "Still picking"}</small></li>`).join("")}</ul>` : ""}`; }
  const e0 = early(), S = ranked(st.teams);
  return `${versus(S, e0 ? r => r.proj : r => r.pts)}${S.length ? `</div></div>` : ""}<h3>${e0 ? "Projected standings" : "Standings"}</h3><p class="mut">${early() ? "Real points replace these projections when the first scores come in." : "Ties go to the team that was saved first."} Tap a team to see its archers.</p>${st.teams.length ? board(st.teams) : `<p class="empty">No teams were entered.</p>`}`;
}
/* Between the lock and the first scores, teams are listed by projection */
const early = () => !Object.keys(P).length, ranked = T => early() ? projRank(T.map(t => ({ ...t, full: true, proj: sumOf(t) }))) : standings(T, P, ev.captain);
function board(T) {
  const e0 = early(), S = ranked(T), open = new Set([...document.querySelectorAll("details[data-t][open]")].map(d => d.dataset.t));
  return `<ol class="board">${S.map(t => `<li${st.user && t.id === st.user.uid ? ' class="me"' : ""}><details data-t="${esc(t.id)}"${open.has(t.id) ? " open" : ""}><summary>${e0 ? projRow(t) : `<span class="num">${t.place}</span><span class="who"><b>${esc(t.name)}</b><small>${esc(t.owner)}</small></span><b class="pts">${n1(t.pts)}</b>`}</summary>
  <ul class="mini">${(t.picks || []).filter(Boolean).map(id => { const p = P[id], c = t.cap === id; return `<li><span>${c ? "<b>C</b> " : ""}${nm(id)} ${BY[id] ? tag(BY[id].d) : ""}<small>${p ? breakdown(p) : "No score yet"}</small></span><b>${p ? n1(p.tot * (c ? ev.captain : 1)) : 0}</b></li>`; }).join("")}</ul></details></li>`).join("")}</ol>`;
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
function rulesView() {
  const best = SC.qualDepth + SC.cutBonus + 3 * SC.elimWin + SC.finish[0];
  return `<div class="prose"><h2>How it works</h2>${ev.free ? `<p>${KID ? "Youth Showdowns are" : "This league is"} free to join.</p>` : ""}${KID ? `<p>Youth teams are played only inside Showdowns, with people you know. There are no public standings.</p>` : ""}${ev.prize ? `<h3>Prizes</h3><p>${esc(ev.prize)}</p>` : ""}<h3>Pick ${ev.slots.length} archers</h3><ul>${ev.slots.map(s => `<li><b>${esc(s.label)}</b>${s.divs ? s.divs.length > 1 ? ": men's or women's division" : "" : ": any adult division"}</li>`).join("")}</ul>
  <p>Anyone can pick the same archer. Choose one captain, whose points count ${ev.captain}×. Lineups lock ${lockWords()}, just as the first line starts shooting. Until then nobody else can see your picks, including the commissioner on this site.${KID ? "" : " Once your team is complete, everyone can see its projected total and projected place on the Everyone tab."}</p>
  <h3>Scoring</h3><table><tbody><tr><td>Qualifying rank in the division</td><td class="r">1st = ${SC.qualDepth}, 2nd = ${SC.qualDepth - 1} … ${ord(SC.qualDepth)} = 1</td></tr><tr><td>Makes the elimination cut</td><td class="r">+${SC.cutBonus}</td></tr><tr><td>Each elimination match won, byes included</td><td class="r">+${SC.elimWin}</td></tr><tr><td>Shoot-up finish: 1st / 2nd / 3rd</td><td class="r">+${SC.finish.join(" / +")}</td></tr></tbody></table>
  <p>The most one archer can score is ${best}, or ${n1(best * ev.captain)} as captain. Divisions with a 16-archer bracket have one fewer elimination round, so their best is ${best - SC.elimWin}.</p>
  ${KID ? `<h3>Past scores</h3><p>Next to each archer is their latest score we could find, looking in this order. Youth archers don't get projections.</p><ol>${ev.past.map(x => `<li><a href="${x.url}">${x.vegas ? "The Vegas Shoot" : "Lancaster qualifying"}, ${x.year}</a></li>`).join("")}</ol><p>Lancaster is out of ${ev.maxScore}. Vegas is out of 600 for two days or 900 for three.</p>` : `<h3>Projections</h3><p>A projection is a rough guess at an archer's league points. We play out the tournament thousands of times, allowing for good and bad days, and average the points. Each archer's guess is based on the first of these we can find:</p>
  <ol>${ev.past.map(x => `<li><a href="${x.url}">${x.vegas ? "The Vegas Shoot" : "Lancaster qualifying"}, ${x.year}</a></li>`).join("")}</ol>
  <p>Vegas scores an X as 10 and Lancaster scores it as 11, so we add an archer's X's to their Vegas score. Someone who shoots 900 with 85 X's projects higher than someone who shoots 900 with 60.</p>
  <p>If we can't find a score, you'll see a gray number with a <b>~</b> in front. That's only the average for newcomers in that division. It says nothing about that archer, who could be a beginner or one of the best in the world.</p>`}
  <h3>Flags</h3><p>A flag shows the state or country listed for the archer at Lancaster or The Vegas Shoot. If we can't find one, you'll see a bow.</p>
  <h3>How the shoot-up works</h3><p>The two lowest-ranked finalists shoot first. Each winner moves up to face the next seed, until someone beats or is beaten by the top seed.</p>
  <h3>Cut and finals by division</h3><table><thead><tr><th>Division</th><th class="r">Cut</th><th class="r">Finalists</th></tr></thead><tbody>${CODES.map(c => `<tr><td>${esc(DIV[c].name)}</td><td class="r">${DIV[c].cut}</td><td class="r">${DIV[c].finalists}</td></tr>`).join("")}</tbody></table>
  ${SHOWS && !KID ? `<h3>Fantasy Showdowns</h3><p>A Showdown is you against your friends. Anyone can create one and share its code or link, which is the only way in. You make one team, and it counts in every Showdown you join and in the standings with everyone. You can join after lineups lock if your team was entered in time. Showdowns carry over to the next tournament.</p>${OTHER ? `<p>In a <b>Youth Showdown</b> you pick youth archers instead. That's a separate team, and it only counts in Youth Showdowns.</p>` : ""}` : ""}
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
  <button class="btn sm" data-a="allsave">Save all scores</button></div>`}${ui.carry && OTHER ? `<p class="note"><b>That page has the ${KID ? "adult" : "youth"} scores too.</b> <a href="${otherUrl("commish")}">Check the ${KID ? "main league" : "youth"} scores</a></p>` : ""}</section>`;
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
/* The results page holds every division, so one paste on either page is carried over to the other */
function carried() { if (!OTHER || ui.carried || !st.commish || !st.ready || !list.length) return; ui.carried = true;
  try { const x = JSON.parse(sessionStorage.getItem("rfg-paste") || "null"); if (x && x.from === OTHER) { sessionStorage.removeItem("rfg-paste"); const p = checkAll(x.t); if (!p.err) ui.preview = p; } } catch {} }
function commishView() {
  carried();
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
  ${KID ? `<p class="note"><b>These are the youth archers and scores.</b> <a href="${otherUrl("commish")}">Go to the main league's Commissioner page</a></p>` : ""}${pasteCard()}
  <section class="card"><h3>One division at a time</h3>${chips("cdiv", d)}<h4>${esc(DIV[d].name)}</h4>
  <h4 class="sec">1. Qualifying (${D.rank.length} scores in)</h4>${D.br ? `<p class="mut">The bracket has started, so qualifying is closed. Reset the bracket to change scores.</p>` : `<p class="mut">Paste scores in official order, one archer per line: name, score, 11s, 10s. New scores are added to what's already in.</p>
  <form id="scores"><textarea name="t" rows="5" aria-label="Qualifying scores" placeholder="Mike Example, 658, 58, 2"></textarea><button class="btn sm">Check scores</button></form>
  ${ui.preview && ui.preview.k === "scores" && ui.preview.d === d ? `<div class="note"><p>${esc(ui.preview.msg)}</p>${ui.preview.bad.length ? `<ul>${ui.preview.bad.map(b => `<li>${esc(b)}</li>`).join("")}</ul>` : ""}${ui.preview.ok ? `<button class="btn sm" data-a="scoresave">Save ${ui.preview.ok} scores</button>` : ""}</div>` : ""}
  <details><summary>Enter or fix one archer</summary><form id="one" class="row"><label>Archer<select name="id">${pool([d], "").map(a => `<option value="${esc(a.id)}">${esc(a.n)}</option>`).join("")}</select></label><label>Score<input name="s" type="number" min="0" max="${ev.maxScore}" required></label><label>11s<input name="x" type="number" min="0" max="60"></label><label>10s<input name="t" type="number" min="0" max="60"></label><button class="btn sm">Save score</button></form></details>`}
  <h4 class="sec">2. Elimination matches</h4>${D.br ? `<p class="mut">Tap each winner. Tap again to undo.</p>${bracketView(D, "elim")}<p>${arm("resetbr", "Reset this bracket")}</p>` : `<form id="start" class="row"><label>Cut<select name="cut">${[16, 32, 64].map(n => `<option${n === DIV[d].cut ? " selected" : ""}>${n}</option>`).join("")}</select></label><button class="btn sm"${D.rank.length > 1 ? "" : " disabled"}>Start the bracket</button></form><p class="mut">Only start once every line has shot. Seeds come from the qualifying ranks above.</p>`}
  <h4 class="sec">3. Shoot-up finals</h4>${D.su ? `<p class="mut">Tap each winner, starting with the first match.</p>${shootView(D, "up")}<p>${arm("resetup", "Reset the shoot-up")}</p>` : D.br && D.br.done ? `<p class="mut">Put finalists in official seed order. Officials seed by qualifying plus elimination score, so check this against their list.</p><ol class="mini order">${order.map((id, i) => `<li><span>${i + 1}. ${nm(id)}</span><span><button class="cbtn" data-a="mv" data-i="${i}" data-v="-1" aria-label="Move up"${i ? "" : " disabled"}>↑</button><button class="cbtn" data-a="mv" data-i="${i}" data-v="1" aria-label="Move down"${i < order.length - 1 ? "" : " disabled"}>↓</button></span></li>`).join("")}</ol><button class="btn sm" data-a="startup">Start the shoot-up</button>` : `<p class="mut">Opens when every elimination match has a winner.</p>`}</section>`;
}

/* ---------- Showdowns ---------- */
/* Everyone in a Showdown in order, then the people whose team isn't finished */
function showTable(s) {
  const ids = new Set(s.members.map(m => m.id)), T = st.teams.filter(t => ids.has(t.id)), E = st.entries.filter(e => ids.has(e.id)), R = KID && (!locked() || early()) ? [] : locked() ? ranked(T) : projRank(E);
  const rest = s.members.filter(m => !R.some(r => r.id === m.id)).map(m => { const e = E.find(x => x.id === m.id); return { id: m.id, name: e ? e.name : m.name, owner: e ? m.name : "", note: locked() ? e && KID ? "Waiting for scores" : "No team entered" : !e ? "No team yet" : e.full ? "Lineup complete" : "Still picking" }; });
  return { R, T, rest, me: st.user && R.find(r => r.id === st.user.uid), mineIn: E.some(e => st.user && e.id === st.user.uid && e.full), val: r => locked() && !early() ? r.pts : r.proj, unit: locked() && !early() ? "points" : "projected" };
}
const showRow = s => { const t = showTable(s), m = t.me; return `<li class="slot" style="--c:var(--royal)"><button class="open" data-a="show" data-id="${esc(s.id)}"><span class="flag"><b>${m ? ord(m.place) : "–"}</b><span>of ${s.members.length}</span></span><span class="who"><span class="ln${s.name.length > 14 ? " long" : ""}">${esc(s.name)}</span><span class="dv">${m ? `${n1(t.val(m))} ${t.unit}` : KID && t.mineIn ? locked() ? "Waiting for the first scores" : "Your team is in" : locked() ? "You have no team entered" : KID ? "Pick your youth team" : "Finish your team to get a rank"}</span></span><span class="go" aria-hidden="true">›</span></button></li>`; };
const otherRow = s => `<li class="slot" style="--c:var(--slate)"><a class="open" href="${otherUrl("show/" + esc(s.id))}"><span class="flag"><b class="sm">${KID ? "Pro &amp;<br>Adult" : "Youth"}</b></span><span class="who"><span class="ln${s.name.length > 14 ? " long" : ""}">${esc(s.name)}</span><span class="dv">${s.members.length} ${s.members.length === 1 ? "person" : "people"}</span></span><span class="go" aria-hidden="true">›</span></a></li>`;
const showRows = () => `<ul class="roster shows">${shows().map(showRow).join("")}${KID ? "" : others().map(otherRow).join("")}</ul>`;
/* On My Team: your Showdowns, or an invitation to create the first one */
const showBtn = (label, cls = "") => `<button class="btn ${cls}" data-a="showform" data-v="start">${label}</button>`;
function showStrip() {
  if (!SHOWS || !st.user) return "";
  if (shows().length || others().length && !KID) return `<section class="strip"><div class="hrow"><h2>Your ${kidWord}s</h2>${showBtn("Create another", "ghost sm")}</div>${showRows()}</section>`;
  return st.showsReady ? `<section class="promo"><div><h2><i>New</i> Challenge your friends</h2><p>Create a Showdown, text them the link, and see who picked best.</p></div><div class="acts">${showBtn("Create a Showdown")}<button class="link" data-a="showform" data-v="code">Got a code? Join one</button></div></section>` : "";
}
const inviteText = s => `You're invited to the ${s.name} ${kidWord} for the ${ev.title[0]}. Tap the link or use code ${s.code}.`, inviteUrl = s => DEMO ? `${location.origin}${location.pathname}?demo=1#join/${s.code}` : `${new URL("../invite/", location.href).href.split(/[?#]/)[0]}#join/${s.code}`   /* its own address, so the link shows the invitation picture */;
const back = `<p><button class="link" data-a="shows">← Your ${kidWord}s</button></p>`, inviteCode = () => location.hash.startsWith("#join/") ? cleanCode(location.hash.slice(6)) || "bad" : "";
function showsView() {
  const code = inviteCode(), s = shows().find(x => x.id === ui.sd);
  if (location.hash.startsWith("#show/") && !s) return st.user || !st.ready ? `<p class="empty">Opening your Showdown…</p>` : `<h2>Sign in to open this Showdown</h2>${signIn()}`;
  if (code) return joinView(code); if (s) return oneShow(s);
  if (st.user && ui.showForm === "start") return `${back}<h2>Create a ${kidWord}</h2><p class="mut">Only people with your code or link can find it or join.</p><form id="showstart">${!KID && OTHER ? `<fieldset class="kinds"><legend>Who do you want to pick?</legend>${[["", "Pro & Adult", "Uses the team you already have."], ["1", "Youth", `Archers 11 to 17. Everyone picks ${EVENTS[OTHER].slots.length} for a separate team.`]].map(([v, t, x]) => `<label><input type="radio" name="y" value="${v}"${(ui.kid ? "1" : "") === v ? " checked" : ""}><span><b>${esc(t)}</b><small>${esc(x)}</small></span></label>`).join("")}</fieldset>` : ""}<label>Name it<input name="n" maxlength="30" required autocomplete="off" placeholder="Tuesday Night"></label><p class="mut" id="showas"></p><button class="btn">Create it</button></form>`;
  if (ui.showForm === "code") return `${back}<h2>Join a Showdown</h2><p class="mut">Type the code your friend sent you.</p><form id="showcode"><label>Code<input name="c" maxlength="120" required autocomplete="off" autocapitalize="characters" spellcheck="false" class="codebox"></label><button class="btn">Find it</button></form>`;
  const acts = `<div class="two"><button class="btn" data-a="showform" data-v="start">Create a ${kidWord}</button><button class="btn ghost" data-a="showform" data-v="code">Join with a code</button></div>`;
  if (KID && !shows().length) return gate();
  if (KID) return `${swap()}<h2>Your Youth Showdowns</h2><p class="mut">Your one youth team counts in all of them.</p>${showRows()}${acts}`;
  const kids = OTHER ? `<section class="promo kids"><div><h2><i>New</i> Youth Showdowns</h2><p>Pick ${EVENTS[OTHER].slots.length} youth archers and play with your family, club or friends.</p></div><div class="acts"><button class="btn" data-a="showform" data-v="start" data-y="1">Create a Youth Showdown</button></div></section>` : "";
  if (!st.user) return `<h2>Fantasy Showdowns</h2><p>You against your friends. Create one, text your friends the code, and see who picked best. Your one team counts in every Showdown you join, and in the standings with everyone.</p><p><button class="btn ghost" data-a="showform" data-v="code">Join with a code</button></p>${signIn()}${kids}`;
  return `<h2>Your Showdowns</h2><p class="mut">You against your friends. Your one team counts in all of them.</p>${shows().length || others().length ? showRows() : st.showsReady ? `<p class="empty">You're not in one yet. Create one and text your friends the code.</p>` : `<p class="empty">Loading…</p>`}${acts}${kids}`;
}
function joinView(code) {
  const v = ui.inv && ui.inv.code === code ? ui.inv : null;
  if (code === "bad" || v && v.err) return `<h2>That code didn't work</h2><p>${v && v.err === "net" ? "We couldn't check it. Look at your connection and try again." : "It may have been changed, or the Showdown has ended. Ask your friend for a new one."}</p><p><button class="btn" data-a="showform" data-v="code">Try another code</button></p>`;
  if (!v || !v.sid) return `<p class="empty">Looking up the Showdown…</p>`;
  return `<h2>You're invited to the ${esc(v.name)} ${kidWord}</h2><p><b>Started by ${esc(v.owner)}.</b></p><p class="mut">${KID ? `Pick ${ev.slots.length} youth archers, one from each division, plus a captain. This team is separate from the main league.` : `Pick ${ev.slots.length} archers once. Your team plays in this Showdown and in the standings with everyone.`}</p>${st.user ? `<button class="btn wide" data-a="showjoin"${ui.busy ? " disabled" : ""}>Join this Showdown</button>` : `<p>Sign in below to join.</p>${signIn()}`}`;
}
/* Friends-only messages. Nothing shows until the messages have loaded */
function showTalk(s) {
  if (KID) return ""; const T = st.talk; if (!T || T.id !== s.id || !T.ready) return ""; const u = st.user.uid;
  return `<section class="talk"><h3>Showdown Talk</h3><p class="mut">Only people in this Showdown can see it.</p><form id="post"><textarea name="t" maxlength="280" rows="2" required aria-label="Your message" placeholder="Say something to the ${esc(s.name)} Showdown"></textarea><button class="btn sm">Post</button></form>
  ${T.posts.length ? `<ul class="list">${T.posts.map(p => `<li><div><small><b>${esc(p.name)}</b> · ${esc(when(p.at))}</small><p>${esc(p.text)}</p></div>${u === p.uid || u === s.by ? `<button class="link" data-a="delpost" data-id="${esc(p.id)}">Delete</button>` : ""}</li>`).join("")}</ul>` : `<p class="empty">Nobody has posted yet. Go first.</p>`}</section>`;
}
function oneShow(s) {
  const t = showTable(s), m = t.me, owner = st.user && st.user.uid === s.by, top = t.R[0], gap = m && top ? t.val(top) - t.val(m) : 0, arm = (k, label) => `<button class="link" data-a="${k}" data-id="${esc(s.id)}">${ui.armed === k + s.id ? "Tap again to confirm" : label}</button>`;
  const alone = s.members.length < 2, invite = `<section class="card invite"><h3>${alone ? "Now invite your friends" : "Invite friends"}</h3><p class="mut">Code</p><div class="code">${esc(s.code)}</div><button class="btn wide" data-a="showsend" data-id="${esc(s.id)}">Send the invite</button><p><button class="link" data-a="showcopy" data-id="${esc(s.id)}">Copy the link</button></p></section>`;
  const tied = m && t.R.filter(r => r.place === m.place).length > 1;
  return `${back}<div class="hrow"><h2>${esc(s.name)} ${kidWord}</h2>${boardBtn(s.id)}</div>${KID && !locked() ? t.mineIn ? `<p class="ok">Your team is in. <a href="#team">See or change it</a></p>` : `<p><a class="btn wide" href="#team">${st.mine ? "Finish your youth team" : "Pick your youth team"}</a></p>` : ""}${alone ? invite : ""}${m && t.R.length > 1 ? `<section class="card panel you"><span class="n">${ord(m.place)}</span><p><b>of ${t.R.length} ranked teams</b><br>${gap > 0 ? `${n1(gap)} point${gap === 1 ? "" : "s"} behind 1st` : tied || m.place > 1 ? "Tied for the lead" : `${n1(t.val(m) - t.val(t.R[1]))} ahead of 2nd`}</p></section>` : ""}
  ${t.R.length ? locked() ? board(t.T) : `<ol class="board">${t.R.map(e => `<li class="still${st.user && e.id === st.user.uid ? " me" : ""}">${projRow(e)}</li>`).join("")}</ol>` : KID ? "" : `<p class="empty">No finished teams yet.</p>`}
  ${t.rest.length ? `<ul class="list">${t.rest.map(r => `<li><div><b>${esc(r.name)}</b>${r.owner ? `<small>${esc(r.owner)}</small>` : ""}</div><small class="mut">${r.note}</small></li>`).join("")}</ul>` : ""}
  <p class="mut">${locked() ? "Tap a team to see its archers." : "Picks stay hidden until lineups lock. After that, tap a team to see its archers."}</p>
  ${showTalk(s)}
  ${alone ? "" : invite}
  ${owner ? `<details class="manage"${ui.mng === s.id ? " open" : ""}><summary>Manage this Showdown</summary><ul class="mini">${s.members.filter(x => x.id !== s.by).map(x => { const k = "kick" + s.id + x.id; return `<li><span>${esc(x.name)}</span><button class="link" data-a="showkick" data-id="${esc(s.id)}" data-u="${esc(x.id)}">${ui.armed === k ? "Tap again to remove" : "Remove"}</button></li>`; }).join("") || `<li class="mut">Nobody else has joined yet.</li>`}</ul>
  <p class="mut">A new code stops the old code and link from working. Everyone already in stays in.</p><p>${arm("showrecode", "Get a new code")}</p><p>${arm("showend", "End this Showdown")}</p></details>` : `<p>${arm("showleave", "Leave this Showdown")}</p>`}`;
}
/* ---------- the Big Board ---------- */
const moved = mover(), QR = {}, bb = { page: 0, turn: 0, hide: false, awake: null, t0: 0 };
const boardOf = () => location.hash.split("/")[1] || "";
function code2d(url) { if (!(url in QR)) { QR[url] = ""; qrSvg(url).then(s => { QR[url] = s; if (route() === "board") render(true); }).catch(e => console.warn("qr", e)); } return QR[url]; }
const boardBtn = (sid, label = "Open the Big Board") => `<a class="btn ghost sm" href="#board${sid ? "/" + esc(sid) : ""}">${label}</a>`;
function boardView() {
  const sid = boardOf(), s = sid && st.shows.find(x => x.id === sid), L = locked(), e0 = early(), val = r => L && !e0 ? r.pts : r.proj;
  const bar = `<div class="bbx"><button class="btn sm" data-a="bbfull">Full screen</button>${!L && (s || !sid) ? `<button class="btn sm" data-a="bbhide">${bb.hide ? "Show" : "Hide"} the ${sid ? "invite" : "join"} code</button>` : ""}<button class="btn sm" data-a="bbclose">Close</button></div>`;
  if (sid && !s) return `<section class="bb wait"><div>${!st.user && st.ready ? `<h1>Sign in to open this Big Board</h1><p>Only people in a Showdown can see it.</p><button class="btn" data-a="signin">Sign in</button>` : st.showsReady && st.user && (!st.shows.length || Date.now() - bb.t0 > 6000) ? `<h1>You're not in this Showdown</h1><p>Ask your friend for the invite.</p>` : `<h1>Opening the Big Board…</h1>`}</div></section>${bar}`;
  const T = s && showTable(s), S = (s ? T.R : L ? ranked(st.teams) : projRank(st.entries)).map(r => ({ id: r.id, place: r.place, name: r.name, owner: r.owner, v: val(r) }));
  const url = s ? inviteUrl(s) : `${location.origin}/`, open = !L && !bb.hide;
  return bigBoard({ title: s ? `${s.name} ${kidWord}` : "You vs. Everyone", sub: ev.title.join(" "), rows: S, unit: e0 ? "Projected points" : "Points", meId: st.user ? st.user.uid : "", page: bb.page, moved: moved(sid || "all", S), locked: L, lockIn: L || st.game && st.game.lock === "open" ? 0 : lockMs() - Date.now(), when: `${when(lockMs(), "America/Chicago")} Central`, live: L && !e0, waiting: L ? 0 : s ? T.rest.length : st.entries.length - S.length,
    invite: open ? { qr: code2d(url), head: s ? "Get in on it" : "Play free", line: s ? "Scan to join this Showdown" : `Scan, or go to ${location.host}`, code: s ? s.code : "" } : null, empty: KID ? "Places show up with the first scores." : "No finished teams yet. Who's first?" }) + bar;
}
/* Keeps a TV from falling asleep, turns the page when there are more than ten teams, and hides the buttons when nobody's touching them */
let stirT = 0; const stir = () => { document.body.classList.add("stir"); clearTimeout(stirT); stirT = setTimeout(() => document.body.classList.remove("stir"), 4000); };
async function boardMode() {
  const on = route() === "board"; if (on === document.body.classList.contains("bbon")) return; document.body.classList.toggle("bbon", on);
  if (!on) { if (bb.awake) { bb.awake.release().catch(() => {}); bb.awake = null; } if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); return; }
  bb.page = bb.turn = 0; bb.t0 = Date.now(); scrollTo(0, 0); stir(); keepAwake();
}
async function keepAwake() { try { if (route() === "board" && navigator.wakeLock && !document.hidden) bb.awake = await navigator.wakeLock.request("screen"); } catch {} }
function boardTick() {
  if (route() !== "board") return; const t = $("#bbt"), ms = lockMs() - Date.now(); if (t) t.innerHTML = countdown(Math.max(0, ms));
  if (++bb.turn >= TURN) { bb.turn = 0; const n = document.querySelector(".bb .ft span + span"); if (n) { bb.page++; render(true); } }
}
document.addEventListener("visibilitychange", keepAwake); ["mousemove", "touchstart", "keydown"].forEach(k => addEventListener(k, () => document.body.classList.contains("bbon") && stir(), { passive: true }));
/* Finds out what an invite opens. Someone who's already in goes straight there */
async function lookUp() {
  /* Which page a Showdown opens on depends on its kind */
  const want = (location.hash.match(/^#show\/([a-z0-9-]+)/i) || [])[1];
  if (want && st && st.user && st.showsReady) { const x = st.shows.find(s => s.id === want); if (x && isYouth(x.id) === KID) { ui.sd = want; history.replaceState(null, "", "#showdowns"); return render(true); } if (x && OTHER) return location.replace(otherUrl("show/" + want));
    if (!x) { clearTimeout(lookUp.t); lookUp.t = setTimeout(() => { if (location.hash === "#show/" + want && !st.shows.some(s => s.id === want)) location.hash = "showdowns"; }, 5000); } }
  const code = inviteCode(); if (!code || code === "bad" || !st) return;
  const have = st.shows.find(s => s.code === code); if (have && isYouth(have.id) !== KID && OTHER) return location.replace(otherUrl("show/" + have.id)); if (have) { ui.sd = have.id; ui.inv = null; location.hash = "showdowns"; return; }
  if (ui.inv && ui.inv.code === code) return; ui.inv = { code };
  try { const v = await store.lookShow(code); if (isYouth(v.sid) !== KID) { if (OTHER) return location.replace(otherUrl("join/" + code)); ui.inv = { code, err: "gone" }; } else ui.inv = v; } catch (e) { console.warn("invite", e); ui.inv = { code, err: e.code === "not-found" ? "gone" : "net" }; }
  render(true);
}
const showErr = e => { console.warn("showdown", e); ui.busy = false; render(true); toast(e.code === "too-many" ? `You can be in up to ${MAX_SHOWS} Showdowns.` : e.code === "permission-denied" ? "That didn't work. The code may have just changed." : "That didn't work. Check your connection and try again."); };
const toShow = id => { ui.sd = id; ui.showForm = null; ui.inv = null; ui.busy = false; if (route() === "showdowns" && !inviteCode()) render(true); else location.hash = "showdowns"; };
async function copyInvite(s, all) { const t = all ? `${inviteText(s)} ${inviteUrl(s)}` : inviteUrl(s); try { await navigator.clipboard.writeText(t); toast(all ? "Invite copied. Paste it in a text." : "Link copied"); } catch { prompt("Copy this:", t); } }

/* ---------- drawing ---------- */
const VIEWS = { board: boardView, showdowns: showsView, team: teamView, archers: archersView, standings: standingsView, results: resultsView, rules: rulesView, commish: commishView };
let lastRoute = "", waiting = false;
/* While someone types in Showdown Talk, friends joining and new messages still show up around the box */
function freshen(main) {
  const T = document.createElement("div"); T.innerHTML = VIEWS.showdowns();
  for (const q of [":scope > .you", ":scope > .board", ":scope > .list", ".talk > .list, .talk > .empty"]) { const was = main.querySelector(q), now = T.querySelector(q); if (was && now) was.replaceWith(now); else if (now && q === ":scope > .list") main.querySelector(":scope > .board, :scope > .empty")?.after(now); else if (was && q === ":scope > .list") was.remove(); }
}
function render(force) {
  if (!st) return; const r = route(), act = document.activeElement, main = $("#main");
  /* Don't redraw under someone who is typing */
  if (!force && r === lastRoute && act && main.contains(act) && /^(INPUT|TEXTAREA|SELECT)$/.test(act.tagName) && !["aq"].includes(act.id)) { waiting = true; head(); if (act.closest("#post")) freshen(main); return; }
  waiting = false; boardMode(); head(); if (store) store.openTalk(!KID && r === "showdowns" && !inviteCode() && st.shows.some(s => s.id === ui.sd) ? ui.sd : "");
  const sel = act && act.id === "aq" ? act.selectionStart : null, y = scrollY;
  const setup = !DEMO && st.ready && !st.game && r !== "commish" && r !== "rules" && r !== "archers";
  const warn = st.err === "rules" ? "The league database isn't set up yet." : st.err ? "Can't reach the league right now. Showing what we have." : setup ? "This league isn't open for entries yet. You can browse archers and draft a team on this device." : !sizeOk() && st.game && !locked() && r === "team" ? "Entries are paused while the lineup is updated. You can pick archers now, and they'll be saved once entries reopen." : "";
  main.innerHTML = (warn && r !== "board" ? `<p class="note">${warn}</p>` : "") + VIEWS[r]();
  if (sel != null && $("#aq")) { $("#aq").focus(); $("#aq").setSelectionRange(sel, sel); }
  if (r !== lastRoute) { lastRoute = r; if (y > 320) scrollTo(0, $("#nav").offsetTop - 8); }
}
let navAt = "", wasLocked = null;
/* What this visitor still has to do before the lock */
function reminder() {
  if (gated()) return { text: st.user ? "Create a Showdown" : "Sign in to play", href: st.user ? "#showdowns" : "#signin" };
  const n = me.picks.filter(id => BY[id] && !BY[id].out).length, more = ev.slots.length - n;
  const text = more === ev.slots.length ? "Make your picks" : more ? `${more} pick${more > 1 ? "s" : ""} left to make` : !me.cap ? "Choose your captain" : !st.user ? "Sign in to enter your team" : !me.name.trim() ? "Name your team" : "Your picks are in";
  return { text, href: text.startsWith("Sign in") ? "#signin" : "#team" };
}
function clock() {
  const L = locked(), open = !L && st.game && st.game.lock === "open";
  drawTimer($("#timer"), L || open ? 0 : lockMs(), `${when(lockMs(), "America/Chicago")} Central`, reminder());
  boardTick();
  if (wasLocked === false && L) { wasLocked = L; render(true); } wasLocked = L;   /* the moment picks lock, the page stops taking them */
}
function head() {
  $("#lock").textContent = locked() ? "Lineups locked" : st.game && st.game.lock === "open" ? "Lineups open" : ""; clock();
  $("#nav").innerHTML = TABS.filter(t => t[0] !== "showdowns" || SHOWS).filter(t => !KID || t[0] !== "standings").filter(t => t[0] !== "commish" || st.commish || route() === "commish").map(([k, t]) => `<a href="#${k}"${route() === k ? ' aria-current="page"' : ""}>${t}</a>`).join("");
  const N = $("#nav"), on = N.querySelector("[aria-current]"); if (on && navAt !== route()) { navAt = route(); N.scrollLeft = on.offsetLeft - N.offsetLeft - 40; } /* keep the open tab in view on phones */
  $("#acct").innerHTML = DEMO ? `Practice mode · <a href="./">Leave</a>` : st.user ? `${esc(st.user.name)} · <button class="link" data-a="signout">Sign out</button>` : `<button class="btn sm" data-a="signin">Sign in</button>`;
}

/* ---------- actions ---------- */
/* A new archer list gets fresh projections. If that can't run, the list is still saved without them. */
async function newProjections(l) {
  /* Youth archers keep the past scores already on file. Anyone new shows "No past score" */
  if (KID) { const B = Object.fromEntries([...base, ...list].map(a => [a.id, a])); return l.map(a => { const o = B[a.id] || {}; return { ...a, ...Object.fromEntries(["y", "yy", "yd", "vg"].filter(k => o[k] != null).map(k => [k, o[k]])) }; }); }
  try { const [{ addProjections, pastScores }, ...S] = await Promise.all([import("./project.js?v=9"), ...ev.past.map(x => fetch(new URL("../" + x.file, import.meta.url)).then(r => r.json()))]); return addProjections(l, ev.past.map((x, i) => pastScores(x, S[i])), DIV, SC); }
  catch (e) { console.warn("projections", e); toast("Saved without new projections."); return l; }
}
function sim(i) { const T = fakeTeams(ev, list); if (st.mine) T.push(st.mine); store.load({ teams: T, entries: T.map(t => ({ id: t.id, name: t.name, owner: t.owner, at: t.at, full: teamProblems(t, ev, BY).length === 0, proj: sumOf(t) })), results: fakeResults(ev, list, i), game: { ...st.game, lock: i ? "locked" : "open" } }); }
const practice = () => { if (DEMO && st.entries.length < 2) sim(0); };   /* a practice Showdown needs practice friends */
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
  if (e.target.closest('a[href="#signin"]')) { e.preventDefault(); return openSignIn(); }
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
  else if (a === "bbclose") { const sid = boardOf(); if (sid && st.shows.some(s => s.id === sid)) toShow(sid); else location.hash = sid ? "showdowns" : "standings"; }
  else if (a === "bbhide") { bb.hide = !bb.hide; render(true); } else if (a === "bbfull") { if (document.fullscreenElement) document.exitFullscreen(); else if (document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().catch(() => toast("This browser can't go full screen.")); else toast("This browser can't go full screen. Try it on a computer."); }
  else if (a === "noapp") { try { localStorage.setItem(NOPE, "1"); } catch {} render(true); }
  else if (a === "signin") openSignIn(); else if (a === "shut") $("#signin").close();
  else if (a === "google") store.google().catch(authErr); else if (a === "signout") { clearTimeout(saveT); ui.sd = ui.showForm = null; me = BLANK(); dirty = false; note = ""; try { localStorage.removeItem(DRAFT); } catch {} store.signOut(); }
  else if (a === "reset") { const v = b.closest("form").e.value.trim(); if (!v) return toast("Type your email first."); store.reset(v).then(() => toast("Password reset email sent.")).catch(authErr); }
  else if (a === "delpost") store.delTalk(ui.sd, id).catch(oops);
  else if (a === "shows") { ui.sd = ui.showForm = null; ui.armed = ""; render(true); scrollTo(0, 0); }
  else if (a === "show") { toShow(id); scrollTo(0, $("#nav").offsetTop - 8); }
  else if (a === "showform") { ui.showForm = b.dataset.v; ui.kid = !!b.dataset.y; ui.sd = null; const go = () => { const f = $("#main form input:not([type=radio])"); if (f) f.focus(); }; if (inviteCode() || route() !== "showdowns") { location.hash = "showdowns"; setTimeout(() => { scrollTo(0, 0); go(); }, 60); } else { render(true); go(); } }
  else if (a === "showjoin") { if (ui.busy) return; ui.busy = true; b.disabled = true; practice(); store.joinShow(ui.inv).then(x => { toast("You're in"); toShow(x); }).catch(showErr); }
  else if (a === "showsend" || a === "showcopy") { const s = st.shows.find(x => x.id === id); if (!s) return; if (a === "showsend" && navigator.share && matchMedia("(pointer:coarse)").matches) navigator.share({ text: inviteText(s), url: inviteUrl(s) }).catch(e => e.name === "AbortError" || copyInvite(s, true)); else copyInvite(s, a === "showsend"); }
  else if (a === "showkick" || a === "showrecode" || a === "showend") { ui.mng = id;
    if (a === "showkick") arm("kick" + id + b.dataset.u, () => store.kickShow(id, b.dataset.u).then(() => toast("Removed. Get a new code so they can't rejoin.")).catch(showErr));
    else if (a === "showrecode") arm(a + id, () => store.recodeShow(id).then(() => toast("New code ready")).catch(showErr));
    else arm(a + id, () => store.endShow(id).then(() => { ui.sd = null; render(true); toast("Showdown ended"); }).catch(showErr)); }
  else if (a === "showleave") arm(a + id, () => store.leaveShow(id).then(() => { ui.sd = null; render(true); toast("You left the Showdown"); }).catch(showErr));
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
  else if (a === "sim") { sim(i); toast(i ? "Practice results loaded" : "Practice teams loaded"); }
});
document.addEventListener("submit", async e => {
  e.preventDefault(); const f = e.target, v = Object.fromEntries(new FormData(f)), d = ui.cdiv; if (document.activeElement) document.activeElement.blur();
  if (f.id === "emailform") { ui.authUp = true; const up = e.submitter && e.submitter.name === "up"; (up ? store.emailUp(v.e.trim(), v.p, v.n.trim()) : store.emailIn(v.e.trim(), v.p)).catch(authErr); }
  else if (f.id === "post") { const t = v.t.trim(); if (t && ui.sd) store.postTalk(ui.sd, t).then(() => { f.reset(); render(true); }).catch(oops); }
  else if (f.id === "showstart") { const n = cleanName(v.n); if (!n) return toast("Give it a name first."); if (ui.busy) return; ui.busy = true; const y = KID || v.y === "1"; if (DEMO && y && !KID) return location.assign(otherUrl("showdowns")); practice(); store.startShow(n, y).then(x => { if (y !== KID) return location.assign(otherUrl("show/" + x)); toast(`Your ${kidWord} is ready`); toShow(x); }).catch(showErr); }
  else if (f.id === "showcode") { const c = cleanCode(v.c); if (!c) return toast("A code has 6 letters and numbers."); ui.showForm = null; location.hash = "join/" + c; }
  else if (!st.commish) return;
  else if (f.id === "game") { /* Central time, allowing for daylight saving on the chosen date */
    const guess = Date.parse(v.at + ":00Z"), off = guess - Date.parse(new Date(guess).toLocaleString("sv-SE", { timeZone: "America/Chicago" }).replace(" ", "T") + "Z"); store.setGame({ lockAt: guess + off, lock: v.lock, picks: ev.slots.length }).then(() => toast("League saved")).catch(oops); }
  else if (f.id === "roster") { const { list: fresh } = parseRegistrations(v.t, DIV, ev.twins), m = mergeRoster(list, fresh), now = list.filter(a => !a.out).length;
    const ok = fresh.length > 20 && fresh.length > now * .7; ui.preview = { k: "roster", ok, list: m.list, msg: ok ? `Found ${fresh.length} archers: ${m.added} new, ${m.removed} no longer registered.` : `Found only ${fresh.length} archers, against ${now} now. That looks like part of the page, so nothing was changed. Copy the whole page and try again.` }; render(true); }
  else if (f.id === "all") { ui.preview = checkAll(v.t); ui.carry = false; if (OTHER && !ui.preview.err) try { sessionStorage.setItem("rfg-paste", JSON.stringify({ from: LID, t: v.t })); ui.carry = true; } catch {} render(true); }
  else if (f.id === "scores") { const r = parseScores(v.t, list.filter(a => a.d === d), ev.maxScore), n = Object.keys(r.q).length;
    ui.preview = { k: "scores", d, q: r.q, ok: n, bad: [...r.missed.map(x => `Not matched: ${x}`), ...r.bad.map(x => `Couldn't read: ${x}`)], msg: `Matched ${n} score${n === 1 ? "" : "s"}.${r.missed.length + r.bad.length ? " These lines need a look:" : ""}` }; render(true); }
  else if (f.id === "one") mut(d, r => r.seeds ? r : { ...r, q: { ...(r.q || {}), [v.id]: { s: +v.s, x: +v.x || 0, t: +v.t || 0 } } }, "Score saved");
  else if (f.id === "start") { const cut = +v.cut; mut(d, r => ({ q: r.q || {}, names: r.names || {}, alias: r.alias || {}, cut, seeds: ranking(r.q).slice(0, cut).map(x => x.id), elim: {}, fin: null, up: {} }), "Bracket started"); }
});
document.addEventListener("input", e => {
  if (e.target.id === "tname") { me.name = e.target.value; dirty = true; try { localStorage.setItem(DRAFT, JSON.stringify(me)); } catch {} queueSave(); showEntry(); }
  else if (e.target.form && e.target.form.id === "showstart") { const n = cleanName(e.target.value); $("#showas").innerHTML = n ? `It will show as <b>${esc(n)} ${KID || e.target.form.y && e.target.form.y.value === "1" ? "Youth " : ""}Showdown</b>.` : ""; }
  else if (e.target.id === "aq") { ui.q = e.target.value; ui.show = 100; $("#arows").innerHTML = archerRows(); }
});
document.addEventListener("change", e => {
  if (e.target.id === "capsel" && e.target.value) { const id = me.picks[+e.target.value]; e.target.blur(); return edit(() => { me.cap = id; }); }
  const s = e.target.closest && e.target.closest("[data-link]"); if (s && ui.preview && ui.preview.links) ui.preview.links[s.dataset.d + "|" + s.dataset.n] = s.value; });
document.addEventListener("focusout", () => setTimeout(() => { if (waiting) render(); }, 150));
addEventListener("hashchange", () => { if (route() !== "archers") ui.slot = null; if (route() !== "showdowns") ui.sd = ui.showForm = null; ui.armed = ""; if (SHOWS) lookUp(); render(true); });
setInterval(() => { if (st) head(); }, 30000); setInterval(() => { if (st) clock(); }, 1000);

document.title = `${ev.title.join(" ")} · Fantasy Archery`;
$("#title").innerHTML = esc(ev.title.join(" ")); $("#legal").textContent = "Fan-run fantasy league. " + (ev.disclaimer || "");
/* The archer list, the flags and the database all load at the same time, so a first visit isn't one wait after another */
const J = p => fetch(new URL("../" + p, import.meta.url)).then(r => r.json()), opening = (DEMO ? demoStore : liveStore)(LID, ev, s => { if (store) changed(s); }); opening.catch(() => {});
await Promise.all([J(ev.roster).then(r => { base = r.list; archersView.pulled = r.pulled; }).catch(e => console.warn("archer list", e)), ev.places && J(ev.places + "?v=1").then(p => { from = placeFinder(p); }).catch(e => console.warn("flags", e))]);
try { store = await opening; changed(store.st); }
catch (e) { console.warn(e); $("#main").innerHTML = `<p class="note">Can't reach the league right now. Check your connection and reload.</p>`; }
/* This address used to forward to texasringer.live, and browsers that visited then still remember it.
   Asking for the front page fresh replaces that memory. The logo links to index.html for the same reason. */
if (!DEMO) fetch(new URL("../", import.meta.url), { cache: "reload", redirect: "manual" }).catch(() => {});
