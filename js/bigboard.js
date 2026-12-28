/* The Big Board: a full-screen leaderboard for a TV. One for the whole league, and one for each Showdown.
   Everything is sized from --u, one hundredth of the screen's width (or its height, whichever is tighter), so it fills any TV or laptop without scrolling */
import { onTarget } from "./target.js?v=1";
import { left } from "./timer.js?v=1";
export const ROWS = 10, TURN = 12;   /* teams on screen at once, and seconds before the next ten */
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const pages = n => Math.max(1, Math.ceil(n / ROWS));
export const countdown = ms => left(ms).filter(([u, n]) => u !== "day" || n).map(([u, n]) => `<span><b>${u === "day" ? n : String(n).padStart(2, "0")}</b>${u}${u === "day" && n !== 1 ? "s" : ""}</span>`).join("");
/* Remembers the last different order, so a team shows how many places it has moved since then */
export function mover() {
  const M = {};
  return (key, rows) => { const now = JSON.stringify(rows.map(r => [r.id, r.place])), m = M[key] ||= { now, was: null }; if (m.now !== now) { m.was = Object.fromEntries(JSON.parse(m.now)); m.now = now; } return id => m.was && m.was[id] ? m.was[id] - (rows.find(r => r.id === id) || {}).place || 0 : 0; };
}
const arrow = n => n ? `<i class="${n > 0 ? "up" : "dn"}" aria-label="${n > 0 ? "up" : "down"} ${Math.abs(n)}">${n > 0 ? "▲" : "▼"}${Math.abs(n)}</i>` : "";
/* o: title, sub, rows [{ id, place, name, owner, v }] best first, unit, meId, page, moved(id), locked, lockIn (ms until the lock, or 0), when, live, waiting, invite { qr, head, line, code }, empty */
export function bigBoard(o) {
  const n = o.rows.length, P = pages(n), p = o.page % P, show = o.rows.slice(p * ROWS, p * ROWS + ROWS), fit = Math.max(6, Math.min(ROWS, n)), spots = onTarget(o.rows, o.meId), I = o.invite;
  return `<section class="bb" style="--rows:${fit};--k:${(ROWS / fit).toFixed(3)}"><header><img src="../img/logo.svg?v=3" alt="Fantasy Archery" width="592" height="330"><div class="tt"><h1 style="--fs:${o.title.length > 30 ? 2.8 : o.title.length > 17 ? 3.3 : 4.4}">${esc(o.title)}</h1><p>${esc(o.sub)}</p></div>
  <div class="st">${o.lockIn > 0 ? `<small>Picks lock in</small><div class="cd" id="bbt" role="timer">${countdown(o.lockIn)}</div><small>${esc(o.when)}</small>` : !o.locked ? `<strong>Picks are open</strong>` : `<strong class="${o.live ? "on" : ""}">${o.live ? "Live" : "Picks are locked"}</strong><small>${o.live ? "Updates as scores come in" : "Waiting on the first scores"}</small>`}</div></header>
  <div class="mid"><div class="bull"><svg viewBox="0 0 400 400" role="img" aria-label="Teams on a target, best team closest to the middle"><image href="../img/target.svg?v=1" width="400" height="400"/>${spots.slice().sort((a, b) => a.me - b.me || b.place - a.place).map(s => `<g${s.me ? ' class="me"' : ""}><circle cx="${s.x}" cy="${s.y}" r="${s.size}"/><text x="${s.x}" y="${s.y + 6}">${s.place}</text></g>`).join("")}</svg></div>
  <div class="lb">${n ? `<ol>${show.map(r => `<li class="${r.place === 1 ? "one" : ""}${r.id === o.meId ? " me" : ""}"><span class="pl">${r.place}</span><span class="nm"><b>${esc(r.name)}</b><small>${esc(r.owner)}</small></span>${arrow(o.moved(r.id))}<span class="pt">${Number.isInteger(r.v) ? r.v : r.v.toFixed(1)}</span></li>`).join("")}</ol>` : `<p class="none">${esc(o.empty)}</p>`}
  <p class="ft"><span>${n ? esc(o.unit) : ""}${o.waiting ? `${n ? " · " : ""}${o.waiting} still picking` : ""}</span>${P > 1 ? `<span>${p * ROWS + 1} to ${Math.min(n, p * ROWS + ROWS)} of ${n} teams</span>` : ""}</p></div>
  ${I ? `<aside class="iv">${I.qr ? `<div class="qr">${I.qr}</div>` : ""}<h2>${esc(I.head)}</h2><p>${esc(I.line)}</p>${I.code ? `<p class="cd2"><small>Or use code</small><b>${esc(I.code)}</b></p>` : ""}</aside>` : ""}</div></section>`;
}
/* A QR code as one crisp shape */
export async function qrSvg(text) {
  const { default: make } = await import("./vendor/qrcode.js"), q = make(0, "M"); q.addData(text); q.make(); const n = q.getModuleCount(); let d = "";
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (q.isDark(y, x)) d += `M${x + 3} ${y + 3}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n + 6} ${n + 6}" shape-rendering="crispEdges" role="img" aria-label="Code to scan with a phone camera"><path fill="#fff" d="M0 0h${n + 6}v${n + 6}H0z"/><path d="${d}"/></svg>`;
}
