// Opponent: animation, fight AI, damage marks on the skin.
import * as THREE from 'three';
export const ROSTER = [
  { id: 'danny', name: 'Danny', tag: 'The new kid', bio: 'Third week in the basement. Fast feet, light hands, and he forgets to cover his body.', stats: { Power: .35, Speed: .55, Chin: .35, Defence: .25 }, combos: [['jab'], ['jab', 'jab'], ['jab', 'cross']] },
  { id: 'viktor', name: 'Viktor', tag: 'The dock worker', bio: 'Heavy hands and an old cut over the left eye. He walks forward and loads up his right. Wait for it, then answer.', stats: { Power: .75, Speed: .5, Chin: .7, Defence: .4 }, combos: [['jab'], ['jab', 'cross'], ['cross'], ['hook'], ['jab', 'jab', 'cross']] },
  { id: 'ragnar', name: 'Ragnar', tag: 'The one who never sits', bio: 'Quick and hard to find. He slips straight punches and works in threes. Hooks catch him.', stats: { Power: .5, Speed: .85, Chin: .5, Defence: .7 }, combos: [['jab', 'jab'], ['jab', 'cross', 'hook'], ['hook', 'cross'], ['jab', 'uppercut'], ['jab']] },
  { id: 'kenji', name: 'Kenji', tag: 'The bookkeeper', bio: 'He lets you go first and answers every time. Change your punches, or he will read you.', stats: { Power: .6, Speed: .75, Chin: .55, Defence: .8 }, combos: [['cross'], ['jab', 'hook'], ['cross', 'hook'], ['jab', 'jab', 'uppercut']] },
  { id: 'marcus', name: 'Marcus', tag: 'Nobody has put him down', bio: 'The biggest man in the room. He covers well and hits through guards. Take the body first.', stats: { Power: .95, Speed: .6, Chin: .95, Defence: .65 }, combos: [['cross'], ['jab', 'cross', 'uppercut'], ['hook', 'hook'], ['jab', 'hook'], ['uppercut']] },
  { id: 'sol', name: 'Sol', tag: 'The landlord', bio: 'He owns the building. Old, patient, and he has seen every punch you know.', stats: { Power: .9, Speed: .7, Chin: .85, Defence: .75 }, combos: [['jab', 'cross', 'hook'], ['uppercut', 'hook'], ['cross', 'uppercut'], ['jab', 'jab', 'cross'], ['hook']] },
];
const V = (x, y, z) => new THREE.Vector3(x, y, z), rnd = (a, b) => a + Math.random() * (b - a);
export class Fighter {
  constructor(gltf, info, clips) {
    this.info = info; this.clips = clips; this.root = gltf.scene; this.mx = new THREE.AnimationMixer(this.root); this.act = {}; for (const c of gltf.animations) { const a = this.act[c.name] = this.mx.clipAction(c); if (!clips[c.name]?.loop) { a.setLoop(THREE.LoopOnce); a.clampWhenFinished = true; } }
    this.bone = {}; this.u = { sweat: { value: 0 }, bruise: { value: new Float32Array(6) } };
    this.root.traverse(o => { if (o.isBone) this.bone[o.name] = o; if (!o.isMesh) return; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; const m = o.material, n = m.name;
      if (/hair|brow|lash/.test(n)) { m.transparent = false; m.alphaTest = /hair/.test(n) ? .22 : .3; m.alphaToCoverage = true; m.depthWrite = true; m.side = THREE.DoubleSide; if (/lash/.test(n)) o.castShadow = false; } if (n === 'eyes') { m.transparent = false; m.alphaTest = .5; m.roughness = .06; m.envMapIntensity = 2; }
      if (n === 'skin') { m.roughness = .56; this.skin(o, m); } });
    this.hp = 1; this.st = 'idle'; this.t = 0; this.hurt = 0; this.play(this.cur = 'inspect', 0); this.home = V(0, 0, -.62); this.pos = this.home.clone(); this.root.position.copy(this.pos); this.head = V(); this.body = V(); this.snap = new THREE.Vector2(); this.sv = new THREE.Vector2();
  }
  skin(o, m) {                                                 // red marks and sweat, placed on the rest-pose face and ribs
    o.geometry.computeBoundingBox(); const h = o.geometry.boundingBox.max.y, z = o.geometry.boundingBox.max.z, P = [[.034, h - .105], [-.034, h - .105], [.0, h - .185], [.045, h - .15], [.10, h * .66], [-.10, h * .66]].map(([x, y]) => new THREE.Vector2(x, y));
    this.top = h; m.onBeforeCompile = s => { s.uniforms.uSweat = this.u.sweat; s.uniforms.uB = this.u.bruise; s.uniforms.uP = { value: P }; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vR;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvR=position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vR;uniform float uSweat;uniform float uB[6];uniform vec2 uP[6];float hh(vec3 p){return fract(sin(dot(floor(p),vec3(12.9,78.2,37.7)))*43758.5);}float nz(vec3 p){vec3 f=fract(p);f=f*f*(3.-2.*f);float a=0.;for(int i=0;i<8;i++){vec3 c=vec3(i&1,(i>>1)&1,(i>>2)&1);vec3 w=mix(1.-f,f,c);a+=hh(p+c)*w.x*w.y*w.z;}return a;}`)
        .replace('#include <map_fragment>', `#include <map_fragment>\nfloat bn=nz(vR*70.)*.6+nz(vR*170.)*.4;float br=0.;for(int i=0;i<6;i++){float R=i<4?.030:.085;if(vR.z>0.)br+=uB[i]*smoothstep(R*1.5,R*.2,distance(vR.xy,uP[i])+(bn-.5)*R*.9);}br=min(br,1.);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.80,.30,.29),br*.8);`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nfloat dw=nz(vR*240.);roughnessFactor=mix(roughnessFactor,mix(.20,.46,dw),uSweat*.85);`)
        .replace('#include <opaque_fragment>', `float wrap=pow(1.-saturate(dot(normal,normalize(vViewPosition))),3.);outgoingLight+=diffuseColor.rgb*vec3(1.,.32,.2)*wrap*.05;\n#include <opaque_fragment>`); };
  }
  play(n, fade = .12, speed = 1) { const a = this.act[n], b = this.act[this.cur]; a.reset(); a.timeScale = speed; a.setEffectiveWeight(1); a.play(); if (b && b !== a && fade) a.crossFadeFrom(b, fade, false); else if (b && b !== a) b.stop(); if (b === a && fade) a.fadeIn(.04); this.cur = n; this.speed = speed; this.t = 0; }
  start(diff) { this.diff = diff; const s = this.info.stats; this.hp = 1; this.poise = 0; this.st = 'idle'; this.wait = 1.6; this.queue = []; this.read = 0; this.u.sweat.value = .15; this.snap.set(0, 0); this.sv.set(0, 0); this.push = 0; this.play('idle', .4); this.pace = (.8 + s.Speed * .42) * diff; }
  get open() { return this.st === 'attack' && !this.struck || this.st === 'recover' || this.st === 'stagger'; }
  think(dt, env) {                                              // env: { player state, onStrike }
    this.t += dt; const len = this.clips[this.cur].dur / this.speed, s = this.info.stats;
    if (this.st === 'idle') { this.wait -= dt; if (this.wait <= 0 && env.canAttack) { this.queue = [...this.info.combos[Math.random() * this.info.combos.length | 0]]; if (this.hp < .35 && Math.random() < .5) this.queue.push('hook'); this.attack(env); } }
    else if (this.st === 'attack') { const h = this.clips[this.cur].hit / this.speed; if (!this.struck && this.t >= h) { this.struck = true; env.strike(this.cur, s.Power); } if (this.t > h + .16 && this.queue.length) this.attack(env); else if (this.t > h + .10 && !this.queue.length) this.st = 'recover'; }
    else if (this.st === 'recover') { if (this.t >= len) this.rest(); }
    else if (this.st === 'block') { if (this.t > .75) this.rest(); }
    else if (this.st !== 'ko' && this.st !== 'win' && this.t >= len) this.rest(this.st === 'hit' || this.st === 'slip');
    this.heat = Math.max(0, (this.heat ?? 0) - dt * .8);
  }
  rest(answer) { this.st = 'idle'; this.play('idle', .18); this.wait = (answer ? rnd(.05, .5) : rnd(.45, 1.4)) / this.pace * (this.hp < .35 ? .7 : 1); }
  attack(env) { const n = this.queue.shift(); this.st = 'attack'; this.struck = false; const chained = this.cur !== 'idle'; this.play(n, chained ? .10 : .12, this.pace * (n === 'jab' ? 1 : .88)); env.windup(n, this.clips[n].hit / this.speed); }
  // The player's punch arrives. Returns what happened.
  take(p, stamina) {
    const s = this.info.stats; if (this.st === 'ko') return { res: 'miss' };
    const free = this.st === 'idle' || this.st === 'block', repeat = this.lastKind === p.kind + p.side ? .22 : 0; this.lastKind = p.kind + p.side; this.read = Math.max(0, this.read - .1) + repeat * .5; const def = s.Defence * .55 * this.diff + this.read;
    if (free && !p.sure) { if (this.st === 'block' && !p.low && Math.random() < .85 || Math.random() < def * .62) { this.st = 'block'; this.play('block_hit', .05); return { res: 'block', dmg: this.lose(.008 * p.power) }; } if (p.kind === 'straight' && !p.low && Math.random() < def * .5) { this.st = 'slip'; this.play('slip', .06, 1.2); return { res: 'miss' }; } }
    this.heat = (this.heat ?? 0) + 1; const armour = this.heat > 2.6 && this.st !== 'stagger';           // after a few hits he stops flinching and fights back
    const counter = this.open, base = { straight: p.side === "l" ? .020 : .029, hook: .035, uppercut: .040 }[p.kind], chin = 1.25 - s.Chin * .5; let d = base * (.55 + p.power * .75) * (.45 + stamina * .55) * chin * (counter ? 1.5 : 1) * (p.low ? .8 : 1); const heavy = d > .038 || counter && p.power > .5;
    this.lose(d); this.poise += d * (p.low ? 1.35 : 1); const q = p.side === 'l' ? 1 : -1; this.sv.add(new THREE.Vector2(p.kind === 'uppercut' ? -14 : -5, p.kind === 'hook' ? -q * 15 : -q * 4).multiplyScalar(p.low ? .15 : .5 + p.power));
    const B = this.u.bruise.value, i = p.low ? (p.side === 'l' ? 5 : 4) : p.kind === 'uppercut' ? 2 : p.side === 'l' ? 1 : p.kind === 'hook' ? 3 : 0; B[i] = Math.min(1, B[i] + d * 5.5);
    if (this.hp <= 0) { this.st = 'ko'; this.play('ko', .05, 1); return { res: 'ko', dmg: d, heavy: true, counter }; }
    if (this.poise > .24) { this.poise = 0; this.st = 'stagger'; this.queue = []; this.play('stagger', .05, 1); return { res: 'stagger', dmg: d, heavy: true, counter }; }
    if (armour || this.st === 'attack' && !this.struck && !heavy) return { res: 'hit', dmg: d, counter };             // light punches do not stop his attack
    this.queue = []; if (this.st !== 'stagger') { this.st = 'hit'; this.play(p.low ? 'hit_body' : p.kind === 'hook' ? (p.side === 'l' ? 'hit_right' : 'hit_left') : 'hit_head', .035, heavy ? .95 : 1.35); } return { res: 'hit', dmg: d, heavy, counter };
  }
  lose(d) { this.hp = Math.max(0, this.hp - d); this.push = Math.min(.16, (this.push ?? 0) + d * 1.2); return d; }
  update(dt, t) {
    this.mx.update(dt); this.poise = Math.max(0, (this.poise ?? 0) - dt * .035);
    if (this.st !== 'show') { const a = this.st === 'attack' ? { jab: .16, cross: .10, hook: .26, uppercut: .30 }[this.cur] : 0, side = this.st === 'ko' ? this.pos.x : Math.sin(t * .43) * .13 + Math.sin(t * .97) * .06; this.push = (this.push ?? 0) * Math.exp(-dt * 3.5); const z = this.home.z + a - this.push + (this.st === 'idle' ? Math.sin(t * .7) * .06 : 0); this.pos.x += (side - this.pos.x) * Math.min(1, dt * 3); if (this.st !== 'ko') this.pos.z += (z - this.pos.z) * Math.min(1, dt * 11); this.root.position.copy(this.pos); this.root.rotation.y = Math.atan2(-this.pos.x, .8 - this.pos.z) * .9; }
    this.sv.addScaledVector(this.snap, -dt * 210); this.sv.multiplyScalar(Math.exp(-dt * 14)); this.snap.addScaledVector(this.sv, dt); this.root.updateMatrixWorld(true);
    const h = this.bone.head; if (this.snap.lengthSq() > 1e-5) { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(this.snap.x, this.snap.y, 0)), pw = h.parent.getWorldQuaternion(new THREE.Quaternion()), hw = h.getWorldQuaternion(new THREE.Quaternion()); h.quaternion.copy(pw.invert().multiply(q).multiply(hw)); h.updateMatrixWorld(true); }
    h.getWorldPosition(this.head); this.head.y += .07; this.head.z += .08; this.bone.spine_02.getWorldPosition(this.body); this.body.z += .13;
  }
}
