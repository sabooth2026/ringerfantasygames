"""Checks sign-in, saving, privacy timing and score entry against a stand-in for Firebase (not the real rules)."""
import threading, http.server
from playwright.sync_api import sync_playwright
FAKE = r"""
const W=window.__fb??={d:{},s:[],denied:[],auth:null,u:null};const now=()=>{const t=Date.now();return{toMillis:()=>t}};
const open=()=>{const g=W.d['games/lancaster-2027'];return g&&(g.lock=='open'||(g.lock=='auto'&&Date.now()<g.lockAt.toMillis()))};
const snap=p=>({metadata:{fromCache:false,hasPendingWrites:!!W.pend},id:p.split('/').pop(),exists:()=>p in W.d,data:()=>W.d[p]});
const kids=p=>Object.keys(W.d).filter(k=>k.startsWith(p+'/')&&!k.slice(p.length+1).includes('/'));
const fire=()=>W.s.forEach(x=>x());const put=(p,v,m)=>{const o={...v};for(const k in o){if(o[k]==='TS')o[k]=now();const c=(W.d[p]||{})[k]||[];if(o[k]&&o[k].U)o[k]=[...new Set([...c,o[k].U])];else if(o[k]&&o[k].R)o[k]=c.filter(x=>x!==o[k].R)}W.d[p]=m?{...W.d[p],...o}:o};
const allowed=(p,w)=>{if(/\/(teams|entries)\//.test(p)&&w&&!open()){W.denied.push(p);throw{code:'permission-denied'}}};
export const initializeApp=()=>({}),getFirestore=()=>({}),getAuth=()=>W;
export const doc=(b,...p)=>({p:p.join('/')}),collection=(b,...p)=>({p:p.join('/'),c:1}),query=c=>c,orderBy=()=>0,limit=()=>0,serverTimestamp=()=>'TS';
export const Timestamp={fromMillis:m=>({toMillis:()=>m})};
export function onSnapshot(r,f,e,e2){if(typeof f!=="function"){f=e;e=e2}const go=()=>{const sd=r.p.match(/^showdowns\/([^/]+)/);if(sd&&!W.d['showdowns/'+sd[1]+'/members/'+(W.me&&W.me.uid)]){return e&&e({code:'permission-denied'})}if(r.c&&r.p.endsWith('/teams')&&open()){W.denied.push('list teams');return e&&e({code:'permission-denied'})}f(r.c?{docs:kids(r.p).map(snap)}:snap(r.p))};W.s.push(go);setTimeout(go);return()=>{W.s=W.s.filter(x=>x!=go)}}
export const arrayUnion=x=>({U:x}),arrayRemove=x=>({R:x});
export const setDoc=async(r,v,o)=>{put(r.p,v,o&&o.merge);fire()},getDoc=async r=>snap(r.p),getDocs=async r=>({docs:kids(r.p).map(snap)}),deleteDoc=async r=>{delete W.d[r.p];fire()},addDoc=async(r,v)=>{put(r.p+'/x'+Math.random(),v);fire()};
export const writeBatch=()=>{const q=[];return{set:(r,v,o)=>q.push([r.p,v,o&&o.merge]),update:(r,v)=>q.push([r.p,v,1]),delete:r=>q.push([r.p]),commit:async()=>{const early=q.filter(([p])=>p.startsWith('showdownPlayers/'));if(early.length){const keep=early.map(([p])=>[p,W.d[p]]);early.forEach(([p,v,m])=>put(p,v,m));W.pend=1;fire();W.pend=0;keep.forEach(([p,v])=>v?W.d[p]=v:delete W.d[p]);await new Promise(r=>setTimeout(r,40))}q.forEach(([p,v])=>v&&allowed(p,1));q.forEach(([p,v,m])=>v?put(p,v,m):delete W.d[p]);fire()}}};
export const runTransaction=async(d,f)=>{await f({get:async r=>snap(r.p),set:(r,v)=>put(r.p,v)});fire()};
export const disableNetwork=async()=>{W.off=(W.off||0)+1},enableNetwork=async()=>{W.on=(W.on||0)+1};
export class GoogleAuthProvider{setCustomParameters(){}}
export const onAuthStateChanged=(a,f)=>{W.auth=f;setTimeout(()=>f(null))},signInWithPopup=async()=>{W.me=W.currentUser=window.__who;return W.auth(window.__who)},signOut=async()=>{W.me=W.currentUser=null;return W.auth(null)};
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
    pg.evaluate("e=>window.__who={uid:'boss',email:e,emailVerified:true,displayName:'Boss'}", cfg)
    # every Sign in button opens the same box: top right on any tab, beside Build your team, and in the countdown bar
    pg.click("nav a[href='#archers']"); pg.click("#acct [data-a=signin]"); assert pg.is_visible("#signin"); pg.keyboard.press("Escape"); assert not pg.is_visible("#signin")
    pg.click("nav a[href='#team']"); pg.click(".hrow [data-a=signin]"); pg.click("#signin summary"); pg.click("#signin [data-a=reset]"); assert pg.evaluate("document.querySelector('#toast').closest('dialog')!==null && document.querySelector('#toast').textContent==='Type your email first.'"); pg.click("[data-a=shut]"); assert not pg.is_visible("#signin")
    pg.click("#acct [data-a=signin]"); pg.click("#signin [data-a=google]"); pg.wait_for_function("!document.querySelector('#signin').open"); pg.wait_for_selector("nav a[href='#commish']")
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
    pg.click("[data-a=signout]"); pg.evaluate("window.__who={uid:'p2',email:'p2@x.com',emailVerified:true,displayName:'P2'}"); pg.click("nav a[href='#team']"); pg.click(".hrow [data-a=signin]"); pg.click("#signin [data-a=google]"); pg.wait_for_timeout(300)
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

# Showdowns
with sync_playwright() as p:
    ON = "true"; b = p.chromium.launch(); c = b.new_context(permissions=["clipboard-read", "clipboard-write"]); pg = c.new_page(); errs = []; pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.route("**/fonts.g*/**", lambda r: r.abort()); pg.route("**/www.gstatic.com/**", lambda r: r.fulfill(body=FAKE, content_type="text/javascript", headers={"Access-Control-Allow-Origin": "*"}))
    pg.route("**/js/events.js*", lambda r: r.fulfill(body=open("js/events.js").read().replace("showdowns: true", f"showdowns: {ON}"), content_type="text/javascript"))
    L = f"http://127.0.0.1:{srv.server_port}/lancaster-2027/"; pg.goto(L); pg.wait_for_selector(".slot")
    ids = pg.evaluate("""async()=>{const l=(await (await fetch('../data/lancaster-2027.json')).json()).list;return [0,1,2].map(k=>['OP','WOP','MOP','OPEN','WO','BH','BB','WBB','LB','RC','WRC'].map(d=>l.filter(a=>a.d===d&&a.p!=null)[k].id))}""")
    pg.evaluate("""ids=>{const W=window.__fb,t=x=>({toMillis:()=>x}),G='games/lancaster-2027';W.d[G]={lock:'auto',lockAt:t(Date.now()+9e8),picks:11};['ann','bob','cat'].forEach((u,i)=>{W.d[G+'/teams/'+u]={name:'Team '+u,picks:ids[i],cap:ids[i][0],owner:u,at:t(1e12+i)};W.d[G+'/entries/'+u]={name:'Team '+u,owner:u,full:true,proj:[300,200,100][i],at:t(1e12+i)}});W.s.forEach(f=>f())}""", ids)
    def who(u, page="showdowns"):
        if pg.locator("[data-a=signout]").count(): pg.click("[data-a=signout]")
        pg.evaluate("u=>window.__who={uid:u,email:u+'@x.com',emailVerified:true,displayName:u[0].toUpperCase()+u.slice(1)}", u)
        pg.click("#acct [data-a=signin]"); pg.click("#signin [data-a=google]"); pg.wait_for_selector("[data-a=signout]")
        if page: pg.click(f"nav a[href='#{page}']"); pg.wait_for_timeout(120)
    who("ann", "team"); assert "Challenge your friends" in pg.inner_text(".promo"); pg.click(".promo .btn"); pg.wait_for_selector("#showstart"); pg.wait_for_timeout(100); assert pg.evaluate("document.activeElement.name") == "n"; pg.click("nav a[href='#showdowns']"); pg.click("[data-a=shows]")
    assert "not in one yet" in pg.inner_text("#main")
    pg.click("[data-v=start]"); pg.fill("#showstart input[name=n]", "Booth Family showdown"); assert "Booth Family Showdown" in pg.inner_text("#showas"); pg.click("#showstart button"); pg.wait_for_selector(".code")
    code = pg.inner_text(".code"); pg.click("[data-a=showsend]"); pg.wait_for_timeout(100); clip = pg.evaluate("navigator.clipboard.readText()"); assert code in clip and clip.endswith("/invite/#join/" + code), clip
    p2 = c.new_page(); p2.goto(clip[clip.index("http"):], wait_until="commit"); p2.wait_for_url("**/lancaster-2027/#join/" + code); p2.close()
    # a friend opens the link signed out, signs in there, and joins
    pg.click("[data-a=signout]"); pg.evaluate("h=>location.hash=h", "join/" + code); pg.wait_for_selector("text=You're invited to the Booth Family Showdown"); assert "Sign in below" in pg.inner_text("#main")
    pg.evaluate("window.__who={uid:'bob',email:'bob@x.com',emailVerified:true,displayName:'Bob'}"); pg.click("#main [data-a=google]"); pg.click("[data-a=showjoin]"); pg.wait_for_selector(".you"); s = pg.inner_text("#main")
    assert "2nd" in s and "Team ann" in s and "Team bob" in s and "Team cat" not in s and "Manage" not in s, s
    assert not any(k in s for k in ids[0]), "picks leaked"
    # opening the same link again goes straight in; a wrong code says so
    pg.click("nav a[href='#team']"); pg.evaluate("h=>location.hash=h", "join/" + code); pg.wait_for_selector(".you"); pg.evaluate("location.hash='join/ZZZZZZ'"); pg.wait_for_selector("text=That code didn't work")
    # someone with no team yet, joining by typing the code
    who("dan"); pg.click("[data-v=code]"); pg.fill("#showcode input", code.lower()); pg.click("#showcode button"); pg.click("[data-a=showjoin]"); pg.wait_for_selector("text=No team yet")
    assert "You have no team" not in pg.inner_text("#main"); assert not pg.locator(".you").count()
    # Showdown Talk: only inside the Showdown, own posts can be deleted, whoever started it can delete any
    assert not pg.locator("nav a[href='#talk']").count(); talk = "Object.keys(window.__fb.d).filter(k=>/^showdowns\\/.*\\/talk\\//.test(k)).length"
    pg.wait_for_selector(".talk"); assert "Nobody has posted yet" in pg.inner_text(".talk"); pg.fill("#post textarea", "Dan <b>says</b> hi"); pg.click("#post button"); pg.wait_for_selector(".talk li"); assert "Dan <b>says</b> hi" in pg.inner_text(".talk li") and pg.input_value("#post textarea") == ""
    # while Dan is typing, a new message and a new friend still show, and his words stay put
    pg.fill("#post textarea", "half a thou"); pg.evaluate("""()=>{const W=window.__fb,s=Object.keys(W.d).find(k=>/^showdowns\\/[^/]+$/.test(k)),t={toMillis:()=>Date.now()+5};W.d[s+'/talk/zz']={uid:'bob',name:'Bob',text:'Hurry up',at:t};W.d[s+'/members/eve']={name:'Eve'};W.s.forEach(f=>f())}"""); pg.wait_for_timeout(150)
    s = pg.inner_text("#main"); assert "Hurry up" in s and "Eve" in s and pg.input_value("#post textarea") == "half a thou" and pg.evaluate("document.activeElement.name") == "t", s
    pg.evaluate("()=>{const W=window.__fb;for(const k in W.d)if(k.endsWith('/talk/zz')||k.endsWith('/members/eve'))delete W.d[k];W.s.forEach(f=>f())}"); pg.fill("#post textarea", ""); pg.keyboard.press("Tab"); pg.wait_for_timeout(250)
    # back from another app: reconnect at once
    pg.evaluate("""async()=>{const set=v=>{Object.defineProperty(document,'hidden',{value:v,configurable:true});document.dispatchEvent(new Event('visibilitychange'))},n=Date.now;set(true);Date.now=()=>n()+60000;set(false);Date.now=n;await 0}"""); pg.wait_for_function("window.__fb.off===1&&window.__fb.on===1")
    who("bob"); assert not pg.locator(".talk").count(); pg.click("[data-a=show]"); pg.wait_for_selector(".talk li"); assert not pg.locator("[data-a=delpost]").count(); pg.fill("#post textarea", "Bob here"); pg.click("#post button"); pg.wait_for_function("document.querySelectorAll('.talk li').length===2"); assert pg.locator("[data-a=delpost]").count() == 1
    who("ann"); pg.click("[data-a=show]"); pg.wait_for_selector(".talk li"); assert pg.locator("[data-a=delpost]").count() == 2; pg.locator(".talk li", has_text="Bob here").locator("[data-a=delpost]").click(); pg.wait_for_function("document.querySelectorAll('.talk li').length===1"); assert pg.evaluate(talk) == 1
    # the person who started it removes Dan and changes the code
    who("ann"); pg.click("[data-a=show]"); pg.click(".manage summary"); k = pg.locator("[data-a=showkick][data-u=dan]"); k.click(); pg.wait_for_timeout(60); pg.locator("[data-a=showkick][data-u=dan]").click(); pg.wait_for_timeout(150)
    assert not pg.evaluate("Object.keys(window.__fb.d).some(k=>k.endsWith('/members/dan'))")
    pg.locator(".manage").evaluate("e=>e.open=true"); pg.click("[data-a=showrecode]"); pg.click("[data-a=showrecode]"); pg.wait_for_timeout(200); new = pg.inner_text(".code"); assert new != code
    codes = pg.evaluate("Object.keys(window.__fb.d).filter(k=>k.startsWith('showdownCodes/'))"); assert codes == ["showdownCodes/" + new], codes
    who("dan"); pg.wait_for_selector("text=not in one yet"); pg.wait_for_function("window.__fb.d['showdownPlayers/dan'].sids.length === 0")
    # after the lock: shows on My Team, picks open up, real places
    pg.evaluate("()=>{window.__fb.d['games/lancaster-2027'].lock='locked';window.__fb.s.forEach(f=>f())}"); who("bob", "team"); pg.wait_for_selector(".strip"); assert "of 2" in pg.inner_text(".strip"); pg.click(".strip [data-a=show]"); pg.wait_for_selector(".board details"); assert pg.locator(".board > li").count() == 2
    pg.evaluate("i=>{window.__fb.d['games/lancaster-2027/data/r_OP']={q:{[i]:{s:650,x:50,t:5}},names:{}};window.__fb.s.forEach(f=>f())}", ids[1][0]); pg.wait_for_timeout(150); assert "1st" in pg.inner_text(".you") and "48 ahead of 2nd" in pg.inner_text(".you"), pg.inner_text(".you")
    pg.click("[data-a=showleave]"); pg.click("[data-a=showleave]"); pg.wait_for_selector("text=not in one yet")
    who("ann"); pg.click("[data-a=show]"); pg.locator(".manage").evaluate("e=>e.open=true"); pg.click("[data-a=showend]"); pg.click("[data-a=showend]"); pg.wait_for_selector("text=not in one yet")
    left = pg.evaluate("Object.keys(window.__fb.d).filter(k=>/^showdown(s|Codes)/.test(k))"); assert not left, left
    # hidden while switched off
    ON = "false"; pg.goto(L + "?off=1#showdowns"); pg.wait_for_selector(".slot"); assert not pg.locator("nav a[href='#showdowns']").count() and "Build your team" in pg.inner_text("#main")
    b.close()
assert not errs, errs; print("showdown checks passed")
