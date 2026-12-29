/* Fantasy Showdowns: you against your friends. One team counts in all of them, so a Showdown is only a list of people.
     showdowns/<id>               name, who started it, and the code to join: members only
     showdowns/<id>/members/<uid> who's in: members only
     showdowns/<id>/talk/<post>   Showdown Talk: members only
     showdownCodes/<code>         what the code opens: anyone who has the code, never listed
     showdownPlayers/<uid>        which Showdowns this person is in: private to them
   They sit outside games/, so they carry over from one tournament to the next. */
const ABC = "BCDFGHJKMNPQRSTVWXYZ23456789";   /* no vowels or look-alikes, so a code can't spell anything or be misread */
const pick = (n, abc) => Array.from(crypto.getRandomValues(new Uint32Array(n)), x => abc[x % abc.length]).join("");
export const newCode = () => pick(6, ABC), newId = () => pick(20, "abcdefghijkmnpqrstuvwxyz23456789");
/* What someone typed or pasted -> a code, or "" */
export const cleanCode = s => { const t = String(s || ""), m = t.match(/join\/([A-Za-z0-9]{6})/), c = (m ? m[1] : t.replace(/[^A-Za-z0-9]/g, "")).toUpperCase(); return /^[A-Z2-9]{6}$/.test(c) ? c : ""; };
export const cleanName = s => String(s || "").replace(/\s+/g, " ").trim().replace(/\s*(fantasy\s+)?showdown$/i, "").trim().slice(0, 30);
export const MAX_SHOWS = 20;
/* A Youth Showdown is told apart by its id, so nothing in the database rules had to change for it */
export const isYouth = id => String(id || "").startsWith("youth-");
const makeId = youth => (youth ? "youth-" : "") + newId();
const gone = e => e && (e.code === "permission-denied" || e.code === "not-found"), oops = c => Object.assign(new Error(c), { code: c });

/* uid() = the account signed in right now. Signing out can make a listener fail just before we hear about it, and that must not take anyone off a list */
export function liveShows(F, db, st, emit, uid) {
  const D = (...p) => F.doc(db, ...p), L = {}; let offMe = null, who = "", ids = [], offTalk = null;
  const publish = () => { st.shows = ids.map(id => L[id] && L[id].info && L[id].members ? { id, ...L[id].info, members: L[id].members } : null).filter(Boolean); emit(); };
  const drop = id => { if (L[id]) { L[id].off.forEach(f => f()); delete L[id]; } };
  const forget = async id => { if (uid() !== who) return; drop(id); ids = ids.filter(x => x !== id); publish(); if (who) try { await F.setDoc(D("showdownPlayers", who), { sids: F.arrayRemove(id) }, { merge: true }); } catch (e) { console.warn("showdown list", e); } };
  function watch(id, again) {
    /* Refused once can be a moment too early, so look again before taking it off the list */
    if (L[id]) return; const w = L[id] = { off: [], info: null, members: null }, bad = e => { if (!gone(e)) return console.warn("showdown", e); if (L[id] !== w) return; if (again) return forget(id); drop(id); setTimeout(() => { if (ids.includes(id) && uid() === who) watch(id, true); }, 1500); };
    w.off.push(F.onSnapshot(D("showdowns", id), s => { if (!s.exists()) { if (!s.metadata || !s.metadata.fromCache) forget(id); return; } const d = s.data(); w.info = { name: d.name, by: d.by, owner: d.owner, code: d.code }; publish(); }, bad));
    w.off.push(F.onSnapshot(F.collection(db, "showdowns", id, "members"), s => { const M = s.docs.map(d => ({ id: d.id, name: d.data().name })); if (!M.some(m => m.id === who)) { if (!s.metadata || !s.metadata.fromCache) forget(id); return; } w.members = M; publish(); }, bad));
  }
  /* Only the Showdown on screen is listened to */
  const openTalk = id => { id = id || ""; if ((st.talk ? st.talk.id : "") === id) return; if (offTalk) offTalk(); offTalk = null; st.talk = id ? { id, ready: false, posts: [] } : null; if (!id) return; const t = st.talk;
    offTalk = F.onSnapshot(F.query(F.collection(db, "showdowns", id, "talk"), F.orderBy("at", "desc"), F.limit(100)), s => { if (st.talk !== t) return; t.ready = true; t.posts = s.docs.map(d => { const x = d.data(); return { id: d.id, ...x, at: x.at && x.at.toMillis ? x.at.toMillis() : Date.now() }; }); emit(); }, e => console.warn("talk", e)); };
  const me = () => { if (!st.user) throw oops("signed-out"); return st.user; };
  const mine = (b, id, code) => { const u = me(); b.set(D("showdowns", id, "members", u.uid), { name: u.name, code, at: F.serverTimestamp() }); b.set(D("showdownPlayers", u.uid), { sids: F.arrayUnion(id) }, { merge: true }); };
  const find = id => { const s = (st.shows || []).find(x => x.id === id); if (!s) throw oops("not-found"); return s; };
  const room = () => { if (ids.length >= MAX_SHOWS) throw oops("too-many"); };
  /* A code that's already taken is refused by the database, so try another */
  async function tryCodes(fn) { for (let i = 0; ; i++) { const c = newCode(); if ((await F.getDoc(D("showdownCodes", c))).exists()) { if (i > 4) throw oops("busy"); continue; } await fn(c); return c; } }
  return {
    openTalk,
    postTalk: (id, text) => { const u = me(); return F.addDoc(F.collection(db, "showdowns", id, "talk"), { uid: u.uid, name: u.name, text, at: F.serverTimestamp() }); },
    delTalk: (id, post) => F.deleteDoc(D("showdowns", id, "talk", post)),
    user(u) { openTalk(""); if (offMe) { offMe(); offMe = null; } Object.keys(L).forEach(drop); ids = []; who = u ? u.uid : ""; st.shows = []; st.showsReady = !u; if (!u) return;
      /* Our own changes show up here before the database has them, and a Showdown can only be opened once it does */
      offMe = F.onSnapshot(D("showdownPlayers", who), { includeMetadataChanges: true }, s => { if (s.metadata && s.metadata.hasPendingWrites) return; ids = s.exists() ? s.data().sids || [] : []; Object.keys(L).forEach(id => ids.includes(id) || drop(id)); ids.forEach(id => watch(id)); st.showsReady = true; publish(); }, e => { console.warn("showdowns", e); st.showsReady = true; emit(); }); },
    async startShow(name, youth) { room(); const u = me(), id = makeId(youth);
      await tryCodes(async code => { const b = F.writeBatch(db); b.set(D("showdowns", id), { name, by: u.uid, owner: u.name, code, at: F.serverTimestamp() }); b.set(D("showdownCodes", code), { sid: id, name, owner: u.name, by: u.uid }); mine(b, id, code); await b.commit(); }); return id; },
    async lookShow(code) { const s = await F.getDoc(D("showdownCodes", code)); if (!s.exists()) throw oops("not-found"); return { code, ...s.data() }; },
    async joinShow(inv) { room(); const b = F.writeBatch(db); mine(b, inv.sid, inv.code); await b.commit(); return inv.sid; },
    async leaveShow(id) { const u = me(); await F.deleteDoc(D("showdowns", id, "members", u.uid)); await forget(id); },
    async kickShow(id, uid) { await F.deleteDoc(D("showdowns", id, "members", uid)); },
    async recodeShow(id) { const s = find(id); await tryCodes(async code => { const b = F.writeBatch(db); b.update(D("showdowns", id), { code }); b.set(D("showdownCodes", code), { sid: id, name: s.name, owner: s.owner, by: s.by }); b.delete(D("showdownCodes", s.code)); await b.commit(); }); },
    async endShow(id) { const s = find(id);
      /* The messages go first, while we can still read them */
      openTalk(""); try { const P = (await F.getDocs(F.collection(db, "showdowns", id, "talk"))).docs; for (let i = 0; i < P.length; i += 400) { const x = F.writeBatch(db); P.slice(i, i + 400).forEach(d => x.delete(D("showdowns", id, "talk", d.id))); await x.commit(); } } catch (e) { if (!gone(e)) throw e; }
      const b = F.writeBatch(db); s.members.forEach(m => b.delete(D("showdowns", id, "members", m.id))); b.delete(D("showdownCodes", s.code)); b.delete(D("showdowns", id)); await b.commit(); await forget(id); },
  };
}

