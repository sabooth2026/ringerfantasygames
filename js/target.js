/* Puts teams on a target. The better a team is doing, the closer it sits to the middle.
   rows: best first, each { id, place, v }. Shows the top ten, plus the visitor's own team. Positions are on a 400 x 400 target */
const R = { me: 21, team: 16 }, EDGE = 180;
const hash = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
export function onTarget(rows, meId, top = 10) {
  const show = rows.filter((r, i) => i < top || r.id === meId); if (!show.length) return [];
  const hi = show[0].v, span = Math.max(hi - show.at(-1).v, hi * .3, 1), out = []; let last = 0;
  for (const r of show) {
    const me = r.id === meId, size = me ? R.me : R.team, lead = !out.length; let d = lead && (show.length < 2 || show[1].v < hi) ? 0 : Math.max(14, (hi - r.v) / span * 155), best = null;
    d = Math.max(d, last);
    /* Same distance from the middle for equal teams, so only the direction moves to keep them apart, then a nudge outward if it's packed */
    for (let push = 0; push < 12; push++, d = Math.min(EDGE - size / 2, d + 8)) {
      best = null;
      for (let k = 0; k < 36; k++) { const a = (hash(r.id) % 360 + k * 130) * Math.PI / 180, x = 200 + d * Math.cos(a), y = 200 + d * Math.sin(a), gap = Math.min(...out.map(o => Math.hypot(o.x - x, o.y - y) - o.size - size), 99); if (!best || gap > best.gap) best = { x, y, gap }; if (gap >= 26) break; if (!d) break; }
      if (best.gap >= 2) break;
    }
    last = d; out.push({ id: r.id, place: r.place, x: Math.round(best.x), y: Math.round(best.y), d, size, me });
  }
  return out;
}
