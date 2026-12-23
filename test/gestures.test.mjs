import test from 'node:test'; import assert from 'node:assert/strict'; import { Gestures, measure } from '../src/gestures.js';
import { hand, A } from './hands.mjs';
let seed = 1; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5;
function run(path, ms, { g = new Gestures(), t0 = 0, noise = .006, fist = 1, fps = 30 } = {}) {
  const out = []; let t = t0; for (; t < t0 + ms; t += 1000 / fps) { const H = path((t - t0) / 1000).filter(Boolean).map(p => hand(p[0] + rnd() * noise, p[1] + rnd() * noise, p[2] * (1 + rnd() * noise * 3), fist)); out.push(...g.update(H, t, A)); } return { out, g, t };
}
const G = [[-.12, 0, .62], [.12, 0, .62]], guard = () => G;
const start = o => { const r = run(guard, 1500, o); assert.equal(r.out.length, 0, 'still guard must not punch'); assert.ok(r.g.ready > .99); assert.ok(r.g.calibrate()); return r; };
const pulse = (s, up, down) => s < up ? s / up : Math.max(0, 1 - (s - up) / down);
const strike = (side, dx, dy, dd) => s => { const k = pulse(s, .16, .25), i = side === 'l' ? 0 : 1; return G.map((p, j) => j === i ? [p[0] + dx * k, p[1] + dy * k, p[2] - dd * k] : p); };
for (const [name, side, kind, v] of [['jab', 'l', 'straight', [0, .02, .3]], ['cross', 'r', 'straight', [-.05, 0, .33]], ['left hook', 'l', 'hook', [.32, .02, .03]], ['right hook', 'r', 'hook', [-.32, 0, .05]], ['right uppercut', 'r', 'uppercut', [0, .34, .05]]])
  for (const fps of [30, 60]) test(`${name} at ${fps} fps fires one time`, () => { const { g, t } = start({ fps }); const r = run(strike(side, ...v), 900, { g, t0: t, fps }); assert.deepEqual(r.out.map(e => [e.side, e.kind]), [[side, kind]]); });
test('two jabs fire two times', () => { const { g, t } = start(); const a = run(strike('l', 0, 0, .3), 450, { g, t0: t }), b = run(strike('l', 0, 0, .3), 700, { g, t0: a.t }); assert.equal(a.out.length + b.out.length, 2); });
test('tracker loses the fist during a punch', () => { const { g, t } = start(); const r = run(s => s < .11 ? strike('r', 0, 0, .34)(s) : s < .4 ? [G[0], null] : G, 900, { g, t0: t }); assert.deepEqual(r.out.map(e => e.side), ['r']); });
test('slow drift does not punch', () => { const { g, t } = start(); assert.equal(run(s => G.map(p => [p[0] + .1 * Math.sin(s), p[1] + .06 * Math.sin(s * 1.3), p[2] - .1 * Math.sin(s * .8)]), 5000, { g, t0: t, noise: .008 }).out.length, 0); });
test('raised fists block', () => { const { g, t } = start(); const r = run(s => G.map(p => [p[0] * .7, p[1] + Math.min(1, s / .4) * .11, p[2]]), 900, { g, t0: t }); assert.equal(r.out.length, 0); assert.ok(g.block); });
test('both hands to the right lean right', () => { const { g, t } = start(); const r = run(s => G.map(p => [p[0] + Math.min(1, s / .25) * .14, p[1], p[2]]), 700, { g, t0: t }); assert.equal(r.out.length, 0, JSON.stringify(r.out)); assert.ok(g.lean > .6, `lean ${g.lean}`); });
test('open hand swipe', () => { const r0 = run(() => [[.15, 0, .6]], 600, { fist: 0 }); const r = run(s => [[.15 - .4 * Math.min(1, s / .22), 0, .6]], 600, { g: r0.g, t0: r0.t, fist: 0 }); assert.deepEqual(r.out, [{ type: 'swipe', dir: -1 }]); });
test('curl separates fist and open hand', () => { const f = hand(0, 0, .6, 1), o = hand(0, 0, .6, 0); assert.ok(measure(f.lm, f.world, A).fist > .6); assert.ok(measure(o.lm, o.world, A).fist < .3); });

test('real tracker output: jab, cross, hook, uppercut from a rendered webcam view', async () => {
  const { readFileSync } = await import('node:fs'), { marks, frames } = JSON.parse(readFileSync(new URL('./webcam-landmarks.json', import.meta.url))), o = p => p.map(([x, y, z]) => ({ x, y, z })), g = new Gestures(), out = [];
  frames.forEach((h, i) => { for (const e of g.update(h.map(([l, w]) => ({ lm: o(l), world: o(w) })), i * 33.333, .75)) out.push([marks.filter(m => m[1] <= i).pop()[0], e.side, e.kind, i]); if (i === 44) assert.ok(g.ready > .95 && g.calibrate()); });
  assert.deepEqual(out.map(e => e.slice(0, 3)), [['jab', 'l', 'straight'], ['cross', 'r', 'straight'], ['hook', 'l', 'hook'], ['uppercut', 'r', 'uppercut']], JSON.stringify(out));
});
