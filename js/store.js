/* Data layer. Everything for a league sits under games/<league id> in Firestore:
     games/<id>                  lockAt, lock ("auto" | "open" | "locked")
     games/<id>/entries/<uid>    public: team name, owner, when saved, complete or not, and a complete team's projected total
     games/<id>/teams/<uid>      picks and captain: private to the player until lineups lock
     games/<id>/data/<doc>       "roster" and one "r_<division>" results document per division
     games/<id>/contacts         player emails (commissioners only)
   Practice mode (?demo=1) keeps the same shape in this browser only. */
import { liveShows, demoShows } from "./showdowns.js?v=4";
const SDK = "https://www.gstatic.com/firebasejs/10.12.2/";
const blank = () => ({ ready: false, user: null, commish: false, game: null, roster: null, results: {}, entries: [], teams: [], mine: null, talk: null, shows: [], showsReady: false, err: "" });

export function isLocked(ev, game) {
  const l = game && game.lock || "auto";
  return l === "locked" || (l !== "open" && Date.now() >= (game && game.lockAt || +new Date(ev.lockAt)));
}

export async function liveStore(lid, ev, onChange) {
  const st = blank(), cfg = window.RINGER_CONFIG || {}, emit = () => onChange(st);
  const [A, F, U] = await Promise.all(["app", "firestore", "auth"].map(m => import(`${SDK}firebase-${m}.js`)));
  const app = A.initializeApp(cfg.firebaseConfig), db = F.getFirestore(app), auth = U.getAuth(app);
  const doc = (...p) => F.doc(db, "games", lid, ...p), col = n => F.collection(db, "games", lid, n);
  const ms = t => t && t.toMillis ? t.toMillis() : +t || 0;
  let offTeams = null, offMine = null, offAll = null, teamsFor = "";
  const fail = w => e => { console.warn(w, e); st.err = e.code === "permission-denied" ? "rules" : "net"; st.ready = true; emit(); };

  F.onSnapshot(doc(), s => { const d = s.data(); st.game = s.exists() ? { lock: d.lock || "auto", lockAt: ms(d.lockAt), picks: d.picks } : null; st.ready = true; st.err = ""; api.refresh(); emit(); }, fail("game"));
  F.onSnapshot(col("data"), s => { s.docs.forEach(d => { if (d.id === "roster") { try { st.roster = JSON.parse(d.data().json); } catch {} } });
    st.results = Object.fromEntries(s.docs.filter(d => d.id.startsWith("r_")).map(d => [d.id.slice(2), d.data()])); emit(); }, fail("data"));
  F.onSnapshot(col("entries"), s => { st.entries = s.docs.map(d => ({ id: d.id, ...d.data(), at: ms(d.data().at) || Date.now() })); emit(); }, fail("entries"));

  const shows = liveShows(F, db, st, () => emit(), () => auth.currentUser ? auth.currentUser.uid : "");
  const api = {
    ...shows, st, demo: false,
    /* Everyone's picks can only be read once lineups are locked */
    refresh() {
      const want = isLocked(ev, st.game) ? "all" : "";
      if (want === teamsFor && (offAll || !want)) return; teamsFor = want;
      if (offAll) { offAll(); offAll = null; st.teams = []; }
      if (want) offAll = F.onSnapshot(col("teams"), s => { st.teams = s.docs.map(d => ({ id: d.id, ...d.data(), at: ms(d.data().at) })); emit(); },
        e => { console.warn("teams", e); offAll = null; teamsFor = ""; });
    },
    google: () => { const g = new U.GoogleAuthProvider(); g.setCustomParameters({ prompt: "select_account" }); return U.signInWithPopup(auth, g); },
    emailIn: (e, p) => U.signInWithEmailAndPassword(auth, e, p),
    async emailUp(e, p, n) { const c = await U.createUserWithEmailAndPassword(auth, e, p); if (n) await U.updateProfile(c.user, { displayName: n }); setUser(auth.currentUser); },
    reset: e => U.sendPasswordResetEmail(auth, e), signOut: () => U.signOut(auth),
    async saveTeam(t) {
      const u = st.user, at = F.serverTimestamp(), b = F.writeBatch(db), full = t.picks.every(Boolean) && !!t.cap;
      b.set(doc("teams", u.uid), { name: t.name, picks: t.picks, cap: t.cap || null, owner: u.name, at });
      b.set(doc("entries", u.uid), { name: t.name, owner: u.name, full, at });
      if (u.email) b.set(doc("contacts", u.uid), { email: u.email, name: u.name, at });
      await b.commit();
    },
    /* The projected total goes on the public entry by itself, so a team still saves if the database refuses it, and the team's own save time (the tiebreaker) doesn't move */
    saveProj: (t, proj) => F.setDoc(doc("entries", st.user.uid), { name: t.name, owner: st.user.name, full: true, proj, at: F.serverTimestamp() }),
    /* Reads the newest copy first, so two people entering results don't overwrite each other */
    mutateDiv: (div, fn) => F.runTransaction(db, async tx => { const r = doc("data", "r_" + div), s = await tx.get(r); tx.set(r, fn(s.exists() ? s.data() : {})); }),
    saveRoster: r => F.setDoc(doc("data", "roster"), { json: JSON.stringify(r), at: F.serverTimestamp() }),
    setGame: g => F.setDoc(doc(), { ...(g.lockAt ? { lockAt: F.Timestamp.fromMillis(g.lockAt) } : {}), lock: g.lock || "auto", picks: g.picks }, { merge: true }),
    async removeTeam(id) { const b = F.writeBatch(db); ["teams", "entries", "contacts"].forEach(c => b.delete(doc(c, id))); await b.commit(); },
    async contacts() { const s = await F.getDocs(col("contacts")); return s.docs.map(d => ({ id: d.id, ...d.data() })); },
  };
  async function setUser(u) {
    if (offMine) { offMine(); offMine = null; }
    st.mine = null; st.mineReady = false; st.commish = false;
    st.user = u ? { uid: u.uid, email: u.email || "", name: (u.displayName || (u.email || "Player").split("@")[0]).slice(0, 60) } : null; if (ev.showdowns) shows.user(st.user); emit();
    if (!u) return;
    offMine = F.onSnapshot(doc("teams", u.uid), s => { st.mine = s.exists() ? { id: u.uid, ...s.data(), at: ms(s.data().at) } : null; st.mineReady = true; emit(); },
      e => { console.warn("mine", e); st.mineReady = true; emit(); });
    const em = (u.email || "").toLowerCase();
    if (u.emailVerified && (cfg.commissionerEmails || []).some(x => x.toLowerCase() === em)) st.commish = true;
    else if (u.emailVerified && em) try { st.commish = (await F.getDoc(F.doc(db, "commissioners", em))).exists(); } catch {}
    emit();
  }
  U.onAuthStateChanged(auth, setUser);
  /* Phones drop the live connection when you switch apps (say, to text an invite), and it can take a minute to notice. Reconnect the moment you're back */
  let away = 0, busy = false;
  const reconnect = async () => { if (busy) return; busy = true; try { await F.disableNetwork(db); await F.enableNetwork(db); } catch (e) { console.warn("reconnect", e); } busy = false; };
  document.addEventListener("visibilitychange", () => { if (document.hidden) away = Date.now(); else if (away && Date.now() - away > 4000) { away = 0; reconnect(); } });
  addEventListener("pageshow", e => { if (e.persisted) reconnect(); }); addEventListener("online", reconnect);
  setInterval(() => { api.refresh(); }, 15000);
  return api;
}

