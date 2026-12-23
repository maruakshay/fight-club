"""Pose solver and fight moves. Every move is a list of key poses. The solver bakes them to bones.
Axes of a pose: side (+ = fighter's left), fwd (+ = toward opponent), up. Units: metres for a 1.75 m person."""
import math
from mathutils import Vector, Matrix, Quaternion

FPS = 30
V = lambda s, f, u: Vector((s, -f, u))          # fighter faces -Y in Blender
rad = math.radians
STANCE_YAW = -35

STANCE = dict(
    pos=(0, 0, -.075), py=-30, pp=4, pr=0, cy=STANCE_YAW, cp=10, cr=0,
    hy=0, hp=10, hr=0,
    lf=(.13, .24, 0), lfy=-15, lfh=0, rf=(-.15, -.22, 0), rfy=-50, rfh=14,
    lh=(.13, .37, .02), rh=(-.09, .23, .0), lw=0, rw=0,       # w: 0 = follows chest, 1 = world position
    lp=(-1, 0, -.35), rp=(1, 0, -.35),                         # palm normals
    le=(.55, -.25, -1), re=(-.55, -.25, -1),                   # elbow directions
    lc=1, rc=1,                                                # finger curl
)
RELAX = dict(STANCE, pos=(0, 0, -.012), py=0, pp=0, cy=0, cp=2, hp=0, lf=(.12, .02, 0), rf=(-.12, .0, 0), lfy=12, rfy=-12, rfh=0,
             lh=(.27, .06, -.62), rh=(-.27, .06, -.62), lp=(-1, 0, 0), rp=(1, 0, 0), le=(.6, -1, 0), re=(-.6, -1, 0), lc=.55, rc=.55, rel=1)

def K(t, ease='io', base=STANCE, **o): return (t, ease, dict(base, **o))
R = lambda t, ease='io', **o: K(t, ease, RELAX, **o)

