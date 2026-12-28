/* The "Get the app" page: opens on the right phone's steps, and offers Android's own Install button when Chrome allows it */
const $ = s => document.querySelector(s), ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), droid = /Android/.test(ua);
const inside = /FBAN|FBAV|Instagram|Line\/|Snapchat|TikTok|musical_ly/i.test(ua), other = ios ? /CriOS|FxiOS|EdgiOS|GSA\/|DuckDuckGo/.test(ua) : /SamsungBrowser|Firefox|EdgA|OPR\//.test(ua), installed = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const show = p => { for (const id of ["ios", "droid"]) { $("#" + id).hidden = id !== p; $(`[data-p=${id}]`).setAttribute("aria-pressed", id === p); } };
document.querySelectorAll("[data-p]").forEach(b => b.addEventListener("click", () => show(b.dataset.p))); show(droid ? "droid" : "ios");
const note = t => { $("#msg").innerHTML = `<p class="note">${t}</p>`; };
if (installed) note("<b>You're all set.</b> You're already using it from your home screen.");
else if (inside) note(`<b>Open this in ${ios ? "Safari" : "Chrome"} first.</b> You're inside another app, which can't add it to your home screen. Tap <b>Copy this link</b> below, then paste it into ${ios ? "Safari" : "Chrome"}.`);
else if (other) note(`<b>These steps are for ${ios ? "Safari" : "Chrome"}.</b> Tap <b>Copy this link</b> at the bottom, then paste it into ${ios ? "Safari" : "Chrome"}.`);
if (!ios && !droid) { $("#scan").hidden = false; import("./bigboard.js?v=1").then(m => m.qrSvg(location.origin + "/install/")).then(s => { $(".scan").innerHTML = s; }).catch(() => { $("#scan").hidden = true; }); }
let ask = null; addEventListener("beforeinstallprompt", e => { e.preventDefault(); ask = e; if (droid) $("#now").hidden = false; });
$("#go").addEventListener("click", async () => { if (!ask) return; ask.prompt(); const r = await ask.userChoice; ask = null; $("#now").hidden = true; if (r.outcome === "accepted") note("<b>Done.</b> Look for Fantasy Archery on your home screen."); });
$("#copy").addEventListener("click", async () => { const u = location.origin + "/install/"; try { await navigator.clipboard.writeText(u); $("#copy").textContent = "Copied"; } catch { prompt("Copy this:", u); } });