export async function demoStore(lid, ev, onChange) {
  const K = "rfg-demo:" + lid, st = blank(); let saved = {};
  try { saved = JSON.parse(localStorage.getItem(K) || "{}"); } catch {}
  Object.assign(st, { ready: true, mineReady: true, commish: true, user: { uid: "me", name: "You", email: "" }, game: { lock: "open", lockAt: +new Date(ev.lockAt) } }, saved);
  const push = () => { try { localStorage.setItem(K, JSON.stringify({ game: st.game, roster: st.roster, results: st.results, entries: st.entries, teams: st.teams, mine: st.mine, shows: st.shows })); } catch {} onChange(st); };
  const upsert = (L, x) => [...L.filter(y => y.id !== x.id), x];
  setTimeout(() => onChange(st));
  return {
    ...demoShows(st, push, !!ev.parent), st, demo: true, refresh() {}, google: async () => {}, signOut: async () => {}, contacts: async () => [],
    async saveTeam(t) { const at = Date.now(); st.mine = { id: "me", owner: "You", ...t, at }; st.teams = upsert(st.teams, st.mine);
      st.entries = upsert(st.entries, { id: "me", name: t.name, owner: "You", full: t.picks.every(Boolean) && !!t.cap, at }); push(); },
    async saveProj(t, proj) { st.entries = st.entries.map(e => e.id === "me" ? { ...e, proj } : e); push(); },
    async mutateDiv(d, fn) { st.results = { ...st.results, [d]: fn(st.results[d] || {}) }; push(); },
    async saveRoster(r) { st.roster = r; push(); }, async setGame(g) { st.game = { ...st.game, ...g }; push(); },
    async removeTeam(id) { st.teams = st.teams.filter(t => t.id !== id); st.entries = st.entries.filter(t => t.id !== id); push(); },
    load(x) { Object.assign(st, x); push(); }, wipe() { try { localStorage.removeItem(K); } catch {} location.reload(); },
  };
}
