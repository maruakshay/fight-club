import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { World } from './world.js'; import { Arms } from './rig.js'; import { Fighter, ROSTER } from './fighter.js'; import { Gestures } from './gestures.js'; import { Sound } from './audio.js'; import { Tracker } from './tracker.js'; import { STORY, save } from './story.js'; import { Practice, NAMES } from './practice.js';
const $ = id => document.getElementById(id), V = (x, y, z) => new THREE.Vector3(x, y, z), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ui = $('ui'), bar = (e, v) => { e.style.transform = `scaleX(${clamp(v, 0, 1)})`; };
const cfg = Object.assign({ vol: .8, shake: .7, diff: .9, flash: false, sens: 1 }, JSON.parse(localStorage.getItem('fc') ?? '{}'));
const world = new World($('view')), snd = new Sound(), ges = new Gestures(), keys = new Set(); let arms, foe, fighters = [], idx = 0, state = 'load', tracker = null, mode = null;
const me = { hp: 1, wind: 1, lean: 0, block: false, hurt: 0, daze: 0, down: 0, combo: 0, comboT: 0, arm: { l: null, r: null }, next: { l: null, r: null } };
let prac = null, hand = JSON.parse(localStorage.getItem('fc-hands') ?? 'null');
let slow = 1, stop = 0, holdT = 0, endT = 0, won = false, turn = 0, spin = 0, look = 0, tipT = 0, tips = new Set(), eye = V(0, 1.6, 1);
const setState = s => { state = s; ui.dataset.state = s; holdT = 0; nextReady = false; }, later = [], after = (t, f) => later.push({ t, f });

async function load() {
  const L = new GLTFLoader(), names = ['arena', 'hands', 'crowd1', 'crowd2', 'crowd3', ...ROSTER.map(r => r.id)]; let n = 0; const tick = () => bar($('load'), ++n / (names.length + 2));
  const [clips, , ...G] = await Promise.all([fetch('/models/clips.json').then(r => r.json()), snd.load().then(tick), ...names.map(async k => { const g = await L.loadAsync(`/models/${k}.glb`); tick(); return g; })]);
  world.build(G[0].scene, G.slice(2, 5)); arms = new Arms(G[1]); world.cam.add(arms.root); arms.root.visible = false;
  fighters = ROSTER.map((r, i) => new Fighter(G[5 + i], r, clips)); fighters.forEach(f => { f.st = 'show'; world.scene.add(f.root); f.root.visible = false; }); applyCfg(); pick(0); eye.set(1.15, 1.5, 1.0);
  for (const f of fighters) f.root.visible = true; arms.root.visible = true; world.r.compile(world.scene, world.cam); world.comp.render(); arms.root.visible = false; await world.r.compileAsync(world.scene, world.cam); for (const f of fighters) f.root.visible = f === foe;
  tick(); $('status').textContent = 'Six men fight in this basement. One of them knows where your brother is.'; $('load').parentElement.hidden = true; $('start').hidden = false; setState('menu');
}
function pick(i) { later.length = 0; idx = (i + ROSTER.length) % ROSTER.length; foe = fighters[idx]; const r = foe.info; fighters.forEach(f => { f.root.visible = f === foe; }); foe.st = 'show'; foe.play('inspect', 0); foe.pos.set(0, 0, -.62); foe.root.position.copy(foe.pos); foe.u.bruise.value.fill(0); foe.u.sweat.value = 0; turn = -.35; spin = 0;
  $('name').textContent = $('foeName').textContent = r.name; $('tag').textContent = r.tag; $('bio').textContent = r.bio; $('stats').innerHTML = Object.entries(r.stats).map(([k, v]) => `<dt>${k}</dt><dd><i style="width:${v * 100}%"></i></dd>`).join('');
  $('hint').textContent = mode === 'cam' ? 'Open hand: turn him. Swipe: next man. Hold both fists up: fight.' : 'Drag or A and D: turn. Arrow keys: next man. Hold Enter: fight.'; }
