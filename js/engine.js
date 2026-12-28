/* Scoring engine: no page or database code, so it can be tested on its own.
   results[div] = { q: { archerId: { s, x, t, o } }, final: bool,
                    seeds: [archerId], cut, elim: { "r0m3": winnerId },
                    fin: [archerId, seed 1 first], up: { "0": winnerId } }
   s = score, x = 11s, t = 10s, o = place in the official list (settles remaining ties) */

export function ranking(q = {}) {
  const L = Object.entries(q).map(([id, r]) => ({ id, s: +r.s || 0, x: +r.x || 0, t: +r.t || 0, o: r.o == null ? null : +r.o }));
  const cmp = (a, b) => b.s - a.s || b.x - a.x || b.t - a.t || (a.o != null && b.o != null ? a.o - b.o : 0);
  L.sort((a, b) => cmp(a, b) || (a.id < b.id ? -1 : 1));
  L.forEach((r, i) => { r.rank = i && cmp(L[i - 1], r) === 0 ? L[i - 1].rank : i + 1; });
  return L;
}

/* Bracket positions for 1 v last, 2 v second-last..., with 1 and 2 in opposite halves */
export function seedOrder(n) {
  let o = [1];
  while (o.length < n) { const m = o.length * 2 + 1; o = o.flatMap(s => [s, m - s]); }
  return o;
}

/* Elimination rounds from the cut down to the number of finalists (64 -> 8 is three rounds) */
export function bracket(seeds, cut, finalists, elim = {}) {
  if (!seeds || !seeds.length) return null;
  let line = seedOrder(cut).map(n => seeds[n - 1] || null), rounds = [];
  for (let r = 0; line.length > finalists; r++) {
    const ms = [], next = [];
    for (let i = 0; i < line.length; i += 2) {
      const a = line[i], b = line[i + 1], id = `r${r}m${i / 2}`, ready = r === 0 || (rounds[r - 1].ms[i].w && rounds[r - 1].ms[i + 1].w) || false;
      const first = r === 0, bye = first && !!a !== !!b;
      const picked = elim[id];
      const w = bye ? (a || b) : a && b && (picked === a || picked === b) ? picked : null;
      ms.push({ id, a, b, w, bye, ready: !!(ready && a && b) }); next.push(w);
    }
    rounds.push({ size: line.length, ms }); line = next;
  }
  return { rounds, finalists: line, done: line.every(Boolean) };
}

/* Shoot-up: the two lowest seeds shoot, each winner faces the next seed up. */
export function shootUp(fin, up = {}) {
  if (!fin || fin.length < 2) return null;
  const ms = []; let climber = fin[fin.length - 1];
  for (let i = fin.length - 2, k = 0; i >= 0; i--, k++) {
    const top = fin[i], w = climber && (up[k] === climber || up[k] === top) ? up[k] : null;
    ms.push({ id: String(k), a: top, b: climber, w, seedA: i + 1, seedB: climber ? fin.indexOf(climber) + 1 : null });
    climber = w;
  }
  const lost = m => m && m.w ? (m.w === m.a ? m.b : m.a) : null, last = ms[ms.length - 1];
  return { ms, place: last.w ? [last.w, lost(last), lost(ms[ms.length - 2])].filter(Boolean) : [] };
}

export const divResult = (res, div) => {
  const r = res || {}, cut = r.cut || div.cut, finalists = Math.min(div.finalists, cut / 2);
  return { rank: ranking(r.q), br: bracket(r.seeds, cut, finalists, r.elim), su: shootUp(r.fin, r.up), cut, finalists, final: !!r.final, raw: r };
};

