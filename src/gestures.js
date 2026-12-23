// Turns hand landmarks into guard, block, lean and punch signals. No DOM and no three.js here, so tests can run in Node.
// Metres. x: player's right, y: up, d: distance from the webcam.
const F = 0.785, PALM = 0.085;                       // focal length in image widths (about 65 degrees), palm width
const D = (a, b, k) => Math.hypot(a.x - b.x, (a.y - b.y) * k);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

export function measure(lm, world, aspect) {
  const s = Math.max(D(lm[5], lm[17], aspect), D(lm[0], lm[5], aspect) * 0.80, D(lm[0], lm[17], aspect) * 0.85) || 1e-3;
  const d = F * PALM / s, c = { x: 0, y: 0 };
  for (const i of [0, 5, 9, 13, 17]) { c.x += lm[i].x / 5; c.y += lm[i].y / 5; }
  const W = world ?? lm, dist = (a, b) => Math.hypot(W[a].x - W[b].x, W[a].y - W[b].y, W[a].z - W[b].z);
  const curl = [8, 12, 16, 20].map((t, i) => clamp((1.85 - dist(t, 0) / (dist(5 + i * 4, 0) || 1e-3)) / 0.95, 0, 1));
  return { x: (0.5 - c.x) * d / F, y: (0.5 - c.y) * aspect * d / F, d, curl, fist: (curl[0] + curl[1] + curl[2] + curl[3]) / 4, sx: 1 - c.x, sy: c.y };
}

// Limits for a punch. f, s, u scale the speed and distance for straight, hook and uppercut. bias prefers straight. fist: how closed the hand must be.
export const LIMITS = { f: 1, s: 1, u: 1, bias: 1.25, fist: 0.5 };

class Hand {
  constructor(side) { this.side = side; this.sign = side === 'l' ? -1 : 1; this.hist = []; this.seen = false; this.since = 0; this.last = -1e9; this.fired = -1e9; this.armed = true; this.base = null; this.p = null; this.v = { x: 0, y: 0, f: 0 }; this.speed = 0; this.world = null; }
  push(m, world, t) {
    if (t - this.last > 120) { this.hist = []; this.since = t; } this.lossChecked = false;
    this.last = t; this.seen = true; this.world = world;
    this.raw = [...(this.raw ?? []).slice(-2), m.d]; m.d = [...this.raw].sort((a, b) => a - b)[this.raw.length >> 1];        // median: a turned fist gives noisy depth
    const z = this.hist[this.hist.length - 1]; if (z && Math.abs(z.d - m.d) / Math.max(15, t - z.t) * 1000 > 8) this.hist = [];   // no fist moves this fast: the depth estimate jumped
    this.hist.push({ t, x: m.x, y: m.y, d: m.d, fist: m.fist }); while (this.hist.length > 2 && t - this.hist[0].t > 260) this.hist.shift();
    const q = this.p, a = q ? clamp(0.45 + this.speed * 0.35, 0.45, 0.95) : 1;      // smooth when slow, direct when fast
    this.p = { x: q ? q.x + (m.x - q.x) * a : m.x, y: q ? q.y + (m.y - q.y) * a : m.y, d: q ? q.d + (m.d - q.d) * a : m.d };
    this.curl = m.curl; this.fist = m.fist; this.sx = m.sx; this.sy = m.sy;
    const n = this.hist.length; let j = n - 1; while (j > 0 && t - this.hist[j].t < 70) j--;
    const h = this.hist[j], dt = (t - h.t) / 1000;
    if (dt > 0.02) this.v = { x: (m.x - h.x) / dt, y: (m.y - h.y) / dt, f: (h.d - m.d) / dt };
    this.speed = Math.hypot(this.v.x, this.v.y, this.v.f); this.still = Math.hypot(this.v.x, this.v.y, this.v.f * 0.3) < 0.5;    // depth is the noisy axis
  }
  grip() { return Math.max(...this.hist.map(h => h.fist)); }                              // blur opens the fist for some frames, so use the best recent value
  travel() { const a = this.hist[0], b = this.hist[this.hist.length - 1]; return { x: b.x - a.x, y: b.y - a.y, f: a.d - b.d }; }
}

