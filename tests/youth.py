"""Youth Showdowns: created from the main league, played on their own page, with a separate team, no projections, no public standings and no talk. python3 tests/youth.py [pictures folder] [fonts.css]"""
import http.server, json, sys, threading
from playwright.sync_api import sync_playwright
out = sys.argv[1] if len(sys.argv) > 1 else "/tmp"; css = open(sys.argv[2]).read() if len(sys.argv) > 2 else ""
FAKE = open("tests/live.py").read().split('FAKE = r"""')[1].split('"""')[0]
FAKE = FAKE.replace("const open=()=>{const g=W.d['games/lancaster-2027'];", "const open=p=>{const g=W.d[p.split('/').slice(0,2).join('/')];").replace("&&!open())", "&&!open(p))").replace("&&open())", "&&open(r.p))")
# the pretend database outlives a page change, the way the real one does
FAKE = FAKE.replace("window.__fb??={d:{}", "window.__fb??={d:JSON.parse(sessionStorage.fbd||'{}',(k,v)=>v&&v.__t?{toMillis:()=>v.__t}:v)").replace("const fire=()=>", "const keep=()=>{sessionStorage.fbd=JSON.stringify(W.d,(k,v)=>v&&v.toMillis?{__t:v.toMillis()}:v)};window.__keep=keep;const fire=()=>{keep();", 1).replace("W.s.forEach(x=>x());const put", "W.s.forEach(x=>x())};const put", 1).replace("setTimeout(()=>f(null))", "setTimeout(()=>{const w=JSON.parse(sessionStorage.who||'null');W.me=W.currentUser=w;f(w)})").replace("W.me=W.currentUser=window.__who;", "W.me=W.currentUser=window.__who;sessionStorage.who=JSON.stringify(window.__who);").replace("W.me=W.currentUser=null;", "W.me=W.currentUser=null;delete sessionStorage.who;")
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Q); threading.Thread(target=srv.serve_forever, daemon=True).start(); U = f"http://127.0.0.1:{srv.server_port}/"; M, Y = U + "lancaster-2027/", U + "lancaster-2027-youth/"
R = json.load(open("data/lancaster-2027-youth.json"))["list"]; D = ["YO", "YFO", "RY", "RYF", "BHY", "YBB"]; assert all(sum(a["d"] == d for a in R) > 20 for d in D) and not any("p" in a or "g" in a for a in R)
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(); c = b.new_context(viewport={"width": 390, "height": 844}, permissions=["clipboard-read", "clipboard-write"]); pg = c.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    c.route("**/fonts.g*/**", lambda r: r.fulfill(body=css, content_type="text/css")); c.route("**/www.gstatic.com/**", lambda r: r.fulfill(body=FAKE, content_type="text/javascript", headers={"Access-Control-Allow-Origin": "*"}))
    shot = lambda n: (pg.wait_for_timeout(250), pg.screenshot(path=f"{out}/y-{n}.png", full_page=True)); txt = lambda: pg.inner_text("#main")
    def who(u, email=None):
        if pg.locator("[data-a=signout]").count(): pg.click("[data-a=signout]")
        pg.evaluate("([u,e])=>window.__who={uid:u,email:e||u+'@x.com',emailVerified:true,displayName:u[0].toUpperCase()+u.slice(1)}", [u, email]); pg.click("#acct [data-a=signin]"); pg.click("#signin [data-a=google]"); pg.wait_for_selector("[data-a=signout]"); pg.wait_for_timeout(100)
    pg.goto(Y); pg.wait_for_selector("text=Pick the next generation"); assert not pg.locator(".slot").count() and not pg.locator("nav a[href='#standings']").count(); shot("out")
    pg.evaluate("location.hash='standings'"); pg.wait_for_timeout(100); assert "Everyone" not in pg.inner_text("#nav") and "standings" not in txt().lower().replace("public standings", "")
    pg.evaluate("location.hash='team'"); boss = pg.evaluate("window.RINGER_CONFIG.commissionerEmails[0]"); who("boss", boss); pg.click("nav a[href='#commish']"); assert pg.input_value("#game input") == "2027-01-21T11:00"; pg.click("#game button"); pg.wait_for_function("window.__fb.d['games/lancaster-2027-youth'].picks===6")
    pg.evaluate("()=>{window.__fb.d['games/lancaster-2027']={lock:'auto',lockAt:window.__fb.d['games/lancaster-2027-youth'].lockAt,picks:11};window.__keep()}")
    # Ann creates one from the main league, by the Youth button and by switching the choice
    pg.goto(M); pg.wait_for_selector(".slot"); who("ann"); pg.click("nav a[href='#showdowns']"); shot("tab"); pg.click(".kids [data-a=showform]"); pg.wait_for_selector("#showstart"); assert pg.is_checked("#showstart [value='1']"); pg.fill("#showstart [name=n]", "Range Kids"); assert "Range Kids Youth Showdown" in pg.inner_text("#showas"); shot("create")
    pg.click("#showstart button"); pg.wait_for_url("**/lancaster-2027-youth/**"); pg.wait_for_selector(".code"); assert "Range Kids Youth Showdown" in txt() and "Pick your youth team" in txt() and "Showdown Talk" not in txt(); shot("new"); code = pg.inner_text(".code")
    sid = pg.evaluate("Object.keys(window.__fb.d).find(k=>/^showdowns\\/[^/]+$/.test(k)).split('/')[1]"); assert sid.startswith("youth-")
    pg.click("[data-a=showsend]"); pg.wait_for_timeout(100); clip = pg.evaluate("navigator.clipboard.readText()"); assert "Range Kids Youth Showdown" in clip and clip.endswith("/invite/#join/" + code), clip
    # her youth team: six picks and a captain, saved apart from the main team
    pg.click("text=Pick your youth team"); pg.wait_for_selector(".cols .slot"); assert pg.locator(".cols .slot").count() == 6; pg.fill("#tname", "Ann's Kids")
    for i in range(6):
        pg.click(f".cols .slot:nth-child({i+1}) [data-a=pick]"); pg.wait_for_selector("#aq")
        if i == 0: pg.click("[data-a=sort][data-v=p]"); assert "656 in 2026" in pg.locator("#arows li").first.inner_text(); shot("archers")
        pg.click("#arows [data-a=add]"); pg.wait_for_selector(".roster")
    pg.select_option("#capsel", index=1); pg.wait_for_function("(window.__fb.d['games/lancaster-2027-youth/entries/ann']||{}).full===true"); pg.wait_for_timeout(200); shot("team"); s = txt(); assert "project" not in s.lower() and "~" not in s, s
    assert not pg.evaluate("'games/lancaster-2027/teams/ann' in window.__fb.d") and "proj" not in pg.evaluate("window.__fb.d['games/lancaster-2027-youth/entries/ann']")
    pg.click(".strip [data-a=show]"); pg.wait_for_selector("text=Lineup complete"); assert "Your team is in" in txt(); shot("in")
    # Vegas scores fill in for archers with no Lancaster score
    pg.click("nav a[href='#archers']"); pg.fill("#aq", "Zych"); assert "593 of 600 with 30 X's at Vegas 2026" in txt(); pg.fill("#aq", "Radke"); assert "889 of 900" in txt()
    # the main league lists it, tells it apart, and one tap opens it
    pg.goto(M); pg.wait_for_selector(".shows a.open"); assert "Youth" in pg.inner_text(".strip") and "Range Kids" in pg.inner_text(".strip"); shot("main"); pg.click(".shows a.open"); pg.wait_for_url("**/lancaster-2027-youth/**"); pg.wait_for_selector("text=Range Kids Youth Showdown"); assert pg.url.endswith("#showdowns")
    # Bob opens the invite signed out and lands on the youth page
    pg.click("[data-a=signout]"); pg.wait_for_timeout(100); pg.goto(clip[clip.index("http"):], wait_until="commit"); pg.wait_for_url("**/lancaster-2027-youth/#join/" + code); pg.wait_for_selector("text=You're invited to the Range Kids Youth Showdown"); shot("invited")
    pg.evaluate("window.__who={uid:'bob',email:'bob@x.com',emailVerified:true,displayName:'Bob'}"); pg.click("#main [data-a=google]"); pg.click("[data-a=showjoin]"); pg.wait_for_selector("text=Pick your youth team"); assert "Ann's Kids" in txt()
    # a regular code on the youth page goes to the main league
    pg.goto(M + "#showdowns"); pg.wait_for_selector("[data-a=signout]"); pg.wait_for_timeout(200); pg.click(".two [data-v=start]"); assert pg.is_checked("#showstart [value='']"); pg.fill("#showstart [name=n]", "Adults"); pg.click("#showstart button"); pg.wait_for_selector(".code"); c2 = pg.inner_text(".code"); assert "Adults Showdown" in txt() and "Showdown Talk" in txt(); pg.click("[data-a=shows]"); assert pg.locator(".shows .slot").count() == 2
    pg.click("[data-a=signout]"); pg.goto(Y + "#join/" + c2); pg.wait_for_url("**/lancaster-2027/#join/" + c2); pg.wait_for_selector("text=You're invited to the Adults Showdown")
    # after the lock: no places until scores are in, then top 16 score
    pg.goto(Y); pg.wait_for_selector("[data-a=signin]"); who("ann"); picks = pg.evaluate("window.__fb.d['games/lancaster-2027-youth/teams/ann']"); pg.evaluate("""()=>{const W=window.__fb,G='games/lancaster-2027-youth';W.d[G].lock='locked';W.s.forEach(f=>f())}"""); pg.click("nav a[href='#showdowns']"); pg.wait_for_selector("text=Waiting for the first scores"); pg.click("[data-a=show]"); assert "Waiting for scores" in txt() and "1st" not in txt()
    pg.evaluate("""k=>{const W=window.__fb,G='games/lancaster-2027-youth',q={};q[k]={s:650,x:50,t:5};for(let i=0;i<20;i++)q['x-YO-'+i]={s:640-i,x:9,t:9};W.d[G+'/data/r_YO']={q,names:{}};W.s.forEach(f=>f())}""", picks["picks"][0]); pg.wait_for_selector(".board details"); pg.click(".board summary"); s = txt(); assert (24 if picks["cap"] == picks["picks"][0] else 16) == float(pg.inner_text(".board .pts")), s; shot("scores")
    pg.click("nav a[href='#rules']"); pg.wait_for_selector("text=How it works"); s = txt(); assert "16th = 1" in s and "Projections" not in s and "Past scores" in s; shot("rules")
    # one paste does both leagues
    pg.evaluate("()=>{delete window.__fb.d['games/lancaster-2027-youth/data/r_YO'];window.__keep()}"); pg.goto(M); pg.wait_for_selector("[data-a=signout]"); who("boss", boss); pg.wait_for_selector("nav a[href='#commish']"); pg.click("nav a[href='#commish']")
    row = lambda i, n, sc: f"{i}\t{i}A\t{n}\t\tUS-PA\tUSA - Pennsylvania\t{sc}/ {i} \t{sc}\t30\t10\t"
    pg.fill("#all textarea", "2027 Lancaster Archery Classic\nOpen Pro [OFFICIAL After 60 Arrows]\n" + row(1, "SCHLOESSER Mike", 650) + "\nYouth Open [OFFICIAL After 60 Arrows]\n" + row(1, "FONG Christopher", 655)); pg.click("#all button"); pg.click("[data-a=allsave]"); pg.wait_for_function("window.__fb.d['games/lancaster-2027/data/r_OP']")
    pg.click("text=Check the youth scores"); pg.wait_for_url("**/lancaster-2027-youth/#commish"); pg.wait_for_selector("[data-a=allsave]"); pg.click("[data-a=allsave]"); pg.wait_for_function("window.__fb.d['games/lancaster-2027-youth/data/r_YO']"); assert pg.evaluate("window.__fb.d['games/lancaster-2027-youth/data/r_YO'].q['YO-christopher-fong'].s") == 655
    assert not pg.evaluate("window.__fb.denied.length"), pg.evaluate("window.__fb.denied")
    for h in ("team", "showdowns", "archers", "results", "rules", "commish"): pg.evaluate("h=>location.hash=h", h); pg.wait_for_timeout(120); assert pg.evaluate("document.documentElement.scrollWidth") <= 390, h
    # practice mode, and the front page never mentions the youth page as a tournament
    pg.goto(Y + "?demo=1"); pg.wait_for_selector("text=Pick the next generation"); pg.click("[data-v=start]"); pg.fill("#showstart [name=n]", "Test"); pg.click("#showstart button"); pg.wait_for_selector(".code"); pg.goto(U); pg.wait_for_selector(".event"); assert "Youth" not in pg.inner_text("body")
    b.close()
assert not errs, errs; print("youth checks passed")
