// Guided punch practice. It records known punches, then replays them to find the limits that read this player best. No DOM, so Node can test it.
import { Gestures, LIMITS, measure } from './gestures.js';
export const DRILLS = [
  ['l', 'straight', 'Left jab', 'Punch straight at the camera with your left fist.'], ['r', 'straight', 'Right cross', 'Punch straight at the camera with your right fist.'],
  ['l', 'hook', 'Left hook', 'Swing your left fist across, to the right.'], ['r', 'hook', 'Right hook', 'Swing your right fist across, to the left.'],
  ['l', 'uppercut', 'Left uppercut', 'Drive your left fist up.'], ['r', 'uppercut', 'Right uppercut', 'Drive your right fist up.']];
export const NAMES = Object.fromEntries(DRILLS.map(d => [d[0] + d[1], d[2]]));
const REPS = 3, WINDOW = 1500, FREE = 6000, round = (v, n) => Math.round(v * n) / n;

export class Practice {
  constructor(ges) {
    this.ges = ges; this.frames = []; this.reps = []; this.free = null; this.cal = 0; this.ready = this.done = this.fitting = false; this.i = 0; this.at = null; this.calm = null; this.go = null;
    this.steps = [{ type: 'guard' }, ...DRILLS.flatMap(d => [{ type: 'intro', d }, ...Array.from({ length: REPS }, (_, n) => ({ type: 'rep', d, n }))]), { type: 'free' }];
  }
  push(hands, t, aspect) {
    const H = hands.map(h => ({ ...h, m: measure(h.lm, h.world, aspect) })), g = this.ges, ev = g.update(H, t, aspect); if (this.ready) return ev;
    this.frames.push({ t, aspect, H }); this.t = t; this.at ??= t; const s = this.steps[this.i], age = t - this.at, both = g.l.seen && g.r.seen;
    if (s.type === 'guard' && age > 1500 && g.ready >= 1 && g.calibrate()) { this.cal = this.frames.length - 1; this.next(); }
    else if (s.type === 'intro' && age > 2200) this.next();
    else if (s.type === 'rep' && this.go === null) { if (!both || !g.l.still || !g.r.still) this.calm = null; else this.calm ??= t; if (this.calm !== null && t - this.calm > 450) this.go = t; }
    else if (s.type === 'rep' && t - this.go > WINDOW) { this.reps.push({ side: s.d[0], kind: s.d[1], from: this.go, to: t }); this.next(); }
    else if (s.type === 'free' && age > FREE) { this.free = [this.at + 700, t]; this.ready = true; }
    return ev;
  }
  next() { this.i++; this.at = this.t; this.calm = this.go = null; }
  view() {
    const s = this.steps[Math.min(this.i, this.steps.length - 1)], k = this.i / this.steps.length;
    if (s.type === 'guard') return { title: 'Your guard', text: 'Hold both fists in front of your chest. Keep them still.', go: false, k };
    if (s.type === 'free') return { title: 'Do not punch', text: 'Move your fists slowly, as you do between punches.', go: false, k };
    if (s.type === 'intro') return { title: s.d[2], text: `${s.d[3]} Wait for the signal.`, go: false, k };
    return this.go === null ? { title: s.d[2], text: `${s.n + 1} of ${REPS}. Hold your guard with both fists visible.`, go: false, k } : { title: 'Punch', text: s.d[3], go: true, k };
  }
  // Replay the recording with one set of limits
  replay(lim, sens = 1) {
    const g = new Gestures(), hits = this.reps.map(() => []); g.tune(lim, sens); let stray = 0, loose = 0;
    this.frames.forEach((f, i) => { for (const e of g.update(f.H, f.t, f.aspect)) if (e.type === 'punch') { const n = this.reps.findIndex(r => f.t >= r.from && f.t <= r.to); if (n >= 0) hits[n].push(e); else if (this.free && f.t >= this.free[0]) loose++; else if (i > this.cal) stray++; } if (i === this.cal) g.calibrate(); });
    let score = -loose * 0.7 - stray * 0.3; const ok = this.reps.map((r, i) => {
      const first = hits[i][0], good = first?.side === r.side && first.kind === r.kind; score += good ? 1 : first?.side === r.side ? 0.3 : 0; score -= Math.max(0, hits[i].length - 1) * 0.4; return good;
    });
    return { score, ok, hits, loose };
  }
  // The limits must also work when the player punches a little weaker or harder, so each candidate is scored three times.
  async fit(progress = () => {}) {
    const grid = { f: [.45, .55, .65, .75, .85, 1, 1.15], s: [.45, .55, .65, .75, .85, 1, 1.15], u: [.45, .55, .65, .75, .85, 1, 1.15], bias: [.6, .8, 1, 1.25, 1.6, 2.1], fist: [0, .15, .3, .5] };
    const rate = c => (this.replay(c, .88).score + this.replay(c).score * 2 + this.replay(c, 1.12).score) / 4 - Object.keys(grid).reduce((a, k) => a + Math.abs(Math.log((c[k] + .5) / (LIMITS[k] + .5))) * .05, 0);
    let best = { ...LIMITS }, top = rate(best), n = 0; const keys = ['fist', 'f', 's', 'u', 'bias'], total = 2 * keys.reduce((a, k) => a + grid[k].length, 0);
    for (let round = 0; round < 2; round++) for (const k of keys) for (const v of grid[k]) { const c = { ...best, [k]: v }, q = rate(c); if (q > top + 1e-6) { top = q; best = c; } progress(++n / total); if (n % 2 === 0) await new Promise(r => setTimeout(r)); }
    const a = this.replay(LIMITS), b = this.replay(best), rows = DRILLS.map(([side, kind, name]) => { const I = this.reps.map((r, i) => r.side === side && r.kind === kind ? i : -1).filter(i => i >= 0), sum = o => I.filter(i => o.ok[i]).length; return { side, kind, name, n: I.length, before: sum(a), after: sum(b) }; });
    const weak = rows.filter(r => r.after < r.n - 1).map(r => r.name.toLowerCase());
    return { lim: best, rows, loose: b.loose, advice: weak.length ? `Still hard to read: ${weak.join(', ')}. Add light, stand back a little, and practice again.` : 'Throw some punches. The name shows what the game reads.' };
  }
  save(r) { const pack = p => p && p.map(q => [round(q.x, 1e4), round(q.y, 1e4), round(q.z, 1e4)]); return { ...r, reps: this.reps, free: this.free, cal: this.cal, frames: this.frames.map(f => ({ t: round(f.t, 10), aspect: f.aspect, H: f.H.map(h => [pack(h.lm), pack(h.world)]) })) }; }
}
