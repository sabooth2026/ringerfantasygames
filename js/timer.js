/* The countdown bar at the very top of both pages. Gold, then red for the last day. */
export const left = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return [["day", Math.floor(s / 86400)], ["hr", Math.floor(s / 3600) % 24], ["min", Math.floor(s / 60) % 60], ["sec", s % 60]]; };
/* el: the bar. at: lock time. when: the lock time in words. todo: optional { text, href }. Pass at = 0 to hide it */
export function drawTimer(el, at, when, todo, now = Date.now()) {
  const ms = at - now; el.hidden = !at || ms <= 0; if (el.hidden) return;
  const key = [when, todo && todo.text, todo && todo.href].join("|");
  if (el.dataset.key !== key) { el.dataset.key = key;
    el.innerHTML = `<div class="wrap"><b class="tl">Picks lock in</b><span class="tick" role="timer" aria-label="Picks lock ${when}"></span><span class="tw">${when}</span>${todo ? `<a href="${todo.href}">${todo.text}</a>` : ""}</div>`; }
  el.classList.toggle("soon", ms < 864e5);
  el.querySelector(".tick").innerHTML = left(ms).filter(([u, n]) => u !== "day" || n).map(([u, n]) => `<span><b>${u === "day" ? n : String(n).padStart(2, "0")}</b> ${u}${u === "day" && n !== 1 ? "s" : ""}</span>`).join("");
}