async function begin(m) {
  try { await snd.start(); } catch { /* sound is optional */ }
  if (m === 'cam') { $('cam').disabled = true; $('status').textContent = 'Starting the camera and hand tracking'; tracker = new Tracker($('video'), $('bones')); $('pip').hidden = false;
    try { await tracker.start(onHands); } catch (e) { $('pip').hidden = true; $('cam').disabled = false; tracker = null; $('status').textContent = e.name === 'NotAllowedError' ? 'The browser blocked the camera. Allow it in the address bar, then try again.' : e.name === 'NotFoundError' ? 'No camera found. Connect one, or use the keyboard.' : `Hand tracking did not start: ${e.message}`; return; } }
  mode = m; openMode(); snd.play('cheer', { gain: .3 }); world.excite(.4);
}
// ---- story ----
let story = null, opt = 0, sc = null, lineT = 0, shot = 'wide', nextReady = false;
const chapter = () => STORY.chapters[story.n], confirmHint = () => mode === 'cam' ? 'Hold both fists up' : 'Hold Enter';
const paint = (box, i) => [...box.querySelectorAll('button')].forEach((b, j) => b.classList.toggle('on', i === j));
function openMode() {
  story = null; const S = save.get(), done = S.ending !== null, C = STORY.chapters[S.chapter]; opt = 0; arms.root.visible = false; $('black').style.opacity = $('hurt').style.opacity = 0; pick(done ? 5 : ROSTER.findIndex(r => r.id === (C ?? STORY.chapters[5]).id)); setState('mode'); if (mode === 'cam' && !hand) opt = 2; paint($('mode'), opt);
  $('storyAt').textContent = done ? 'Finished. Play it again' : S.chapter ? `Fight ${S.chapter + 1} of ${STORY.chapters.length}: ${C.title}` : `${STORY.chapters.length} fights`; $('fresh').hidden = !S.chapter || done; $('train').hidden = mode !== 'cam'; $('trainAt').textContent = hand ? 'Your punches are set. Do it again' : 'Do this first. It takes one minute'; prac = null; $('modeHint').textContent = mode === 'cam' ? 'Swipe an open hand to change. Hold both fists up to start.' : 'Arrow keys to change. Hold Enter to start.';
}
function chooseMode() { if (opt === 2) return practise(); if (opt === 1) { pick(0); return setState('inspect'); } let S = save.get(); if (S.ending !== null) { save.clear(); S = save.get(); } story = { n: S.chapter }; goChapter(S.chapter === 0); }
function goChapter(intro) { const C = chapter(); pick(ROSTER.findIndex(r => r.id === C.id)); turn = 0; play([...(intro ? STORY.open : []), ...C.before], fight); $('chap').textContent = `Fight ${story.n + 1} of ${STORY.chapters.length}. ${C.title}`; }
function play(lines, then) { sc = { lines, i: -1, then, ask: false }; setState('scene'); $('choice').hidden = true; advance(); }
function advance() {
  sc.i++; lineT = 0; nextReady = false; holdT = 0; if (sc.i >= sc.lines.length) { const f = sc.then; sc = null; return f(); }
  const [who, text, s] = sc.lines[sc.i]; shot = s; $('who').textContent = who; $('say').textContent = text; $('next').textContent = `${mode === 'cam' ? 'Punch or hold both fists up' : 'Enter'} to continue`;
}
function ask() { sc = { ask: true, lines: [], i: 0 }; opt = 0; lineT = 0; nextReady = false; setState('scene'); shot = 'wide'; $('who').textContent = ''; $('say').textContent = STORY.choice.ask; $('choice').innerHTML = STORY.choice.options.map(o => `<button><b>${o}</b></button>`).join(''); $('choice').hidden = false; paint($('choice'), 0); $('next').textContent = `${mode === 'cam' ? 'Swipe' : 'Arrow keys'} to change. ${confirmHint()} to decide.`; [...$('choice').children].forEach((b, i) => { b.onclick = () => { opt = i; decide(); }; }); }
function decide() { const e = opt; save.set({ ending: e, chapter: STORY.chapters.length - 1 }); $('chap').textContent = STORY.choice.options[e]; play(STORY.endings[e], openMode); }
function afterStoryFight() {
  me.down = 0; me.lean = 0; $('black').style.opacity = $('hurt').style.opacity = 0; arms.root.visible = false; slow = 1; snd.daze(0);
  if (!won) { pick(idx); turn = 0; return play([['', chapter().lost, 'wide'], ['', 'You wrap your hands again.', 'side']], fight); }
  const C = chapter(), last = story.n === STORY.chapters.length - 1; if (!last) save.set({ chapter: story.n + 1 });
  play(C.after, () => { if (last) return ask(); story.n++; goChapter(false); });
}
function swipe(d) { if (state === 'practice') { if (prac.done) openMode(); return; } if (state === 'inspect') pick(idx + d); else if (state === 'mode') { const n = mode === 'cam' ? 3 : 2; paint($('mode'), opt = (opt + d + n) % n); } else if (state === 'scene' && sc?.ask) paint($('choice'), opt = 1 - opt); else return; snd.play('whoosh', { gain: .45 }); }
$('mode').addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) { opt = +b.dataset.i; chooseMode(); } }); $('fresh').onclick = () => { save.clear(); openMode(); };
// ---- punch practice: record known punches, then find the limits that read them best ----
function practise() { pick(0); turn = 0; ges.tune(hand?.lim, cfg.sens); prac = new Practice(ges); $('results').innerHTML = ''; $('trainDone').hidden = true; $('saved').textContent = ''; setState('practice'); arms.root.visible = true; showPractice(); }
function showPractice() { const v = prac.view(); $('drill').textContent = v.title; $('drill').classList.toggle('go', v.go); $('drillText').textContent = v.text; bar($('drillBar'), v.k); }
async function practiceHands(h, t, a) {
  const p = prac, was = p.view().go, ev = p.push(h, t, a);
  if (p.done) { for (const e of ev) if (e.type === 'punch') { $('drill').textContent = NAMES[e.side + e.kind]; snd.play('hit', { gain: .5 }); } else swipe(e.dir); return; }
  if (!was && p.view().go) snd.play('block', { gain: .6 }); showPractice();
  if (!p.ready || p.fitting) return; p.fitting = true; $('drill').textContent = 'Working'; $('drillText').textContent = 'Finding the limits that fit your hands.';
  const r = await p.fit(k => bar($('drillBar'), k)); if (prac !== p) return;
  hand = { lim: r.lim }; localStorage.setItem('fc-hands', JSON.stringify(hand)); ges.tune(hand.lim, cfg.sens); p.done = true;
  $('results').innerHTML = r.rows.map(x => `<dt>${x.name}</dt><dd>${x.before} of ${x.n} before, ${x.after} of ${x.n} now</dd>`).join(''); $('drill').textContent = 'Try it'; $('drillText').textContent = r.advice; $('trainDone').hidden = false;
  if (import.meta.env.DEV) fetch('/__practice', { method: 'POST', body: JSON.stringify(p.save(r)) }).then(q => { if (q.ok) $('saved').textContent = 'Hand points saved in practice/hands.json. No picture is saved.'; }).catch(() => {});
}
function onHands(h, t, a) { if (state === 'practice') { practiceHands(h, t, a); $('track').textContent = h.length === 2 ? 'Both hands seen' : h.length ? 'One hand seen' : 'Show your hands'; return; } const ev = ges.update(h, t, a); for (const e of ev) { if (e.type === 'swipe') swipe(e.dir < 0 ? 1 : -1); if (e.type === 'punch') { if (state === 'scene' && !sc.ask && lineT > .7) advance(); else punch(e); } } $('track').textContent = h.length === 2 ? (state === 'fight' ? (ges.block ? 'Block' : Math.abs(ges.lean) > .45 ? 'Slip' : 'Guard') : 'Both hands seen') : h.length ? 'One hand seen' : 'Show your hands'; }
function fight() { setState('fight'); if (mode === 'cam') ges.calibrate(); Object.assign(me, { hp: 1, wind: 1, lean: 0, hurt: 0, daze: 0, down: 0, combo: 0 }); me.arm = { l: null, r: null }; me.next = { l: null, r: null }; tips.clear(); snd.daze(0); $('black').style.opacity = 0; foe.start(cfg.diff * (story ? chapter().ease : 1)); arms.root.visible = true; snd.play('bell', { gain: .8 }); snd.excite(1); world.excite(1); world.swing = .10; call('Fight'); tip(mode === 'cam' ? 'Punch at the screen. Raise both fists to block. Move sideways to slip.' : 'J K: straight. U I: hook. N M: uppercut. S: aim low. Space: block. A D: slip.', 6); }
function call(s, c = '') { const e = $('call'); e.textContent = s; e.style.color = c; e.animate([{ opacity: 0, transform: 'scale(1.25)' }, { opacity: 1, transform: 'none', offset: .12 }, { opacity: 1, offset: .7 }, { opacity: 0 }], { duration: 950, easing: 'cubic-bezier(.16,1,.3,1)' }); }
function tip(s, d = 3) { $('tip').textContent = s; tipT = d; } const teach = (k, s) => { if (!tips.has(k)) { tips.add(k); tip(s); } };

