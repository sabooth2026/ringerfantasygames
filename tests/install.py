"""Home screen icon: opens the league that's on now (Lancaster, then Vegas) with no reinstall, points old pages to the new league, updates itself, and shows the right phone's steps."""
import http.server, json, os, sys, threading
from playwright.sync_api import sync_playwright
out = sys.argv[1] if len(sys.argv) > 1 else "/tmp"; css = open(sys.argv[2]).read() if len(sys.argv) > 2 else ""; FAKE = open("tests/live.py").read().split('FAKE = r"""')[1].split('"""')[0]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Q); threading.Thread(target=srv.serve_forever, daemon=True).start(); U = f"http://127.0.0.1:{srv.server_port}/"
M = json.load(open("manifest.webmanifest")); assert M["start_url"] == "/?app=1" and M["id"] == "/" and M["scope"] == "/" and all(os.path.exists(i["src"].split("?")[0][1:]) for i in M["icons"])
IPH = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/26.0 Mobile/15E148 Safari/604.1"; AND = "Mozilla/5.0 (Linux; Android 15; Pixel 9) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/143.0.0.0 Mobile Safari/537.36"
VEGAS = open("js/events.js").read().replace('status: "soon", name: "The Vegas Shoot 2027"', 'status: "ready", lockAt: "2027-03-11T12:00:00-06:00", name: "The Vegas Shoot 2027"'); assert VEGAS != open("js/events.js").read()
errs = []
with sync_playwright() as p:
    b = p.chromium.launch()
    def page(ua=None, w=390, h=844, vegas=False):
        c = b.new_context(viewport={"width": w, "height": h}, **({"user_agent": ua, "has_touch": True, "is_mobile": True} if ua else {})); pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
        c.route("**/fonts.g*/**", lambda r: r.fulfill(body=css, content_type="text/css")); c.route("**/www.gstatic.com/**", lambda r: r.fulfill(body=FAKE, content_type="text/javascript", headers={"Access-Control-Allow-Origin": "*"}))
        if vegas: c.route("**/js/events.js*", lambda r: r.fulfill(body=VEGAS, content_type="text/javascript"))
        return pg
    pg = page(); pg.goto(U + "?app=1", wait_until="commit"); pg.wait_for_url("**/lancaster-2027/"); pg.goto(U); pg.wait_for_selector(".event"); assert pg.url == U
    ID = json.loads(b.new_page().evaluate("async s=>{const m=await import('data:text/javascript;base64,'+btoa(unescape(encodeURIComponent(s))));return JSON.stringify(Object.keys(m.EVENTS))}", VEGAS)); veg = [i for i in ID if "vegas" in i][0]
    pg = page(vegas=True); pg.goto(U + "?app=1&on=2027-02-20", wait_until="commit"); pg.wait_for_url(f"**/{veg}/")
    pg = page(vegas=True); pg.add_init_script("{const D=Date,t=D.parse('2027-02-20T18:00:00Z')-D.now();Date.now=()=>new D().getTime()+t}"); pg.goto(U + "lancaster-2027/"); pg.wait_for_selector(f"#main a[href='../{veg}/']"); assert "Picks are open for the 2027 Vegas Shoot" in pg.inner_text("#main")
    # a newer version is picked up on the way back in, but not in the middle of typing
    pg = page(); pg.goto(U + "lancaster-2027/"); pg.wait_for_selector(".slot"); n = []; pg.on("load", lambda _: n.append(1))
    old = open("lancaster-2027/index.html").read(); pg.route("**/lancaster-2027/", lambda r: r.fulfill(body=__import__("re").sub(r'(src="[^"]*app\.js\?v=)\d+', r"\g<1>9999", old), content_type="text/html") if r.request.resource_type == "fetch" else r.continue_())
    back = "()=>{const set=v=>{Object.defineProperty(document,'hidden',{value:v,configurable:true});document.dispatchEvent(new Event('visibilitychange'))},k=Date.now;set(true);Date.now=()=>k()+120000;set(false);Date.now=k}"
    pg.click("#tname"); pg.evaluate(back); pg.wait_for_timeout(500); assert not n; pg.evaluate("document.activeElement.blur()"); pg.evaluate(back); pg.wait_for_timeout(1200); assert n, "didn't update"
    # the steps
    for k, ua in (("ios", IPH), ("droid", AND), ("pc", None)):
        pg = page(ua, 390 if ua else 1100, 844); pg.goto(U + "install/"); pg.wait_for_timeout(500); assert pg.locator("#ios li>svg").count() == 5 and pg.locator("#droid li>svg").count() == 4; assert pg.is_visible("#ios" if k != "droid" else "#droid") and pg.is_visible(".scan svg") == (k == "pc"); assert pg.evaluate("document.documentElement.scrollWidth") <= (390 if ua else 1100); pg.screenshot(path=f"{out}/in-{k}.png", full_page=True)
    pg = page(IPH + " [FBAN/FBIOS]"); pg.goto(U + "install/"); pg.wait_for_selector("text=Open this in Safari first")
    pg = page(IPH.replace("Version/26.0", "CriOS/143.0")); pg.goto(U + "install/"); pg.wait_for_selector("text=These steps are for Safari")
    pg = page(AND); pg.goto(U + "install/"); pg.wait_for_selector("#droid"); assert not pg.is_visible("#now"); pg.evaluate("()=>{const e=new Event('beforeinstallprompt');e.prompt=()=>{window.__p=1};e.userChoice=Promise.resolve({outcome:'accepted'});dispatchEvent(e)}"); pg.click("#go"); pg.wait_for_selector("text=Look for Fantasy Archery"); assert pg.evaluate("window.__p")
    # the button: front page for everyone, My Team above Showdowns once signed in, never inside the installed app
    for k, ua in (("ph", IPH), ("pc", None)):
        pg = page(ua, 390 if ua else 1280, 844); pg.goto(U); pg.wait_for_selector(".getit"); pg.wait_for_timeout(300); a, c = pg.locator(".event .btn").first.bounding_box(), pg.locator(".getit").bounding_box(); assert a["y"] + a["height"] <= c["y"] and c["y"] + c["height"] <= 844, (a, c); pg.screenshot(path=f"{out}/in-front-{k}.png")
        pg.goto(U + "lancaster-2027/"); pg.wait_for_selector(".slot"); assert not pg.locator(".getapp").count(); pg.evaluate("window.__who={uid:'a',email:'a@x.com',displayName:'Pat'}"); pg.click("#acct [data-a=signin]"); pg.click("#signin [data-a=google]"); pg.wait_for_selector(".getapp"); pg.wait_for_timeout(300); assert pg.locator(".getapp").bounding_box()["y"] < pg.locator(".promo,.strip").first.bounding_box()["y"]; assert pg.evaluate("document.documentElement.scrollWidth<=innerWidth"); pg.evaluate("scrollTo(0,0)"); pg.screenshot(path=f"{out}/in-team-{k}.png")
        pg.click(".getapp .btn"); pg.wait_for_url("**/install/"); pg.go_back(); pg.wait_for_selector(".slot")
    pg.evaluate("window.__who={uid:'a',email:'a@x.com',displayName:'Pat'}"); pg.click("#acct [data-a=signin]"); pg.click("#signin [data-a=google]"); pg.click("[data-a=noapp]"); assert not pg.locator(".getapp").count()
    pg = page(IPH); pg.add_init_script("Object.defineProperty(navigator,'standalone',{value:true})"); pg.goto(U); pg.wait_for_selector(".event"); assert not pg.locator(".getit").count(); pg.goto(U + "lancaster-2027/"); pg.wait_for_selector(".slot"); pg.evaluate("window.__who={uid:'a',email:'a@x.com',displayName:'Pat'}"); pg.click("#acct [data-a=signin]"); pg.click("#signin [data-a=google]"); pg.wait_for_selector(".promo"); assert not pg.locator(".getapp").count()
    b.close()
assert not errs, errs; print("install checks passed")