/* Points for every archer: { id: { rank, q, cut, e, f, tot } } */
export function points(results, divisions, sc) {
  const P = {};
  for (const [code, div] of Object.entries(divisions)) {
    const D = divResult(results[code], div), get = id => (P[id] ??= { rank: null, q: 0, cut: 0, e: 0, f: 0, wins: 0, place: 0, tot: 0 });
    for (const r of D.rank) {
      const p = get(r.id); p.rank = r.rank; p.score = r.s; p.q = Math.max(0, sc.qualDepth + 1 - r.rank); p.live = !D.final && !D.br;
    }
    if (D.br) {
      D.raw.seeds.forEach(id => { if (id) get(id).cut = sc.cutBonus; });
      for (const rd of D.br.rounds) for (const m of rd.ms) if (m.w) { const p = get(m.w); p.e += sc.elimWin; p.wins++; }
    }
    if (D.su) D.su.place.forEach((id, i) => { const p = get(id); p.f = sc.finish[i] || 0; p.place = i + 1; });
  }
  for (const p of Object.values(P)) p.tot = p.q + p.cut + p.e + p.f;
  return P;
}

export const teamTotal = (team, P, capX) => (team.picks || []).reduce((n, id) => n + (id && P[id] ? P[id].tot * (id === team.cap ? capX : 1) : 0), 0);

/* Highest total first; a tie goes to the team saved first */
export function standings(teams, P, capX) {
  return teams.map(t => ({ ...t, pts: teamTotal(t, P, capX) }))
    .sort((a, b) => b.pts - a.pts || (a.at || Infinity) - (b.at || Infinity))
    .map((t, i) => ({ ...t, place: i + 1 }));
}

/* Suggested shoot-up order: qualifying score plus elimination score when entered, else qualifying rank */
export const suggestFinalists = D => D.br && D.br.done
  ? [...D.br.finalists].sort((a, b) => D.rank.findIndex(r => r.id === a) - D.rank.findIndex(r => r.id === b)) : [];

/* Clears picks made in later matches when an earlier winner changes */
export function pruneElim(seeds, cut, finalists, elim) {
  let E = { ...elim };
  for (;;) {
    const B = bracket(seeds, cut, finalists, E), keep = {};
    for (const rd of B.rounds) for (const m of rd.ms) if (m.w && !m.bye) keep[m.id] = m.w;
    if (Object.keys(keep).length === Object.keys(E).length) return keep;
    E = keep;
  }
}
export function pruneUp(fin, up) {
  const S = shootUp(fin, up), keep = {}; if (!S) return {};
  for (const m of S.ms) { if (!m.w) break; keep[m.id] = m.w; } return keep;
}

export const slotOk = (slot, div) => !slot.divs || slot.divs.includes(div);
/* If the roster spots change after someone has picked, move their archers to spots that fit.
   An archer with no matching spot comes off; the page tells the player who that was. */
export function reseat(picks, slots, byId) {
  const all = picks.filter(Boolean), pad = slots.map((_, i) => picks[i] || null);
  if (all.some(id => !byId[id]) || (all.length === pad.filter(Boolean).length && pad.every((id, i) => !id || slotOk(slots[i], byId[id].d)))) return pad;
  const left = [...all], out = slots.map(() => null), take = f => { const k = left.findIndex(f); return k < 0 ? null : left.splice(k, 1)[0]; };
  slots.forEach((s, i) => { if (s.divs) out[i] = take(id => s.divs.includes(byId[id].d)); });
  slots.forEach((s, i) => { if (!s.divs) out[i] = take(() => true); });
  return out;
}
export function teamProblems(team, ev, byId) {
  const out = [], p = team.picks || [];
  ev.slots.forEach((s, i) => { const a = byId[p[i]];
    if (!p[i]) out.push(`Pick ${i + 1} (${s.label}) is empty`);
    else if (!a) out.push(`Pick ${i + 1} isn't on the archer list`);
    else if (a.out) out.push(`${a.n} is no longer registered`);
    else if (!slotOk(s, a.d)) out.push(`${a.n} doesn't fit the ${s.label} spot`); });
  const f = p.filter(Boolean); if (new Set(f).size !== f.length) out.push("The same archer is picked twice");
  if (!team.cap || !p.includes(team.cap)) out.push("No captain chosen");
  return out;
}
