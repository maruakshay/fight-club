// Renderer, basement light, crowd, particles, and the camera image treatment.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
const LAMP = 3.3, KEY = 8.5, V = (x, y, z) => new THREE.Vector3(x, y, z);
export class World {
  constructor(canvas) {
    const r = this.r = new THREE.WebGLRenderer({ canvas, powerPreference: 'high-performance' }); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap; r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.05;
    const s = this.scene = new THREE.Scene(); s.background = new THREE.Color(0x030303); s.fog = new THREE.FogExp2(0x0b0a09, .055);
    this.cam = new THREE.PerspectiveCamera(66, 1, .02, 40); this.rig = new THREE.Group(); this.rig.add(this.cam); s.add(this.rig);
    const k = this.key = new THREE.SpotLight(0xffc48c, KEY, 9, 1.05, .6, 1); k.castShadow = true; k.shadow.mapSize.set(2048, 2048); k.shadow.bias = -.0004; k.shadow.normalBias = .018; k.shadow.camera.near = .3; k.shadow.radius = 3; k.shadow.focus = 1.08; s.add(k, k.target);
    this.fill = new THREE.PointLight(0xffb878, 4.5, 9, 1.3); s.add(this.fill);                 // light that the floor sends back
    const rim = new THREE.SpotLight(0x7fa6d8, 26, 12, .75, .8, 1.7); rim.position.set(2.6, 2.7, -4.2); rim.target.position.set(0, 1.1, -.4); s.add(rim, rim.target);
    const rim2 = new THREE.SpotLight(0xff7a45, 10, 11, .8, .9, 1.7); rim2.position.set(-3.4, 2.2, -3.2); rim2.target.position.set(0, 1.2, -.4); s.add(rim2, rim2.target);
    const ex = new THREE.PointLight(0xff2010, 3.5, 5, 1.8); ex.position.set(-1.7, 2.35, -4.5); s.add(ex);
    this.face = new THREE.PointLight(0xffd9b0, 1.3, 3, 1.4); this.face.position.set(.25, -.15, .1); this.cam.add(this.face);
    this.comp = new EffectComposer(r, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 })); this.comp.addPass(new RenderPass(s, this.cam)); this.bloom = new UnrealBloomPass(new THREE.Vector2(4, 4), .32, .6, .92); this.comp.addPass(this.bloom); this.comp.addPass(new OutputPass());
    this.grade = new ShaderPass({ uniforms: { tDiffuse: { value: null }, time: { value: 0 }, hit: { value: 0 }, daze: { value: 0 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform sampler2D tDiffuse;uniform float time,hit,daze;varying vec2 u;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}
      void main(){vec2 c=u-.5;float r=dot(c,c);vec2 o=c*(r*.006+hit*.022)+daze*.012*vec2(sin(time*2.1+u.y*4.),cos(time*1.7+u.x*3.));vec3 a=vec3(texture2D(tDiffuse,u-o).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u+o).b);
      if(daze>.01){vec3 b=vec3(0.);for(int i=0;i<8;i++){float t=float(i)*.785;b+=texture2D(tDiffuse,u+vec2(cos(t),sin(t))*daze*.013).rgb;}a=mix(a,b/8.,daze*.8);}
      float l=dot(a,vec3(.3,.59,.11));a=mix(vec3(l),a,.90-daze*.45);a*=mix(vec3(.93,.99,1.05),vec3(1.05,1.,.94),smoothstep(0.,.55,l));a*=1.-smoothstep(.10,.62,r)*.72;a+=(h(u*vec2(917.,613.)+fract(time)*7.)-.5)*.045*(1.-l*.6);gl_FragColor=vec4(a,1.);}` }); this.comp.addPass(this.grade);
    this.trauma = 0; this.shake = .8; this.t = 0; this.crowd = []; this.kick = V(0, 0, 0); this.kv = V(0, 0, 0); this.scale = Math.min(devicePixelRatio, 1.25); this.ms = 16; addEventListener('resize', () => this.size()); this.size();
  }
  size() { const w = innerWidth, h = innerHeight; this.cam.aspect = w / h; this.cam.updateProjectionMatrix(); this.r.setPixelRatio(this.scale); this.r.setSize(w, h, false); this.comp.setPixelRatio(this.scale); this.comp.setSize(w, h); this.bloom.setSize(w * this.scale / 2, h * this.scale / 2); }
  build(arena, crowds) {
    const s = this.scene; s.add(arena); arena.traverse(o => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = !/brick|floor/.test(o.name); if (o.material.name === 'bulb') { o.material.emissiveIntensity = 9; o.castShadow = false; } if (o.material.name === 'exit') o.material.emissiveIntensity = 3; for (const m of ['map', 'normalMap']) if (o.material[m]) o.material[m].anisotropy = 8; } if (o.name === 'Lamp') this.lamp = o; if (o.name === 'Bag') this.bag = o; });
    this.lamp?.traverse(o => { o.castShadow = false; });
    this.cone = new THREE.Mesh(new THREE.CylinderGeometry(.28, 2.15, 2.5, 48, 1, true), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { time: { value: 0 } }, vertexShader: 'varying vec3 n,e;varying float y;void main(){y=uv.y;vec4 p=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-p.xyz);gl_Position=projectionMatrix*p;}', fragmentShader: 'varying vec3 n,e;varying float y;uniform float time;void main(){float f=pow(clamp(abs(dot(n,e)),.001,1.),2.2);gl_FragColor=vec4(vec3(1.,.72,.42)*f*pow(clamp(y,.001,1.),1.7)*.075,1.);}' })); this.cone.position.y = -2.0; this.lamp?.add(this.cone);
    const N = 420, p = new Float32Array(N * 3), q = new Float32Array(N); for (let i = 0; i < N; i++) { const a = Math.random() * 6.283, R = Math.sqrt(Math.random()) * 2; p.set([Math.cos(a) * R, Math.random() * 2.6, Math.sin(a) * R], i * 3); q[i] = Math.random() * 6.28; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('q', new THREE.BufferAttribute(q, 1));
    this.dust = new THREE.Points(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { time: { value: 0 } }, vertexShader: 'attribute float q;uniform float time;varying float a;void main(){vec3 p=position;p.y=mod(p.y+time*.018*(1.+sin(q)),2.6);p.x+=sin(time*.21+q)*.16;p.z+=cos(time*.17+q*2.)*.16;a=(.35+.65*sin(time*.7+q*3.))*smoothstep(2.6,1.9,p.y);vec4 v=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp(5./-v.z,1.,6.);gl_Position=projectionMatrix*v;}', fragmentShader: 'varying float a;void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(vec3(1.,.8,.55)*smoothstep(.5,0.,d)*max(a,0.)*.34,1.);}' })); s.add(this.dust);
    this.drops = []; const dm = new THREE.InstancedMesh(new THREE.SphereGeometry(1, 6, 5), new THREE.MeshPhysicalMaterial({ color: 0xcfd6dc, roughness: .08, transparent: true, opacity: .6 }), 90); dm.frustumCulled = false; dm.count = 0; this.dropMesh = dm; s.add(dm);
    const spots = [[-1.9,-2.5],[-1.0,-3.0],[.0,-3.15],[.9,-2.9],[1.75,-2.6],[-2.75,-1.6],[2.55,-1.75],[-.5,-3.75],[1.35,-3.6],[-1.6,-3.7],[-3.1,-.5],[3.0,-.6],[2.4,-3.2]];
    spots.forEach(([x, z], i) => { const G = crowds[(i * 2 + (i >> 1)) % 3], o = SkeletonUtils.clone(G.scene); o.position.set(x, 0, z); o.rotation.y = Math.atan2(-x, -z - .2) + (Math.random() - .5) * .3; o.scale.setScalar(.94 + Math.random() * .1); o.traverse(m => { if (m.isSkinnedMesh) { m.receiveShadow = true; m.frustumCulled = false; m.material = m.material.clone(); m.material.color.setHSL(.07 + Math.random() * .06, /pants/.test(m.material.name) ? .35 : .1, /pants/.test(m.material.name) ? .22 + Math.random() * .3 : .62); if (/hair/.test(m.material.name)) m.material.alphaTest = .4; } }); s.add(o);
      const mx = new THREE.AnimationMixer(o), A = n => mx.clipAction(G.animations.find(c => c.name === n)), a = A('inspect'), b = A('cheer'); for (const c of [a, b]) { c.play(); c.time = Math.random() * 3; c.timeScale = .8 + Math.random() * .45; } b.setEffectiveWeight(0); this.crowd.push({ mx, a, b, w: 0, bias: Math.random(), want: 0 }); });
    this.move(0); const env = new THREE.PMREMGenerator(this.r), dark = this.dust.visible; this.dust.visible = false; const f = s.fog; s.fog = null; s.environment = env.fromScene(s, .02, .05, 30, { position: V(0, 1.4, .5) }).texture; s.environmentIntensity = 1.5; s.fog = f; this.dust.visible = dark; env.dispose();
  }
  excite(x) { this.hype = Math.max(this.hype ?? 0, x); }
  spray(pos, dir, n, sp = 1) { for (let i = 0; i < n && this.drops.length < 90; i++) this.drops.push({ p: pos.clone(), v: V((Math.random() - .5) * 1.6, Math.random() * 1.5 + .2, (Math.random() - .5) * 1.2).add(dir.clone().multiplyScalar(1.3 + Math.random() * 2)).multiplyScalar(sp), s: .0018 + Math.random() * .0042, t: .7 }); }
  punch(x, y, z) { this.kv.add(V(x, y, z)); }
  move(dt, real = dt) {
    this.t += real; const t = this.t, sw = .035 * Math.sin(t * 1.15) + (this.swing ?? 0) * Math.sin(t * 2.7); this.swing = (this.swing ?? 0) * Math.exp(-real * .5);
    if (this.lamp) { this.lamp.rotation.set(sw * .6, 0, sw); const d = V(0, -.72, 0).applyEuler(this.lamp.rotation); this.key.position.set(d.x, LAMP + d.y, d.z); this.key.target.position.set(d.x * 4, 0, d.z * 4 - .15); }
    const fl = Math.sin(t * 13) * Math.sin(t * 5.3) > .93 ? .72 : 1; this.key.intensity = KEY * fl; this.fill.position.set(0, .35, -.1);
    if (this.bag) this.bag.rotation.z = .02 * Math.sin(t * .9);
    this.hype = Math.max(0, (this.hype ?? 0) - real * .45); for (const c of this.crowd) { c.w += ((this.hype > c.bias * .6 + .08 ? 1 : 0) - c.w) * (1 - Math.exp(-real * 6)); c.b.setEffectiveWeight(c.w); c.a.setEffectiveWeight(1 - c.w); c.mx.update(real); }
    if (this.dust) this.dust.material.uniforms.time.value = t;
    if (this.dropMesh) { const m = new THREE.Matrix4(), q = new THREE.Quaternion(); this.drops = this.drops.filter(d => (d.t -= dt) > 0 && d.p.y > .003); this.drops.forEach((d, i) => { d.v.y -= 9.8 * dt; d.p.addScaledVector(d.v, dt); const k = d.v.length(); q.setFromUnitVectors(V(0, 1, 0), d.v.clone().normalize()); m.compose(d.p, q, V(d.s, d.s * (1 + k * .6), d.s)); this.dropMesh.setMatrixAt(i, m); }); this.dropMesh.count = this.drops.length; this.dropMesh.instanceMatrix.needsUpdate = true; }
    this.trauma = Math.max(0, this.trauma - real * 1.5); const k = this.trauma ** 2 * this.shake;
    this.kv.addScaledVector(this.kick, -real * 150); this.kv.multiplyScalar(Math.exp(-real * 13)); this.kick.addScaledVector(this.kv, real);
    const S = this.shake; this.cam.position.set(Math.sin(t * 51) * k * .02, Math.sin(t * 67) * k * .02, Math.max(0, this.kick.z) * .35 * S); this.cam.rotation.set((this.kick.x + Math.sin(t * 43) * k * .035) * S, (this.kick.y + Math.sin(t * 59) * k * .03) * S, (-this.kick.y * .5 + Math.sin(t * 37) * k * .045) * S);
    const u = this.grade.uniforms; u.time.value = t; u.hit.value *= Math.exp(-real * 9);
  }
  render(real) {
    this.ms += (real * 1000 - this.ms) * .04; if (!document.hidden && this.t > 6 && this.t > (this.nextQ ?? 0)) { this.nextQ = this.t + 3; if (this.ms > 19.5 && this.scale > .8) { this.scale = Math.max(.8, this.scale - .2); this.size(); } }   // lower the resolution if frames are slow
    this.comp.render();
  }
}
