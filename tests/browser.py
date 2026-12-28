"""Drives practice mode in a real browser. Run: python3 tests/browser.py [folder for pictures]"""
import sys, threading, functools, http.server, json
from playwright.sync_api import sync_playwright
out = sys.argv[1] if len(sys.argv) > 1 else "/tmp"
H = functools.partial(http.server.SimpleHTTPRequestHandler, directory="."); H.log_message = lambda *a: None
class Q(http.server.SimpleHTTPRequestHandler):
    def __init__(s, *a, **k): super().__init__(*a, directory=".", **k)
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Q); threading.Thread(target=srv.serve_forever, daemon=True).start()
U = f"http://127.0.0.1:{srv.server_port}/"; errs = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width": 1280, "height": 900}); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/fonts.g*/**", lambda r: r.abort())
    pg.goto(U); pg.screenshot(path=out + "/home.png", full_page=True)
    assert "Make your picks" in pg.inner_text("#hero") and "Vegas" in pg.inner_text("#home")
    pg.goto(U + "?on=2027-01-29"); pg.screenshot(path=out + "/home-vegas.png", full_page=True); assert "Picks aren't open yet" in pg.inner_text(".event") and pg.locator("a[href='lancaster-2027/#standings']").count()
    L = U + "lancaster-2027/?demo=1"; pg.goto(L); pg.wait_for_selector(".slot")
    pg.fill("#tname", "Test <b>Team</b>")
    for i in range(11):
        pg.click(f'.slot:nth-child({i+1}) [data-a=pick]'); pg.wait_for_selector("#aq")
        if i == 7: pg.fill("#aq", "ava jones")
        pg.click('#arows [data-a=add]'); pg.wait_for_selector(".roster")
    assert "You haven't picked a captain" in pg.inner_text(".nocap"); pg.select_option("#capsel", index=1); pg.wait_for_selector(".capis"); assert not pg.locator(".nocap").count() and pg.locator(".slot.cap").count() == 1
    pg.click('.slot.cap [data-a=cap]'); pg.wait_for_selector(".nocap")
    pg.click('.slot:nth-child(8) [data-a=cap]'); pg.wait_for_function("document.querySelector('#savenote')?.textContent=='Saved'")
    assert pg.locator("text=Your lineup is complete").count(), "lineup complete"
    pg.screenshot(path=out + "/team.png", full_page=True)
    pg.click("nav a[href='#commish']"); pg.click("[data-a=sim][data-i='0']")
    pg.click("nav a[href='#standings']"); assert "50 teams" in pg.inner_text("#main"); assert "Ava Jones" not in pg.inner_text("#main")
    # enter one division by hand, as a commissioner would
    pg.click("nav a[href='#commish']"); pg.click("[data-a=cdiv][data-d=WBB]")
    names = pg.evaluate("[...document.querySelectorAll('#one select option')].map(o=>o.textContent)"); names = [n for n in names if names.count(n) == 1][:20]
    pg.fill("#scores textarea", "\n".join(f"{i+1}\t{n}\t{600-i}\t30\t10" for i, n in enumerate(names)) + "\n21\tNo Such Person\t500"); pg.click("#scores button")
    assert "Matched 20 scores" in pg.inner_text(".note") and "No Such Person" in pg.inner_text(".note"); pg.click("[data-a=scoresave]")
    pg.wait_for_selector("text=(20 scores in)"); pg.click("#start button"); pg.wait_for_selector("[data-a=elim]")
    for _ in range(12):
        m = pg.locator(".match:not(:has(.w)) button[data-a=elim]"); assert m.count(); m.first.click(); pg.wait_for_timeout(30)
    pg.click("[data-a=startup]"); pg.wait_for_selector("[data-a=up]")
    for i in range(3): pg.locator(f"[data-a=up][data-m='{i}']").nth(1).click(); pg.wait_for_timeout(30)
    pg.click("nav a[href='#results']"); pg.click("[data-a=div][data-d=WBB]"); assert pg.locator(".podium b").count() == 3
    pg.click("nav a[href='#commish']"); pg.click("[data-a=sim][data-i='3']"); pg.click("nav a[href='#standings']"); pg.locator(".board details").first.click()
    pg.screenshot(path=out + "/standings.png"); pg.click("nav a[href='#results']"); pg.click("[data-a=div][data-d=BB]"); pg.screenshot(path=out + "/results.png")
    pg.click("nav a[href='#rules']"); pg.screenshot(path=out + "/rules.png", full_page=True)
    pg.set_viewport_size({"width": 375, "height": 800})
    for r in ["team", "archers", "standings", "results", "rules", "commish"]:
        pg.goto(L + "#" + r); pg.wait_for_timeout(250); w = pg.evaluate("document.documentElement.scrollWidth"); assert w <= 375, (r, w)
        if r in ("team", "commish", "archers"): pg.screenshot(path=f"{out}/m-{r}.png")
    b.close()
assert not errs, errs; print("browser checks passed")
