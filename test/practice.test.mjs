import test from 'node:test'; import assert from 'node:assert/strict'; import { Gestures } from '../src/gestures.js'; import { Practice } from '../src/practice.js'; import { hand, A } from './hands.mjs';
// A simulated player: size and speed of the punch, how much hooks and uppercuts also come forward, how open the fist looks
export function player({ size = 1, up = .16, mix = 0, fist = 1, seed = 1, noise = .006, fps = 30 }) {
  const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5, G = [[-.12, 0, .62], [.12, 0, .62]], M = { straight: [-.03, .01, .32], hook: [-.34, .01, .04 + mix], uppercut: [0, .34, .04 + mix] };
  const p = new Practice(new Gestures()); let t = 0, go = null, d = null, amp = 1, react = .3;
  while (!p.ready && t < 120000) {
    if (p.go !== null && p.go !== go) { go = p.go; d = p.steps[p.i].d; amp = size * (1 + rnd() * .2); react = .28 + rnd() * .16; }
    const s = go === null ? -1 : (t - go) / 1000 - react, k = s < 0 ? 0 : s < up ? s / up : Math.max(0, 1 - (s - up) / (up * 1.6)), free = p.steps[p.i].type === 'free' ? t / 1000 : 0;
    const H = G.map((q, i) => { const me = d && (d[0] === 'l') === (i === 0), v = me ? M[d[1]] : [0, 0, 0], sg = i ? 1 : -1, w = free ? [.07 * Math.sin(free * 2), .05 * Math.sin(free * 2.6), .06 * Math.sin(free * 1.7)] : [0, 0, 0];
      const h = hand(q[0] + sg * v[0] * k * amp + w[0] + rnd() * noise, q[1] + v[1] * k * amp + w[1] + rnd() * noise, (q[2] - v[2] * k * amp - w[2]) * (1 + rnd() * noise * 3), 1), o = hand(0, 0, .6, 0); if (fist < 1 && k > .1) h.world = h.world.map((a, j) => ({ x: a.x * fist + o.world[j].x * (1 - fist), y: a.y * fist + o.world[j].y * (1 - fist), z: 0 })); return h; });
    p.push(H, t, A); t += 1000 / fps;
  }
  return p;
}
const TYPES = { normal: {}, 'gentle': { size: .62, up: .19 }, 'slow camera': { fps: 20, size: .85 }, 'forward hooks': { mix: .17 }, 'open fist': { fist: .45, size: .85 } };
for (const [name, o] of Object.entries(TYPES)) test(`practice fits a ${name} player, also on punches it did not see`, async () => {
  const p = player({ ...o, seed: 7 }); assert.ok(p.ready); assert.equal(p.reps.length, 18); const r = await p.fit(), n = q => q.ok.filter(Boolean).length, q = player({ ...o, seed: 4242 }), was = n(q.replay()), now = q.replay(r.lim);
  console.log(`${name}: practice ${r.rows.reduce((a, x) => a + x.before, 0)} -> ${r.rows.reduce((a, x) => a + x.after, 0)}, new punches ${was} -> ${n(now)} of 18, false ${now.loose}`, JSON.stringify(r.lim));
  assert.ok(n(now) >= 16 && n(now) >= was, `${was} -> ${n(now)}`); assert.equal(now.loose, 0);
});
