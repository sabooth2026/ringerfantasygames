"""Checks sign-in, saving, privacy timing and score entry against a stand-in for Firebase (not the real rules)."""
import threading, http.server
from playwright.sync_api import sync_playwright
FAKE = r"""
const W=window.__fb??={d:{},s:[],denied:[],auth:null,u:null};const now=()=>{const t=Date.now();return{toMillis:()=>t}};
const open=()=>{const g=W.d['games/lancaster-2027'];return g&&(g.lock=='open'||(g.lock=='auto'&&Date.now()<g.lockAt.toMillis()))};
const snap=p=>({id:p.split('/').pop(),exists:()=>p in W.d,data:()=>W.d[p]});
const kids=p=>Object.keys(W.d).filter(k=>k.startsWith(p+'/')&&!k.slice(p.length+1).includes('/'));
const fire=()=>W.s.forEach(x=>x());const put=(p,v,m)=>{const o={...v};for(const k in o)if(o[k]==='TS')o[k]=now();W.d[p]=m?{...W.d[p],...o}:o};
const allowed=(p,w)=>{if(/\/(teams|entries)\//.test(p)&&w&&!open()){W.denied.push(p);throw{code:'permission-denied'}}};
export const initializeApp=()=>({}),getFirestore=()=>({}),getAuth=()=>W;
export const doc=(b,...p)=>({p:p.join('/')}),collection=(b,...p)=>({p:p.join('/'),c:1}),query=c=>c,orderBy=()=>0,limit=()=>0,serverTimestamp=()=>'TS';
export const Timestamp={fromMillis:m=>({toMillis:()=>m})};
export function onSnapshot(r,f,e){const go=()=>{if(r.c&&r.p.endsWith('/teams')&&open()){W.denied.push('list teams');return e&&e({code:'permission-denied'})}f(r.c?{docs:kids(r.p).map(snap)}:snap(r.p))};W.s.push(go);setTimeout(go);return()=>{W.s=W.s.filter(x=>x!=go)}}
export const setDoc=async(r,v,o)=>{put(r.p,v,o&&o.merge);fire()},getDoc=async r=>snap(r.p),getDocs=async r=>({docs:kids(r.p).map(snap)}),deleteDoc=async r=>{delete W.d[r.p];fire()},addDoc=async(r,v)=>{put(r.p+'/x'+Math.random(),v);fire()};
export const writeBatch=()=>{const q=[];return{set:(r,v)=>q.push([r.p,v]),delete:r=>q.push([r.p]),commit:async()=>{q.forEach(([p,v])=>v&&allowed(p,1));q.forEach(([p,v])=>v?put(p,v):delete W.d[p]);fire()}}};
export const runTransaction=async(d,f)=>{await f({get:async r=>snap(r.p),set:(r,v)=>put(r.p,v)});fire()};
export class GoogleAuthProvider{setCustomParameters(){}}
export const onAuthStateChanged=(a,f)=>{W.auth=f;setTimeout(()=>f(null))},signInWithPopup=async()=>W.auth(window.__who),signOut=async()=>W.auth(null);
export const signInWithEmailAndPassword=async()=>{},createUserWithEmailAndPassword=async()=>{},updateProfile=async()=>{},sendPasswordResetEmail=async()=>{};
"""
class Q(http.server.SimpleHTTPRequestHandler):
    def log_message(s, *a): pass