export class Gestures {
  constructor() { this.l = new Hand('l'); this.r = new Hand('r'); this.lean = 0; this.block = false; this.ready = 0; this.t = 0; this.swipeAt = -1e9; this.lastFire = -1e9; this.rest = 0; this.base = null; this.lim = { ...LIMITS }; }
  // sens above 1: smaller and slower punches count
  tune(lim, sens = 1) { this.lim = { ...LIMITS, ...lim }; for (const k of ['f', 's', 'u']) this.lim[k] /= sens; }
  // hands: [{ lm, world }]  Returns events: { type: 'punch' | 'swipe', ... }
  update(hands, t, aspect = 0.75) {
    const ev = [], dt = Math.min(100, t - this.t) / 1000; this.t = t;
    const M = hands.slice(0, 2).map(h => ({ ...h, m: h.m ? { ...h.m } : measure(h.lm, h.world, aspect) }));
    let L = null, R = null; const gap = (h, m) => Math.hypot(h.sx - m.sx, h.sy - m.sy), known = h => h.p && t - h.last < 400;
    if (M.length === 2) {
      [L, R] = M[0].m.sx < M[1].m.sx ? M : [M[1], M[0]];                               // position is more stable than the model's left/right label
      const moving = t - this.lastFire < 700;                                         // a hook crosses the other hand: follow each hand instead
      if (moving && known(this.l) && known(this.r) && gap(this.l, R.m) + gap(this.r, L.m) + 0.02 < gap(this.l, L.m) + gap(this.r, R.m)) [L, R] = [R, L];
    } else if (M.length === 1) {
      const a = known(this.l) ? gap(this.l, M[0].m) : 9, b = known(this.r) ? gap(this.r, M[0].m) : 9;
      (a === b ? M[0].m.sx < 0.5 : a < b) ? (L = M[0]) : (R = M[0]);
    }
    for (const [h, q] of [[this.l, L], [this.r, R]]) {
      if (q) { h.push(q.m, q.world, t); this.detect(h, t, ev); }
      else {
        const gone = t - h.last;
        if (h.seen && gone > 55 && !h.lossChecked) { h.lossChecked = true; this.lost(h, t, ev); }
        if (gone > 160) { h.seen = false; h.speed = 0; }
      }
    }
    const { l, r } = this, both = l.seen && r.seen, fists = both && l.fist > 0.5 && r.fist > 0.5, calm = l.still && r.still;
    this.ready = fists && calm ? Math.min(1, this.ready + dt / 0.9) : Math.max(0, this.ready - dt * 2);
    if (this.base && both) {
      const mx = (l.sx + r.sx) / 2 - this.base.sx, my = this.base.sy - (l.sy + r.sy) / 2, gap = Math.abs(l.p.x - r.p.x);
      this.block = my > (this.block ? 0.05 : 0.085) && gap < 0.36 && calm;
      const want = calm || Math.sign(l.v.x) === Math.sign(r.v.x) ? clamp(mx / 0.15, -1, 1) : this.lean;
      this.lean += (want - this.lean) * Math.min(1, dt * 14);
      if (calm && !this.block && Math.abs(mx) < 0.05) for (const h of [l, r]) h.base.d += (h.p.d - h.base.d) * Math.min(1, dt * 0.5);  // follow slow drift
    } else { this.block = false; this.lean *= Math.max(0, 1 - dt * 4); }
    for (const [h, o] of [[l, r], [r, l]]) if (h.seen && !o.seen && h.fist < 0.45 && t - this.swipeAt > 800 && Math.abs(h.v.x) > 1.1 && Math.abs(h.travel().x) > 0.16 && Math.abs(h.v.x) > Math.abs(h.v.y) * 1.6) {
      this.swipeAt = t; ev.push({ type: 'swipe', dir: Math.sign(h.v.x) });
    }
    return ev;
  }
  calibrate() {
    const { l, r } = this; if (!l.p || !r.p) return false;
    l.base = { ...l.p }; r.base = { ...r.p }; this.base = { sx: (l.sx + r.sx) / 2, sy: (l.sy + r.sy) / 2 }; this.lean = 0; return true;
  }
  // A fist that flies at the camera is blurred and foreshortened, so the tracker drops it. Its last position tells the kind of punch.
  lost(h, t, ev) {
    if (!h.armed || h.last - h.since < 250 || h.grip() < this.lim.fist + 0.1 || t - this.lastFire < this.rest) return;
    if (h.sx < 0.05 || h.sx > 0.95 || h.sy > 0.9 || h.sy < 0.05) return;                 // it only left the picture
    if (Math.hypot(h.v.x, h.v.y, h.v.f * 0.5) < 0.18) return;                            // a still hand that flickers
    const b = h.base ?? h.p, out = (h.p.x - b.x) * h.sign, down = b.y - h.p.y;
    this.fire(h, down > 0.17 * this.lim.u ? 'uppercut' : out > 0.26 * this.lim.s ? 'hook' : 'straight', t, ev, 0.65);
  }
  detect(h, t, ev) {
    const T = h.travel(), v = h.v, inward = -h.sign;
    if (!h.armed) { if (t - h.fired > 260 && (h.still || t - h.fired > 700)) h.armed = true; return; }
    if (t - h.since < 250 || t - this.lastFire < this.rest) return;
    const f = v.f, side = v.x * inward, up = v.y, near = h.hist[0].d, { lim } = this, grip = h.grip();
    const okF = f > 1.0 * lim.f && T.f > Math.max(0.11, near * 0.20) * lim.f && grip > lim.fist, past = h.base ? (h.p.x - h.base.x) * inward : 0, okS = side > 1.35 * lim.s && T.x * inward > (past > 0.12 ? 0.17 : 0.25) * lim.s && grip > lim.fist - 0.1, okU = up > 1.35 * lim.u && T.y > 0.18 * lim.u && grip > lim.fist;
    if (okF && f * lim.bias > Math.max(side, up)) this.fire(h, 'straight', t, ev);
    else if (okU && up > side) this.fire(h, 'uppercut', t, ev);
    else if (okS) this.fire(h, 'hook', t, ev);
    else if (okF) this.fire(h, 'straight', t, ev);
  }
  fire(h, kind, t, ev, least = 0.15) {
    h.armed = false; h.fired = this.lastFire = t; this.rest = kind === 'hook' ? 450 : 160;     // a hook crosses the other hand and disturbs both
   
    const low = this.base ? h.sy > this.base.sy + 0.13 : h.sy > 0.72;
    ev.push({ type: 'punch', side: h.side, kind, power: clamp((h.speed - 0.9) / 2.2, least, 1), low: low && kind !== 'uppercut' });
  }
}
