// First-person arms: two-bone arm solver plus tracked hand rotation and finger curl.
import * as THREE from 'three';
const V = (x, y, z) => new THREE.Vector3(x, y, z), rad = Math.PI / 180;
const X = V(), Y = V(), Z = V();
function frame(d, u, out) { X.copy(d).normalize(); Y.copy(u).addScaledVector(X, -u.dot(X)); if (Y.lengthSq() < 1e-6) Y.set(X.y, X.z, X.x).cross(X); Y.normalize(); Z.crossVectors(X, Y); return out.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, Y, Z)); }
const qa = new THREE.Quaternion(), qb = new THREE.Quaternion();
const map = (d0, u0, d1, u1) => { frame(d0, u0, qa); frame(d1, u1, qb); return qb.clone().multiply(qa.invert()); };
export class Arms {
  constructor(gltf) {
    this.root = gltf.scene; this.root.updateMatrixWorld(true); this.b = {};
    this.root.traverse(o => { if (o.isBone) this.b[o.name] = { o, p: o.getWorldPosition(V()), q: o.getWorldQuaternion(new THREE.Quaternion()) }; if (o.isSkinnedMesh) { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = true; } });
    this.side = {}; for (const s of ['l', 'r']) {
      const g = n => this.b[`${n}_${s}`], f = g('middle_01').p.clone().sub(g('hand').p).normalize(), a = g('pinky_01').p.clone().sub(g('index_01').p).normalize(), n = f.clone().cross(a).normalize(); if (n.y > 0) n.negate();
      this.side[s] = { f, a, n, sign: s === 'l' ? -1 : 1, L1: g('lowerarm').p.distanceTo(g('upperarm').p), L2: g('hand').p.distanceTo(g('lowerarm').p), hq: null, curl: [1, 1, 1, 1], strike: 0 };
    }
  }
  // put a bone at an absolute rotation (delta from rest) and optional absolute position, in rig space
  set(name, dq, pos) {
    const b = this.b[name], par = this.b[b.o.parent.name]; b.w = dq.clone().multiply(b.q); b.dq = dq;
    const pw = par?.w ?? par?.q ?? new THREE.Quaternion(), pp = par?.wp ?? par?.p ?? V(); b.wp = pos ? pos.clone() : pp.clone().add(b.p.clone().sub(par.p).applyQuaternion(par.dq ?? new THREE.Quaternion()));
    const inv = pw.clone().invert(); b.o.quaternion.copy(inv).multiply(b.w); b.o.position.copy(b.wp).sub(pp).applyQuaternion(inv);
  }
  // o: { pos, dir, palm, tracked (world landmarks or null), curl[4], fist, strike 0..1, reach }
  pose(s, o, dt) {
    const S = this.side[s], sg = S.sign, sh = V(sg * .20, -.27 , .06 - o.strike * .22), T = o.pos.clone(), d = T.clone().sub(sh); const L = Math.min(d.length(), (S.L1 + S.L2) * .99); d.normalize(); T.copy(sh).addScaledVector(d, L);
    const x = (S.L1 ** 2 - S.L2 ** 2 + L * L) / (2 * L), y = Math.sqrt(Math.max(0, S.L1 ** 2 - x * x)), pole = V(sg * (o.hook ? 1 : .55), o.hook ? .1 : -1, .25), p = pole.clone().addScaledVector(d, -pole.dot(d)).normalize(), E = sh.clone().addScaledVector(d, x).addScaledVector(p, y), fore = T.clone().sub(E).normalize();
    let f = o.dir.clone().normalize(), n = o.palm.clone().normalize();
    if (o.tracked && o.strike < .3) {                                         // webcam axes to game axes
      const w = i => V(-o.tracked[i].x, -o.tracked[i].y, o.tracked[i].z), tf = w(9).sub(w(0)).normalize(), ta = w(17).sub(w(5)).normalize(), tn = tf.clone().cross(ta).normalize().multiplyScalar(Math.sign(S.f.clone().cross(S.a).dot(S.n))), k = .8 - o.fist * .45; f.lerp(tf, k).normalize(); n.lerp(tn, k).normalize();
    }
    const bend = f.angleTo(fore), lim = o.strike > .3 ? 8 * rad : 48 * rad; if (bend > lim) f.lerp(fore, 1 - lim / bend).normalize();
    let hq = map(S.f, S.n, f, n); S.hq = S.hq ? S.hq.slerp(hq, 1 - Math.exp(-dt * (o.strike > .1 ? 40 : 18))) : hq; hq = S.hq;
    const back = V(0, 0, -1), up = this.b[`upperarm_${s}`], lo = this.b[`lowerarm_${s}`], ha = this.b[`hand_${s}`];
    this.set(`upperarm_${s}`, map(lo.p.clone().sub(up.p), back, E.clone().sub(sh), pole), sh);
    const el = map(ha.p.clone().sub(lo.p), back, fore, pole), tw = map(ha.p.clone().sub(lo.p), S.n, fore, S.n.clone().applyQuaternion(hq)); this.set(`lowerarm_${s}`, el.slerp(tw, .6), E); this.set(`hand_${s}`, hq, T);
    ['index', 'middle', 'ring', 'pinky'].forEach((F, i) => {
      const want = Math.max(o.strike, o.curl[i]); S.curl[i] += (want - S.curl[i]) * (1 - Math.exp(-dt * 22)); let q = hq;
      [78, 98, 62].forEach((a, j) => { const nm = `${F}_0${j + 1}_${s}`, b = this.b[nm], nx = this.b[`${F}_0${j + 2}_${s}`], dir = nx ? nx.p.clone().sub(b.p) : b.p.clone().sub(this.b[`${F}_02_${s}`].p), ax = dir.normalize().cross(S.n).normalize(); q = q.clone().multiply(qa.setFromAxisAngle(ax, a * rad * S.curl[i])); this.set(nm, q); });
    });
    const c = S.curl[1]; [[.76, .60, 0], [.62, .40, .66], [.12, .10, .97]].forEach(([x, y, z], j) => {      // thumb closes over the fingers
      const nm = `thumb_0${j + 1}_${s}`, b = this.b[nm], nx = this.b[`thumb_0${j + 2}_${s}`], dir = (nx ? nx.p.clone().sub(b.p) : b.p.clone().sub(this.b[`thumb_02_${s}`].p)).normalize(), aim = S.f.clone().multiplyScalar(x).addScaledVector(S.n, y).addScaledVector(S.a, z).normalize();
      this.set(nm, hq.clone().multiply(new THREE.Quaternion().slerp(qa.setFromUnitVectors(dir, aim), c)));
    });
  }
}