srv = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Q); threading.Thread(target=srv.serve_forever, daemon=True).start()
errs = []
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(); pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/fonts.g*/**", lambda r: r.abort()); pg.route("**/www.gstatic.com/**", lambda r: r.fulfill(body=FAKE, content_type="text/javascript", headers={"Access-Control-Allow-Origin": "*"}))
    pg.goto(f"http://127.0.0.1:{srv.server_port}/lancaster-2027/"); pg.wait_for_selector(".slot")
    assert "isn't open for entries yet" in pg.inner_text("#main")
    cfg = pg.evaluate("window.RINGER_CONFIG.commissionerEmails[0]")
    # draft before signing in
    pg.fill("#tname", "Draft Team"); pg.click(".slot:nth-child(1) [data-a=pick]"); pg.click("#arows [data-a=add]")
    pg.evaluate("e=>window.__who={uid:'boss',email:e,emailVerified:true,displayName:'Boss'}", cfg); pg.click("[data-a=google]"); pg.wait_for_selector("nav a[href='#commish']")
    pg.click("nav a[href='#commish']"); assert pg.input_value("#game input") == "2027-01-21T11:00"; pg.click("#game button")
    pg.wait_for_function("window.__fb.d['games/lancaster-2027/teams/boss']")
    at = pg.evaluate("window.__fb.d['games/lancaster-2027'].lockAt.toMillis()"); assert at == 1800550800000, at
    assert pg.evaluate("window.__fb.d['games/lancaster-2027'].picks") == 11
    # an older league size pauses entries until the commissioner saves again
    pg.evaluate("()=>{window.__fb.d['games/lancaster-2027'].picks=7;window.__fb.s.forEach(f=>f())}"); pg.wait_for_selector('text=Press Save below'); pg.click("nav a[href='#team']"); pg.wait_for_selector('text=Entries are paused', timeout=4000)
    pg.click("nav a[href='#commish']"); pg.click('#game button'); pg.wait_for_function("window.__fb.d['games/lancaster-2027'].picks===11"); pg.wait_for_timeout(200); assert 'Press Save below' not in pg.inner_text('#main')
    assert pg.evaluate("window.__fb.d['games/lancaster-2027/teams/boss'].name") == "Draft Team"
    # partial page paste must not wipe the list
    pg.fill("#roster textarea", "Open Pro\nAshley, Jordan\nFriday, 12:00 PM"); pg.click("#roster button"); assert "nothing was changed" in pg.inner_text(".note")
    # one-paste import: last year's page is refused, this year's saves, a started bracket is left alone
    row=lambda i,n,sc: f"{i}\t{i}A\t{n}\t\tUS-PA\tUSA - Pennsylvania\t{sc}/ {i} \t{sc}\t30\t10\t"
    page=lambda y,sc=650: f"{y} Lancaster Archery Classic\nOpen Pro [OFFICIAL After 60 Arrows]\n"+row(1,"SCHLOESSER Mike",sc)+"\n"+row(2,"NOBODY Here",640)
    pg.fill("#all textarea", page(2026)); pg.click("#all button"); assert "2026 results page" in pg.inner_text(".note") and not pg.locator("[data-a=allsave]").count()
    pg.fill("#all textarea", page(2027)); pg.click("#all button"); pg.click("[data-a=allsave]"); pg.wait_for_function("window.__fb.d['games/lancaster-2027/data/r_OP']")
    r=pg.evaluate("window.__fb.d['games/lancaster-2027/data/r_OP']"); assert r["q"]["OP-mike-schloesser"]["s"]==650 and list(r["names"].values())==["Here Nobody"], r
    pg.evaluate("()=>{window.__fb.d['games/lancaster-2027/data/r_OP'].seeds=['OP-mike-schloesser'];window.__fb.s.forEach(f=>f())}"); pg.fill("#all textarea", page(2027,600)); pg.click("#all button"); assert "Bracket already started" in pg.inner_text("#main")
    pg.evaluate("()=>{delete window.__fb.d['games/lancaster-2027/data/r_OP'];window.__fb.s.forEach(f=>f())}")
    # a second player: no commissioner tab, no peeking
    pg.click("[data-a=signout]"); pg.evaluate("window.__who={uid:'p2',email:'p2@x.com',emailVerified:true,displayName:'P2'}"); pg.click("nav a[href='#team']"); pg.click("[data-a=google]"); pg.wait_for_timeout(300)
    assert not pg.locator("nav a[href='#commish']").count(); assert pg.input_value("#tname") == "", "previous user's draft leaked"
    pg.fill("#tname", "Second"); pg.wait_for_function("window.__fb.d['games/lancaster-2027/teams/p2']")
    assert not pg.evaluate("window.__fb.denied.length"), "asked for hidden picks before the lock"
    # a complete team shares its projected total and nothing about its picks
    full=pg.evaluate("""async()=>{const l=(await (await fetch('../data/lancaster-2027.json')).json()).list;return ['OP','WOP','MOP','OPEN','WO','BH','BB','WBB','LB','RC','WRC'].map(d=>l.find(a=>a.d===d&&a.p!=null).id)}""")
    at=pg.evaluate("""p=>{const W=window.__fb,T=W.d['games/lancaster-2027/teams/p2'],E=W.d['games/lancaster-2027/entries/p2'];T.picks=p;T.cap=p[0];E.full=true;W.s.forEach(f=>f());return T.at.toMillis()}""", full)
    pg.wait_for_function("window.__fb.d['games/lancaster-2027/entries/p2'].proj>0"); E=pg.evaluate("window.__fb.d['games/lancaster-2027/entries/p2']"); assert sorted(E)==['at','full','name','owner','proj'], E
    assert pg.evaluate("window.__fb.d['games/lancaster-2027/teams/p2'].at.toMillis()")==at, "tiebreaker moved"
    pg.click("nav a[href='#standings']"); pg.wait_for_selector(".board .still"); s=pg.inner_text("#main"); assert "Projected standings" in s and "Second" in s and str(E["proj"]) in s and "Also in" in s, s
    assert not pg.evaluate("window.__fb.denied.length")
    # the countdown shows while picks are open, and the page locks itself when it reaches zero
    assert pg.is_visible("#timer") and "Picks lock in" in pg.inner_text("#timer") and "Your picks are in" in pg.inner_text("#timer"), pg.inner_text("#timer")
    pg.evaluate("()=>{const g=window.__fb.d['games/lancaster-2027'],t=Date.now()+2500;g.lockAt={toMillis:()=>t};window.__fb.s.forEach(f=>f())}"); assert "soon" in pg.get_attribute("#timer","class")
    pg.wait_for_timeout(4200); assert not pg.is_visible("#timer") and pg.inner_text("#lock")=="Lineups locked" and "Tap a team" in pg.inner_text("#main")
    # lock: everyone's picks appear, edits stop
    pg.evaluate("()=>{const g=window.__fb.d['games/lancaster-2027'];g.lock='locked';window.__fb.s.forEach(f=>f())}"); pg.keyboard.press("Tab"); pg.click("nav a[href='#standings']"); pg.wait_for_selector(".board li")
    assert pg.locator(".board > li").count() == 2; pg.click("nav a[href='#team']"); assert not pg.locator("[data-a=pick]").count() and not pg.locator("#tname").count()
    b.close()
assert not errs, errs; print("live-path checks passed")