GUARD_HI = dict(lh=(.075, .20, .10), rh=(-.075, .19, .10), le=(.25, .1, -1), re=(-.25, .1, -1), cp=17, hp=18)
CLIPS = {
 'idle': dict(loop=True, keys=[K(0), K(.4, pos=(.015, .01, -.10), lh=(.13, .36, .0), cp=12), K(.8, pos=(0, .015, -.072), lh=(.125, .39, .035), rh=(-.09, .24, .015)),
        K(1.2, pos=(-.02, 0, -.098), rh=(-.095, .22, -.01), cp=12), K(1.6)]),
 'inspect': dict(loop=True, keys=[R(0), R(1.6, cp=-1, pos=(.012, 0, -.01), lh=(.275, .05, -.61), rh=(-.275, .05, -.61), hy=6), R(3.2, hy=-7, hr=3, pos=(-.012, 0, -.012)),
        R(4.6, cp=-1, hp=6, lc=.95, rc=.95, hy=0), R(6)]),
 'jab': dict(hit=.30, hand='l', keys=[K(0), K(.16, lh=(.14, .28, .0), cy=-24, pos=(0, -.03, -.09)), K(.30, 'in', lh=(.0, .80, 1.52), lw=1, cy=-62, py=-42, cp=12, pos=(0, .11, -.10), lp=(-.1, 0, -1), le=(.5, 0, -1), rh=(-.06, .2, .05)),
        K(.36, lh=(.0, .80, 1.52), lw=1, cy=-62, py=-42, cp=12, pos=(0, .11, -.10), lp=(-.1, 0, -1), le=(.5, 0, -1), rh=(-.06, .2, .05)), K(.68)]),
 'cross': dict(hit=.40, hand='r', keys=[K(0), K(.22, cy=-52, py=-40, pos=(-.02, -.05, -.10), rh=(-.13, .15, -.02)), K(.40, 'in', rh=(.0, .86, 1.50), rw=1, cy=38, py=18, cp=16, pos=(.03, .16, -.12), rp=(.1, 0, -1), re=(-.5, 0, -1), rfy=5, rfh=42, lh=(.08, .22, .07)),
        K(.48, rh=(.0, .86, 1.49), rw=1, cy=38, py=18, cp=17, pos=(.03, .16, -.12), rp=(.1, 0, -1), re=(-.5, 0, -1), rfy=5, rfh=42, lh=(.08, .22, .07)), K(.92)]),
 'hook': dict(hit=.46, hand='l', keys=[K(0), K(.24, cy=2, py=-8, pos=(.05, -.02, -.12), lh=(.42, .22, -.05), le=(1, -.4, -.35)), K(.38, 'in', lh=(.40, .52, 1.48), lw=1, cy=-38, py=-30, pos=(.02, .05, -.11), lp=(0, -.5, -1), le=(1, .1, .1), lfh=20, rh=(-.06, .19, .05)),
        K(.46, 'lin', lh=(.02, .66, 1.50), lw=1, cy=-78, py=-60, pos=(0, .08, -.10), lp=(0, -.4, -1), le=(1, .2, .15), lfy=-55, lfh=30, rh=(-.06, .19, .05)),
        K(.56, 'out', lh=(-.20, .55, 1.48), lw=1, cy=-92, py=-66, pos=(0, .08, -.10), lp=(0, -.4, -1), le=(1, .2, .1), lfy=-60, lfh=30, rh=(-.06, .19, .05)), K(1.02)]),
 'uppercut': dict(hit=.48, hand='r', keys=[K(0), K(.28, cy=-58, py=-44, cr=-12, pos=(-.05, 0, -.20), rh=(-.20, .20, 1.02), rw=1, rp=(0, -.6, 1), re=(-.4, -1, -.4)),
        K(.48, 'in', rh=(.0, .56, 1.50), rw=1, cy=30, py=14, cp=0, pos=(.03, .12, -.05), rp=(0, -1, .1), re=(-.2, .2, -1), rfy=0, rfh=42, lh=(.09, .22, .06)),
        K(.58, 'out', rh=(.02, .50, 1.66), rw=1, cy=36, py=16, cp=-5, pos=(.03, .12, -.03), rp=(0, -1, .1), re=(-.2, .2, -1), rfy=0, rfh=44, lh=(.09, .22, .06)), K(1.05)]),
 'block': dict(loop=True, keys=[K(0, **GUARD_HI), K(.5, **dict(GUARD_HI, pos=(0, -.01, -.095))), K(1.0, **GUARD_HI)]),
 'block_hit': dict(keys=[K(0, **GUARD_HI), K(.07, 'out', **dict(GUARD_HI, pos=(0, -.09, -.11), cp=4, lh=(.07, .15, .09), rh=(-.07, .14, .09))), K(.38, **GUARD_HI)]),
 'hit_head': dict(keys=[K(0), K(.08, 'out', hp=-26, cp=-9, pos=(0, -.08, -.08), lh=(.17, .33, -.05), rh=(-.13, .22, -.07)), K(.20, hp=-14, cp=-6, pos=(0, -.10, -.10), lh=(.18, .32, -.07), rh=(-.14, .22, -.08)), K(.52)]),
 'hit_left': dict(keys=[K(0), K(.08, 'out', hy=48, hr=18, cy=-8, cr=10, pos=(.06, -.04, -.09), lh=(.20, .32, -.08), rh=(-.1, .24, -.06)), K(.24, hy=34, hr=14, cy=-14, cr=8, pos=(.07, -.05, -.11), lh=(.2, .31, -.09), rh=(-.1, .24, -.06)), K(.62)]),
 'hit_right': dict(keys=[K(0), K(.08, 'out', hy=-48, hr=-18, cy=-62, cr=-10, pos=(-.06, -.04, -.09), lh=(.16, .32, -.08), rh=(-.16, .24, -.08)), K(.24, hy=-34, hr=-14, cy=-55, cr=-8, pos=(-.07, -.05, -.11), lh=(.16, .32, -.08), rh=(-.16, .24, -.08)), K(.62)]),
 'hit_body': dict(keys=[K(0), K(.09, 'out', cp=36, pp=14, hp=30, pos=(0, -.13, -.14), lh=(.10, .24, -.22), rh=(-.08, .2, -.24)), K(.30, cp=32, pp=12, hp=16, pos=(0, -.12, -.16), lh=(.10, .25, -.22), rh=(-.08, .2, -.22)), K(.78)]),
 'slip': dict(keys=[K(0), K(.14, 'out', cr=-26, cp=20, hr=-14, pos=(-.10, 0, -.17), cy=-50), K(.32, cr=-25, cp=20, hr=-14, pos=(-.10, 0, -.17), cy=-50), K(.62)]),
 'stagger': dict(keys=[K(0), K(.12, 'out', hp=-30, hy=25, cp=-14, pos=(.03, -.16, -.10), lh=(.32, .30, -.22), rh=(-.30, .24, -.26), lc=.6, rc=.6), K(.45, hp=14, hy=-10, hr=14, cp=22, cr=9, pos=(.06, -.10, -.19), lh=(.28, .32, -.36), rh=(-.24, .30, -.34), lc=.5, rc=.5),
        K(.85, hp=22, hr=-14, cp=14, cr=-10, pos=(-.06, -.08, -.17), lh=(.24, .3, -.3), rh=(-.24, .26, -.3), lc=.5, rc=.5), K(1.25, hp=12, cp=16, pos=(0, -.02, -.11), lh=(.18, .3, -.12), rh=(-.14, .22, -.12)), K(1.6)]),
 'ko': dict(keys=[K(0), K(.10, 'out', hp=-42, hy=30, cp=-20, pos=(0, -.12, -.10), lh=(.35, .32, -.1), rh=(-.34, .3, -.12), lc=.5, rc=.5),
        K(.45, 'in', hp=-30, hy=22, pp=-28, cp=-38, py=-14, cy=-12, pos=(0, -.42, -.40), lh=(.46, .34, .0), rh=(-.46, .3, .0), lc=.3, rc=.3, rfh=20, lf=(.16, .22, 0), rf=(-.18, -.02, 0)),
        K(.78, 'in', hp=-72, hy=16, pp=-84, cp=-84, py=-4, cy=-2, pos=(0, -.62, -.84), lh=(.55, .14, .02), rh=(-.52, .16, -.04), lc=.3, rc=.3, lf=(.20, .17, 0), rf=(-.20, .10, .0), rfh=0, lfh=-20, rfy=-20),
        K(.88, 'out', hp=-64, hy=20, pp=-86, cp=-80, py=-2, cy=0, pos=(0, -.63, -.81), lh=(.55, .16, .04), rh=(-.52, .18, .0), lc=.3, rc=.3, lf=(.22, .20, .0), rf=(-.21, .12, 0), rfh=0, lfh=-30, rfy=-25),
        K(1.08, hp=-86, hy=30, pp=-88, cp=-88, py=0, cy=0, pos=(0, -.63, -.845), lh=(.55, -.08, -.05), rh=(-.52, -.08, -.12), lc=.35, rc=.35, lf=(.24, .22, .0), rf=(-.23, .10, .0), rfh=0, lfh=-45, rfy=-35, lfy=15),
        K(1.6, hp=-88, hy=38, pp=-88, cp=-88, py=0, cy=0, pos=(0, -.63, -.845), lh=(.55, -.10, -.06), rh=(-.52, -.10, -.13), lc=.4, rc=.4, lf=(.26, .24, .0), rf=(-.24, .10, .0), rfh=0, lfh=-50, rfy=-40, lfy=20)]),
 'victory': dict(loop=True, keys=[R(0, lh=(.40, .05, .52), rh=(-.40, .05, .52), le=(1, 0, -.3), re=(-1, 0, -.3), lp=(0, 1, 0), rp=(0, 1, 0), lc=1, rc=1, hp=-14),
        R(.5, lh=(.38, .08, .60), rh=(-.38, .08, .60), le=(1, 0, -.3), re=(-1, 0, -.3), lp=(0, 1, 0), rp=(0, 1, 0), lc=1, rc=1, hp=-20, cp=-6, pos=(0, .02, .0)),
        R(1.0, lh=(.40, .05, .52), rh=(-.40, .05, .52), le=(1, 0, -.3), re=(-1, 0, -.3), lp=(0, 1, 0), rp=(0, 1, 0), lc=1, rc=1, hp=-14)]),
 'cheer': dict(loop=True, keys=[R(0, rh=(-.28, .12, .42), re=(-1, 0, -.4), rp=(0, 1, 0), rc=1, cp=6), R(.35, rh=(-.24, .24, .20), re=(-1, 0, -.5), rp=(0, 1, 0), rc=1, cp=13, hp=6, pos=(0, .04, -.05)),
        R(.7, rh=(-.28, .10, .46), re=(-1, 0, -.4), rp=(0, 1, 0), rc=1, cp=0, hp=-6), R(1.05, rh=(-.25, .22, .24), re=(-1, 0, -.5), rp=(0, 1, 0), rc=1, cp=11, pos=(0, .03, -.04)), R(1.4, rh=(-.28, .12, .42), re=(-1, 0, -.4), rp=(0, 1, 0), rc=1, cp=6)]),
}
EASE = dict(io=lambda x: x*x*(3-2*x), lin=lambda x: x, out=lambda x: 1-(1-x)**3)
EASE['in'] = lambda x: x*x*(1.6-.6*x)