function punch(e) {
  if (state !== 'fight' || foe.st === 'ko' || me.down) return; if (me.arm[e.side]) { if (mode === 'cam') me.next[e.side] = { e, t: .42 }; return; }
  const cost = { straight: .055, hook: .10, uppercut: .12 }[e.kind], p = { ...e, t: 0, done: false, T: { straight: .10, hook: .13, uppercut: .13 }[e.kind], stam: me.wind }; me.wind = Math.max(0, me.wind - cost); me.arm[e.side] = p; snd.play('whoosh', { gain: .35 + e.power * .4, pan: e.side === 'l' ? -.35 : .35 }); world.punch(0, e.side === 'l' ? -.35 : .35, 0); if (me.wind < .15) teach('wind', 'You are out of breath. Wait a moment, then punch.');
}
function land(p) {
  const r = foe.take(p, p.stam), at = (p.low ? foe.body : foe.head).clone(), pan = clamp(at.x, -.4, .4), dir = V(p.kind === 'hook' ? (p.side === 'l' ? 1 : -1) : 0, p.kind === 'uppercut' ? 1 : .2, -1);
  if (r.res === 'miss') { me.combo = 0; return teach('slip', 'He slipped it. Try a hook, or wait until he attacks.'); }
  if (r.res === 'block') { snd.play('block', { gain: .8, pan }); world.trauma = Math.min(1, world.trauma + .12); return teach('block', 'He covers his head. Aim low, or hit when he punches.'); }
  const big = r.heavy; snd.play(big ? 'heavy' : 'hit', { gain: .65 + p.power * .35, pan, rate: p.low ? .82 : 1 }); if (big || Math.random() < .4) snd.play('grunt', { gain: .5, pan, rate: 1.05 - foe.info.stats.Power * .2 });
  world.trauma = Math.min(1, world.trauma + (big ? .5 : .24)); stop = Math.max(stop, big ? .11 : .045); world.grade.uniforms.hit.value = cfg.flash ? .15 : big ? .8 : .35; if (!p.low) world.spray(at, dir, big ? 22 : 8, big ? 1.2 : .8); world.excite(big ? .8 : .3); snd.excite(big ? .8 : .25);
  me.combo++; me.comboT = 1.5; if (r.counter) call('Counter', 'var(--amber)'); else if (me.combo >= 3) call(`${me.combo} hits`); if (big) snd.play('cheer', { gain: .3 });
  if (r.res === 'stagger') { call('He is hurt', 'var(--amber)'); snd.play('cheer', { gain: .55 }); }
  if (r.res === 'ko') { slow = .22; me.arm.l && (me.arm.l.done = true); after(.9, () => { slow = 1; }); after(1.05, () => { snd.play('fall', { gain: 1 }); world.trauma = .6; world.swing = .16; }); snd.play('cheer', { gain: .9 }); world.excite(1.6); snd.excite(1.4); after(2.6, () => finish(true)); }
}
const env = { get canAttack() { return !me.down; }, windup(n, t) { snd.play('grunt', { gain: .16, rate: 1.15 }); after(Math.max(0, t - .13), () => foe.st === 'attack' && snd.play('whoosh', { gain: .55, rate: .9 })); },
  strike(n, power) {
    if (me.down) return; const left = n === 'hook' || n === 'jab', d = { jab: .045, cross: .085, hook: .095, uppercut: .11 }[n] * (.6 + power * .7) * (.75 + cfg.diff * .25), q = n === 'hook' ? 1 : n === 'cross' ? -.45 : .2;
    if (Math.abs(me.lean) > .5) { foe.wait = .9; me.wind = Math.min(1, me.wind + .12); return call('Slipped'); }
    if (me.block) { me.hp -= d * .14; me.wind = Math.max(0, me.wind - d * .9); snd.play('block', { gain: 1 }); world.trauma = Math.min(1, world.trauma + .28); world.punch(.6, q * .5, .8); return end(); }
    me.hp -= d; me.combo = 0; me.hurt = Math.min(1, .45 + d * 5); me.daze = Math.min(1, me.daze + d * 4.2); snd.play(d > .07 ? 'heavy' : 'hit', { gain: 1, rate: .85, wet: .15 }); snd.daze(clamp(d * 7, .3, .85)); world.trauma = Math.min(1, world.trauma + .3 + d * 3); world.punch(n === 'uppercut' ? 5 : 2.2, q * 5.5, 2.4); stop = Math.max(stop, .05); world.grade.uniforms.hit.value = cfg.flash ? .2 : 1; world.excite(.6); snd.excite(.5); teach('guard', mode === 'cam' ? 'Raise both fists in front of your face to block.' : 'Hold Space to block.'); end();
  } };
