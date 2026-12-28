"""The Big Board on a TV: whole league and one Showdown, before the lock, after it, and with 50 teams. Pictures go in the folder given."""
import http.server, re, sys, threading
from playwright.sync_api import sync_playwright
out = sys.argv[1] if len(sys.argv) > 1 else "/tmp"; FONT = sys.argv[2] if len(sys.argv) > 2 else ""
FAKE = open("tests/live.py").read().split('FAKE = r"""')[1].split('"""')[0]
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Q); threading.Thread(target=srv.serve_forever, daemon=True).start(); L = f"http://127.0.0.1:{srv.server_port}/lancaster-2027/"
errs = []; css = open(FONT).read() if FONT else ""
NAMES = ["Go 4 Gold", "Kiss my quiver", "BOOOOTH", "Changing the Game!"]
def fits(pg):
    r = pg.evaluate("""()=>{const W=innerWidth,H=innerHeight,bad=[];document.querySelectorAll('.bb header>*,.bb .bull,.bb li,.bb .iv,.bb .iv>*,.bb .ft').forEach(e=>{const r=e.getBoundingClientRect();if(r.right>W+1||r.bottom>H+1||r.left<-1||r.top<-1)bad.push(e.className||e.tagName)});return bad}""")
    assert not r, r
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={"width": 1920, "height": 1080}); pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    c.route("**/fonts.g*/**", lambda r: r.fulfill(body=css, content_type="text/css")); c.route("**/www.gstatic.com/**", lambda r: r.fulfill(body=FAKE, content_type="text/javascript", headers={"Access-Control-Allow-Origin": "*"}))
    pg.goto(L); pg.wait_for_selector(".slot")
    ids = pg.evaluate("""async()=>{const l=(await (await fetch('../data/lancaster-2027.json')).json()).list;return [0,1,2,3].map(k=>['OP','WOP','MOP','OPEN','WO','BH','BB','WBB','LB','RC','WRC'].map(d=>l.filter(a=>a.d===d&&a.p!=null)[k].id))}""")
    pg.evaluate("""([ids,N])=>{const W=window.__fb,t=x=>({toMillis:()=>x}),G='games/lancaster-2027';W.d[G]={lock:'auto',lockAt:t(Date.now()+1.9e9),picks:11};['u1','u2','u3','u4'].forEach((u,i)=>{W.d[G+'/teams/'+u]={name:N[i],picks:ids[i],cap:ids[i][0],owner:'Player '+(i+1),at:t(1e12+i)};W.d[G+'/entries/'+u]={name:N[i],owner:'Player '+(i+1),full:true,proj:[625,586,502,421][i],at:t(1e12+i)}});W.d['showdowns/s1']={name:(window.__nm||'Texas Archery'),by:'u4',owner:'Player 4',code:'KCHC29'};['u4','u1','u2'].forEach(u=>W.d['showdowns/s1/members/'+u]={name:u});W.d['showdowns/s1/members/u9']={name:'New Friend'};W.d['showdownPlayers/u4']={sids:['s1']};window.__who={uid:'u4',email:'x@x.com',displayName:'Player 4'};W.s.forEach(f=>f())}""", [ids, NAMES])
    # anyone can open the league board, signed in or not
    pg.click("nav a[href='#standings']"); pg.click("text=Open the Big Board"); pg.wait_for_selector(".bb .qr svg"); s = pg.inner_text(".bb"); assert "You vs. Everyone" in s and "Go 4 Gold" in s and "Play free" in s and not pg.is_visible("#nav"); fits(pg); pg.screenshot(path=out + "/bb-all.png")
    a = pg.inner_text("#bbt"); pg.wait_for_timeout(2300); assert pg.inner_text("#bbt") != a, (a, pg.inner_text("#bbt"), errs)
    # a Showdown's board needs its members, and only shows them
    pg.evaluate("location.hash='board/s1'"); pg.wait_for_selector("text=Sign in to open this Big Board"); pg.click(".bb [data-a=signin]"); pg.click("#signin [data-a=google]"); pg.wait_for_selector(".bb .cd2"); pg.wait_for_selector(".bb .qr svg"); s = pg.inner_text(".bb")
    assert "Texas Archery Showdown" in s and "KCHC29" in s and "BOOOOTH" not in s and "1 still picking" in s, s; fits(pg); pg.wait_for_timeout(300); pg.screenshot(path=out + "/bb-show.png")
    pg.locator(".bb .qr").screenshot(path=out + "/bb-qr.png"); pg.mouse.move(300, 300); pg.click("[data-a=bbhide]"); assert "KCHC29" not in pg.inner_text(".bb") and not pg.locator(".bb .iv").count(); fits(pg); pg.click("[data-a=bbhide]")
    for w, h in ((1280, 720), (1366, 650), (1024, 768), (1080, 1920), (390, 844)):
        pg.set_viewport_size({"width": w, "height": h}); pg.wait_for_timeout(120); fits(pg) if w > h else None; assert pg.evaluate("document.documentElement.scrollWidth") <= w; pg.screenshot(path=f"{out}/bb-{w}.png")
    pg.set_viewport_size({"width": 1920, "height": 1080}); pg.mouse.move(400, 400); pg.click("[data-a=bbclose]"); pg.wait_for_selector("text=Showdown Talk"); assert pg.is_visible("#nav")
    # locked, then scores: the join code goes away and moves are marked
    pg.evaluate("()=>{window.__fb.d['games/lancaster-2027'].lock='locked';window.__fb.s.forEach(f=>f())}"); pg.evaluate("location.hash='board'"); pg.wait_for_selector(".bb"); assert "Picks are locked" in pg.inner_text(".bb") and not pg.locator(".bb .iv").count()
    sc = lambda n: pg.evaluate("([i,j])=>{window.__fb.d['games/lancaster-2027/data/r_OP']={q:{[i]:{s:650,x:50,t:5},[j]:{s:640,x:40,t:4}},names:{}};window.__fb.s.forEach(f=>f())}", n)
    sc([ids[0][0], ids[3][0]]); pg.wait_for_selector(".bb strong.on"); sc([ids[3][0], ids[0][0]]); pg.wait_for_selector(".bb .up"); fits(pg); pg.screenshot(path=out + "/bb-live.png")
    # fifty teams take turns, ten at a time
    pg.goto(L + "?demo=1#commish"); pg.wait_for_selector("[data-a=sim]"); pg.click("[data-a=sim][data-i='3']"); pg.evaluate("location.hash='board'"); pg.wait_for_selector(".bb li"); assert pg.locator(".bb li").count() == 10 and "1 to 10 of 49" in pg.inner_text(".bb .ft"), (pg.locator(".bb li").count(), pg.inner_text(".bb .ft"), pg.inner_text(".bb")[:300]); fits(pg); pg.wait_for_timeout(3300); pg.screenshot(path=out + "/bb-50.png")
    pg.wait_for_function("document.querySelector('.bb .ft').innerText.includes('11 to 20 of 49')", timeout=15000)
    b.close()
assert not errs, errs; print("big board checks passed")