def sample(keys, t):
    if t <= keys[0][0]: return keys[0][2]
    for a, b in zip(keys, keys[1:]):
        if t <= b[0] + 1e-6:
            x = EASE[b[1]]((t-a[0])/(b[0]-a[0])); o = {}
            for k in STANCE:
                p, q = a[2][k], b[2][k]
                o[k] = tuple(i+(j-i)*x for i, j in zip(p, q)) if isinstance(p, tuple) else p+(q-p)*x
            o['_a'], o['_b'], o['_x'] = a[2], b[2], x
            return o
    return keys[-1][2]

def frame(d, up):
    d = d.normalized(); u = (up - d*up.dot(d))
    if u.length < 1e-4: u = d.orthogonal()
    u.normalize(); return Matrix((d, u, d.cross(u))).transposed()
def rotto(d0, u0, d1, u1): return frame(d1, u1) @ frame(d0, u0).transposed()
def eul(yaw, pitch, roll): return Matrix.Rotation(rad(pitch), 3, 'X') @ Matrix.Rotation(rad(roll), 3, 'Y') @ Matrix.Rotation(rad(yaw), 3, 'Z')
def slerp(A, B, x): return A.to_quaternion().slerp(B.to_quaternion(), x).to_matrix()

class Solver:
    def __init__(s, arm):
        s.arm = arm; s.B = {b.name: b for b in arm.data.bones}
        s.rest = {n: b.matrix_local.copy() for n, b in s.B.items()}
        s.h = {n: b.head_local.copy() for n, b in s.B.items()}
        s.order = [b.name for b in arm.data.bones]                # parents come first
        s.k = s.h['neck_01'].z / 1.46
        s.H = {}
        for S in 'lr':
            f = (s.h[f'middle_01_{S}'] - s.h[f'hand_{S}']).normalized()
            a = s.h[f'pinky_01_{S}'] - s.h[f'index_01_{S}']
            n = f.cross(a).normalized()
            if n.z > 0: n = -n
            s.H[S] = (f, n, a.normalized())
    def solve(s, p):
        k, h, rot, pos = s.k, s.h, {}, {}
        def child(n, R=None):                                      # follow the parent bone, or take an absolute rotation
            par = s.B[n].parent.name
            pos[n] = pos[par] + rot[par] @ (h[n] - h[par]); rot[n] = rot[par] if R is None else R
        I = Matrix.Identity(3)
        rot['Root'] = I; pos['Root'] = h['Root'].copy()
        P, C = eul(p['py'], p['pp'], p['pr']), eul(p['cy'], p['cp'], p['cr'])
        rot['pelvis'] = P; pos['pelvis'] = h['pelvis'] + V(*p['pos'])*k
        for i, n in enumerate(('spine_01', 'spine_02', 'spine_03')): child(n, slerp(P, C, (i+1)/3))
        HD = eul(p['hy'], p['hp'], p['hr']); child('neck_01', slerp(C, HD, .45)); child('head', HD)
        def hand_target(S, q):
            c = Vector(q[S+'h']); rel = pos['neck_01'] + eul(q['cy'] if q.get('rel') else (q['cy']-STANCE_YAW)*.3, q['cp'], q['cr']) @ (V(*c)*k)
            return V(*c)*k if q[S+'w'] > .5 else rel
        for S in 'lr':
            if '_a' in p:                                          # blend both spaces so a punch can leave the guard
                A = dict(p['_a'], cy=p['cy'], cp=p['cp'], cr=p['cr']); Bq = dict(p['_b'], cy=p['cy'], cp=p['cp'], cr=p['cr'])
                T = hand_target(S, A).lerp(hand_target(S, Bq), p['_x'])
            else: T = hand_target(S, p)
            cl, ua, la, ha = (f'{x}_{S}' for x in ('clavicle', 'upperarm', 'lowerarm', 'hand'))
            child(cl); sh = pos[cl] + rot[cl] @ (h[ua]-h[cl])
            d0 = rot[cl] @ (h[ua]-h[cl]); d1 = d0 + (T-sh).normalized()*d0.length*.32
            child(cl, d0.rotation_difference(d1).to_matrix() @ rot[cl])
            sh = pos[cl] + rot[cl] @ (h[ua]-h[cl])
            pole = V(*p[S+'e']); E, W = s.ik(sh, T, (h[la]-h[ua]).length, (h[ha]-h[la]).length, pole)
            back = Vector((0, 1, 0))
            child(ua, rotto(h[la]-h[ua], back, E-sh, pole))
            qe = rotto(h[ha]-h[la], back, W-E, pole)
            f, n, a = s.H[S]; qh = rotto(f, n, W-E, V(*p[S+'p']))
            child(la, slerp(qe, qh, .6)); child(ha, qh)
            c = p[S+'c']
            for fi, F in enumerate(('index', 'middle', 'ring', 'pinky')):
                for j, ang in ((1, 78), (2, 98), (3, 62)):
                    b = f'{F}_0{j}_{S}'; par = s.B[b].parent.name
                    d = (s.B[b].tail_local-s.B[b].head_local).normalized(); ax = d.cross(n).normalized()
                    child(b, rot[par] @ Matrix.Rotation(rad(ang*c), 3, ax))
            for j, (x, y, z) in ((1, (.76, .60, 0)), (2, (.62, .40, .66)), (3, (.12, .10, .97))):   # thumb closes over the fingers
                b = f'thumb_0{j}_{S}'; d = (s.B[b].tail_local-s.B[b].head_local).normalized(); aim = (f*x+n*y+a*z).normalized()
                child(b, qh @ slerp(Matrix.Identity(3), d.rotation_difference(aim).to_matrix(), c))
            th, ca, fo, ba = (f'{x}_{S}' for x in ('thigh', 'calf', 'foot', 'ball'))
            hip = pos['pelvis'] + P @ (h[th]-h['pelvis'])
            q = p[S+'f']; Fy = Matrix.Rotation(rad(p[S+'fy']), 3, 'Z'); heel = Matrix.Rotation(rad(p[S+'fh']), 3, 'X')
            ank0 = h[fo]; toe = h[ba]-h[fo]
            T = V(q[0], q[1], q[2])*k; T.z = ank0.z + q[2]*k
            T = T + Fy @ (toe - heel @ toe)                       # heel rises around the ball of the foot
            pole = Fy @ Vector((0, -1, 0)) + V(0, .5, .25 if p['pp'] < -40 else 0)
            Kn, An = s.ik(hip, T, (h[ca]-h[th]).length, (h[fo]-h[ca]).length, pole)
            fr = Vector((0, -1, 0))
            child(th, rotto(h[ca]-h[th], fr, Kn-hip, pole)); child(ca, rotto(h[fo]-h[ca], fr, An-Kn, pole))
            child(fo, Fy @ heel); child(ba, Fy)
        out = {}
        for n in s.order:
            M = Matrix.Translation(pos[n]) @ rot[n].to_4x4() @ Matrix.Translation(-h[n]) @ s.rest[n]
            par = s.B[n].parent
            out[n] = (s.rest[n].inverted() @ M) if not par else ((s.rest[par.name].inverted() @ s.rest[n]).inverted() @ s.M[par.name].inverted() @ M)
            s.M[n] = M
        return out
    M = {}
    @staticmethod
    def ik(a, t, l1, l2, pole):
        d = t-a; L = max(abs(l1-l2)+.01, min(d.length, (l1+l2)*.985)); d.normalize()
        x = (l1*l1-l2*l2+L*L)/(2*L); y = math.sqrt(max(0, l1*l1-x*x))
        p = pole - d*pole.dot(d); p.normalize()
        return a+d*x+p*y, a+d*L

def apply(arm, basis, fr=None):
    for n, m in basis.items():
        b = arm.pose.bones[n]; b.rotation_mode = 'QUATERNION'; q = m.to_quaternion()
        if fr is not None and b.get('_q'):
            if Quaternion(b['_q']).dot(q) < 0: q.negate()
        b['_q'] = tuple(q); b.rotation_quaternion = q; b.location = m.to_translation() if n == 'pelvis' else (0, 0, 0)
        if fr is not None:
            b.keyframe_insert('rotation_quaternion', frame=fr)
            if n == 'pelvis': b.keyframe_insert('location', frame=fr)

def bake(arm, names):
    import bpy
    s = Solver(arm); arm.animation_data_create()
    for n in names:
        c = CLIPS[n]; act = bpy.data.actions.new(n); act.use_fake_user = True; arm.animation_data.action = act
        for b in arm.pose.bones: b.pop('_q', None)
        N = round(c['keys'][-1][0]*FPS)
        for i in range(N+1): apply(arm, s.solve(sample(c['keys'], i/FPS)), i)
    for b in arm.pose.bones: b.pop('_q', None)
    return s