function end() { if (me.hp > 0 || me.down) return; me.hp = 0; me.down = .001; slow = .45; after(.5, () => { slow = 1; snd.play('fall', { gain: 1, rate: .9 }); world.trauma = .9; }); foe.st = 'win'; foe.queue = []; after(.9, () => foe.play('victory', .4)); snd.play('cheer', { gain: .8 }); world.excite(1.5); after(3, () => finish(false)); }
function finish(w) { won = w; endT = 0; setState('end'); snd.play('bell', { gain: .7 }); snd.daze(0); $('endTitle').textContent = w ? 'He is out' : 'You are down'; $('endText').textContent = w ? `${foe.info.name} does not get up. You had ${Math.round(me.hp * 100)}% left.` : `${foe.info.name} had ${Math.round(foe.hp * 100)}% left.`; $('endHint').textContent = `${confirmHint()} to ${story ? 'go on' : 'go back to the men'}.`; }

const KEY = { KeyJ: ['l', 'straight'], KeyK: ['r', 'straight'], KeyU: ['l', 'hook'], KeyI: ['r', 'hook'], KeyN: ['l', 'uppercut'], KeyM: ['r', 'uppercut'] };
addEventListener('keydown', e => { if (e.repeat || $('opts').open) return; keys.add(e.code); if (e.code === 'Space' && state === 'fight') e.preventDefault(); if (e.code === 'ArrowRight') swipe(1); if (e.code === 'ArrowLeft') swipe(-1); if (e.code === 'Escape' && mode && state !== 'fight') openMode(); if (e.code === 'Enter' && state === 'scene' && !sc.ask && lineT > .25 && e.target === document.body) return advance(); const k = KEY[e.code]; if (k) punch({ side: k[0], kind: k[1], power: .55 + Math.random() * .3, low: keys.has('KeyS') && k[1] !== 'uppercut' }); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => keys.clear()); $('view').addEventListener('pointermove', e => { if (e.buttons && state === 'inspect') { turn += e.movementX * .008; look = clamp(look - e.movementY * .004, 0, 1); } });
$('cam').onclick = () => begin('cam'); $('keys').onclick = () => begin('keys'); $('gear').onclick = () => $('opts').showModal(); $('close').onclick = () => $('opts').close(); $('recal').onclick = () => { $('opts').close(); tip('Hold your guard still.', 2); after(1.5, () => { if (ges.calibrate()) tip('Guard set.', 2); }); };
function applyCfg() { snd.volume(cfg.vol); world.shake = cfg.shake; localStorage.setItem('fc', JSON.stringify(cfg)); } ges.tune(hand?.lim, cfg.sens); $('sens').value = cfg.sens; $('sens').oninput = e => { cfg.sens = +e.target.value; ges.tune(hand?.lim, cfg.sens); applyCfg(); }; $('trainAgain').onclick = practise; $('trainQuit').onclick = openMode;
for (const k of ['vol', 'shake', 'diff']) { $(k).value = cfg[k]; $(k).oninput = e => { cfg[k] = +e.target.value; applyCfg(); }; } $('flash').checked = cfg.flash; $('flash').onchange = e => { cfg.flash = e.target.checked; applyCfg(); };

const O = { l: { pos: null }, r: { pos: null } };
function poseArms(dt, t) {
  for (const s of ['l', 'r']) {
    const sg = s === 'l' ? -1 : 1, h = ges[s], live = mode === 'cam' && h.seen && h.base, br = Math.sin(t * 2.1 + sg) * .006, G = V(sg * .15, -.185 + br, s === 'l' ? -.44 : -.38), blk = me.block ? 1 : 0;
    if (live) G.add(V((h.p.x - h.base.x) * .95, (h.p.y - h.base.y) * .95, -(h.base.d - h.p.d) * 1.1)); else if (blk) G.set(sg * .085, -.06, -.33); G.x = clamp(G.x, -.5, .5); G.y = clamp(G.y, -.5, .16); G.z = clamp(G.z, -.72, -.24);
    const o = O[s]; o.pos = o.pos ? o.pos.lerp(G, 1 - Math.exp(-dt * (live ? 32 : 13))) : G; let P = o.pos.clone(), k = 0, a = me.arm[s], dir = V(-sg * .22, .72, -.62), palm = V(-sg, -.05, .15);
    if (a) { a.t += dt; const T = a.T; k = a.t < T ? (a.t / T) ** .75 : a.t < T + .05 ? 1 : 1 - THREE.MathUtils.smoothstep(a.t, T + .05, T + .27); const w = (a.low ? foe.body : foe.head).clone(); world.cam.worldToLocal(w); const hit = w.multiplyScalar((w.length() - .13) / w.length());
      const mid = a.kind === 'hook' ? V(sg * .46, .02, -.42) : a.kind === 'uppercut' ? V(sg * .10, -.42, -.42) : P.clone().lerp(hit, .5), A = P.clone().multiplyScalar((1 - k) ** 2).addScaledVector(mid, 2 * k * (1 - k)).addScaledVector(hit, k * k); P = A; if (a.kind === 'uppercut') { dir.set(0, 1, -.35); palm.set(0, .1, 1); } else { dir.set(a.kind === 'hook' ? -sg * .8 : -sg * .06, 0, -1); palm.set(0, -1, 0); }
      if (!a.done && a.t >= T) { a.done = true; land(a); } if (a.t > T + .28) me.arm[s] = null; }
    const q = me.next[s]; if (q) { q.t -= dt; if (q.t <= 0) me.next[s] = null; else if (!me.arm[s]) { me.next[s] = null; punch(q.e); } }
    arms.pose(s, { pos: P, dir, palm, tracked: live ? h.world : null, curl: live ? h.curl : [1, 1, 1, 1], fist: live ? h.fist : 1, strike: k, hook: a?.kind === 'hook' }, dt);
  }
}
let last = performance.now();
function frame(now) { const real = Math.min(.05, (now - last) / 1000); last = now; step(real); world.render(real); }
function step(real) {
  let dt = real * slow; if (stop > 0) { stop -= real; dt = real * .04; } const t = world.t;
  for (const l of [...later]) if ((l.t -= real) <= 0) { later.splice(later.indexOf(l), 1); l.f(); }
  if (tipT > 0 && (tipT -= real) <= 0) $('tip').textContent = '';
  if (foe) {
    const hold = mode === 'cam' ? ges.ready >= 1 : keys.has('Enter');
    if (state === 'menu' || state === 'load') { turn = -.5 + Math.sin(t * .2) * .2; foe.root.rotation.y = turn; eye.lerp(V(1.0 - Math.sin(t * .13) * .15, 1.52, .55), .02); world.rig.position.copy(eye); world.rig.lookAt(-.62, 1.42, -.62); world.rig.rotateY(Math.PI); }
    if (state === 'mode' || state === 'scene') {
      lineT += real; const down = foe.st === 'ko', T = foe.top, k = lineT * .012; if (!down) { turn += ((state === 'mode' ? -.35 : 0) - turn) * real * 2; foe.root.rotation.y = turn; } foe.root.position.copy(foe.pos);
      const S = down ? { e: V(.55 - k, 1.35, .62), a: foe.head.clone().add(V(.1, .12, .1)) } : { wide: { e: V(.75 - k * 2, 1.45, 1.75), a: V(.05, 1.22, -.62) }, side: { e: V(-1.15 + k * 2, 1.5, .35), a: V(.1, 1.35, -.62) }, face: { e: V(.16, T - .16, .22 - k), a: V(0, T - .17, -.62) }, low: { e: V(.5, .9, .4), a: V(0, 1.2, -.62) } }[state === 'mode' ? 'wide' : shot];
      if (state === 'mode') { S.e.x = -.55; S.a.x = -.5; } if (lineT < real * 1.5 && state === 'scene') eye.copy(S.e); else eye.lerp(S.e, 1 - Math.exp(-real * 3)); world.rig.position.copy(eye); world.rig.lookAt(S.a); world.rig.rotateY(Math.PI);
      if (!hold) nextReady = true; holdT = hold && nextReady && lineT > .5 ? holdT + real : 0; const need = state === 'mode' || sc?.ask ? .8 : .35, b = state === 'mode' ? 'hold3' : 'hold4'; bar($(b), mode === 'cam' || state === 'mode' || sc?.ask ? holdT / need : 0);
      if (holdT > need) { holdT = 0; nextReady = false; if (state === 'mode') chooseMode(); else if (sc.ask) decide(); else if (mode === 'cam') advance(); }
    }
    if (state === 'inspect') {
      const h = ges.l.seen !== ges.r.seen ? (ges.l.seen ? ges.l : ges.r) : null; if (mode === 'cam' && h && h.fist < .45) { spin += clamp(h.v.x, -1, 1) * real * 9; look += (clamp((.62 - h.sy) * 2.4, 0, 1) - look) * real * 4; } if (keys.has('KeyA')) spin -= real * 8; if (keys.has('KeyD')) spin += real * 8; if (keys.has('KeyW')) look = Math.min(1, look + real); if (keys.has('KeyS')) look = Math.max(0, look - real);
      spin *= Math.exp(-real * 4); turn += spin * real; foe.root.rotation.y = turn; const T = foe.top, e = V(-.52 + look * .20, T * .78 + look * T * .15, 1.55 - look * 1.35); eye.lerp(e, 1 - Math.exp(-real * 4)); world.rig.position.copy(eye); world.rig.rotation.set(-.12 + look * .06, .02, 0);
      if (!hold) nextReady = true; holdT = hold && nextReady ? holdT + real : 0; bar($('hold'), mode === 'cam' ? ges.ready * .4 + holdT : holdT / .8); if (holdT > (mode === 'cam' ? .6 : .8)) fight();
    }
    if (state === 'practice') { foe.root.position.copy(foe.pos); foe.root.rotation.y = 0; eye.lerp(V(0, Math.min(1.74, foe.top - .13), .58), 1 - Math.exp(-real * 5)); world.rig.position.copy(eye); world.rig.rotation.set(-.075, 0, 0); }
    if (state === 'fight' || state === 'end') {
      const want = mode === 'cam' ? ges.lean : (keys.has('KeyD') ? 1 : 0) - (keys.has('KeyA') ? 1 : 0); me.lean += (want - me.lean) * (1 - Math.exp(-real * 13)); me.block = !me.arm.l && !me.arm.r && (mode === 'cam' ? ges.block : keys.has('Space'));
      if (state === 'fight') { me.wind = Math.min(1, me.wind + dt * (me.block ? .10 : .17)); if ((me.comboT -= dt) < 0) me.combo = 0; foe.think(dt, env); foe.u.sweat.value = Math.min(1, foe.u.sweat.value + dt * .012); if (me.hp < .3 && !me.down && t > (me.beat ?? 0)) { me.beat = t + .85; snd.play('heart', { gain: .8, vary: 0, wet: 0 }); } }
      if (me.down) me.down = Math.min(1, me.down + dt * 1.25); const f = me.down ** 2, lunge = Math.max(...['l', 'r'].map(s => me.arm[s] ? Math.sin(clamp(me.arm[s].t / (me.arm[s].T + .2), 0, 1) * Math.PI) : 0)), top = Math.min(1.74, foe.top - .13), e = V(me.lean * .34 * (1 - f) + f * .3, (top + Math.sin(t * 2.1) * .006 - Math.abs(me.lean) * .11) * (1 - f) + .16 * f, .58 - lunge * .13 + f * .75); eye.lerp(e, 1 - Math.exp(-real * 18)); world.rig.position.copy(eye); world.rig.rotation.set(-.075 + f * .42, me.lean * .16, -me.lean * .11 + f * 1.15); arms.root.visible = f < .5;
      me.hurt *= Math.exp(-real * 2.2); me.daze *= Math.exp(-real * 1.1); if (me.daze < .25 && !me.down) snd.daze(0); world.grade.uniforms.daze.value = Math.max(me.daze * .55, f * .9); $('hurt').style.opacity = Math.max(me.hurt * (cfg.flash ? .3 : .85), me.hp < .3 ? .32 + Math.sin(t * 7) * .06 : 0); bar($('foeHp'), foe.hp); $('foeHp').previousElementSibling.style.transform = `scaleX(${foe.hp})`; bar($('myHp'), me.hp); $('myHp').previousElementSibling.style.transform = `scaleX(${me.hp})`; bar($('myWind'), me.wind);
      if (state === 'end') { endT += real; $('black').style.opacity = won ? .35 : .55; holdT = hold && endT > 1.2 ? holdT + real : 0; bar($('hold2'), holdT / .8); if (holdT > .8 && story) { afterStoryFight(); } else if (holdT > .8) { arms.root.visible = false; me.down = 0; me.lean = 0; $('black').style.opacity = $('hurt').style.opacity = 0; world.grade.uniforms.daze.value = 0; slow = 1; pick(idx + (won ? 1 : 0)); setState('inspect'); } }
    }
    foe.update(dt, t); world.rig.updateMatrixWorld(true); if (arms?.root.visible) poseArms(dt, t);
  }
  world.move(dt, real);
}
load().catch(e => { $('status').textContent = `The game did not load: ${e.message}`; console.error(e); });
world.r.setAnimationLoop(frame);
if (import.meta.env.DEV) window.__game = { asCam() { mode = 'cam'; openMode(); }, practise, get prac() { return prac; }, get opt() { return opt; }, save, get sc() { return sc; }, get story() { return story; }, advance, openMode, chooseMode, swipe, decide, world, get foe() { return foe; }, me, ges, begin, fight, pick, punch, step, onHands, snd, get arms() { return arms; }, get state() { return state; }, look: v => { look = v; }, turn: v => { turn = v; } };