/* Practice mode: practice players join whatever you start, and any code opens a practice Showdown */
export function demoShows(st, push, kid) {
  const bots = (n, skip) => st.entries.filter(e => e.id !== "me").slice(skip, skip + n).map(e => ({ id: e.id, name: e.owner })), you = () => ({ id: "me", name: "You" });
  const upd = (id, f) => { st.shows = st.shows.map(s => s.id === id ? f(s) : s); push(); }; st.shows ||= []; st.showsReady = true;
  const talk = id => { const s = st.shows.find(x => x.id === id); st.talk = s ? { id, ready: true, posts: s.talk || [] } : null; };
  return { user() {}, openTalk: talk,
    async postTalk(id, text) { upd(id, s => ({ ...s, talk: [{ id: newId(), uid: "me", name: "You", text, at: Date.now() }, ...(s.talk || [])] })); talk(id); push(); },
    async delTalk(id, post) { upd(id, s => ({ ...s, talk: (s.talk || []).filter(p => p.id !== post) })); talk(id); push(); },
    async startShow(name) { const id = makeId(kid); st.shows = [...st.shows, { id, name, by: "me", owner: "You", code: newCode(), members: [you(), ...bots(5, st.shows.length * 5)] }]; push(); return id; },
    async lookShow(code) { return { code, sid: (kid ? "youth-p" : "p") + code, name: "Practice Friends", owner: "Practice player 1", by: "bot0" }; },
    async joinShow(i) { if (!st.shows.some(s => s.id === i.sid)) st.shows = [...st.shows, { id: i.sid, name: i.name, by: i.by, owner: i.owner, code: i.code, members: [you(), ...bots(7, 0)] }]; push(); return i.sid; },
    async leaveShow(id) { st.shows = st.shows.filter(s => s.id !== id); push(); }, async endShow(id) { st.shows = st.shows.filter(s => s.id !== id); push(); },
    async kickShow(id, uid) { upd(id, s => ({ ...s, members: s.members.filter(m => m.id !== uid) })); }, async recodeShow(id) { upd(id, s => ({ ...s, code: newCode() })); } };
}
