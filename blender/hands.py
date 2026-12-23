"""First-person forearms and hands with cloth wraps. Two rigged arms in one file."""
import bpy, os, sys, math, bmesh, numpy as np
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
bpy.ops.wm.read_factory_settings(use_empty=True)
try: bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
except Exception as e: print(e)
D = ROOT+'/assets-src/data/skins/mindfront_aksel_skin/'
mc = TargetService.get_default_macro_info_dict(); mc.update(gender=1, age=.55, muscle=.85, weight=.55, height=.55, race=dict(asian=0, caucasian=1, african=0))
body = HumanService.create_human(macro_detail_dict=mc); arm = HumanService.add_builtin_rig(body, 'game_engine'); arm.name = 'hands'; body.name = 'arms'
TargetService.bake_targets(body)
for m in list(body.modifiers):
    if m.type == 'MASK':
        with bpy.context.temp_override(object=body, active_object=body): bpy.ops.object.modifier_apply(modifier=m.name)
B = arm.data.bones
def share(v, f): return sum(g.weight for g in v.groups if gi()[g.group] in B and f(gi()[g.group]))
_c = {}
def gi():
    k = len(body.vertex_groups)
    if k not in _c: _c[k] = {g.index: g.name for g in body.vertex_groups}
    return _c[k]
HAND = ('hand', 'index', 'middle', 'ring', 'pinky', 'thumb')
keep = {v.index for v in body.data.vertices if share(v, lambda n: n.split('_')[0] in HAND+('lowerarm', 'upperarm')) > .5}
bm = bmesh.new(); bm.from_mesh(body.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in keep], context='VERTS'); bm.to_mesh(body.data); bm.free()
arms_ = {g.index for g in body.vertex_groups if g.name.split('_')[0] in HAND+('lowerarm', 'upperarm')}   # other bones do not move in the game
for v in body.data.vertices:
    w = [(g.group, g.weight) for g in v.groups]; t = sum(b for a, b in w if a in arms_)
    for a, b in w: body.vertex_groups[a].add([v.index], b/t if a in arms_ else 0, 'REPLACE')
for g in [g for g in body.vertex_groups if g.index not in arms_]: body.vertex_groups.remove(g)
s = body.modifiers.new('s', 'SUBSURF'); s.levels = 1
with bpy.context.temp_override(object=body, active_object=body): bpy.ops.object.modifier_move_to_index(modifier='s', index=0); bpy.ops.object.modifier_apply(modifier='s')
# wraps: a shell over the knuckles, palm, wrist and lower forearm
bpy.ops.object.select_all(action='DESELECT'); body.select_set(True); bpy.context.view_layer.objects.active = body
wrap = body.copy(); wrap.data = body.data.copy(); wrap.name = 'wraps'; bpy.context.collection.objects.link(wrap)
def inwrap(v):
    S = 'l' if v.co.x > 0 else 'r'; e, w = B[f'lowerarm_{S}'].head_local, B[f'hand_{S}'].head_local; d = w-e; L = d.length; x = (v.co-e).dot(d)/L/L
    if x < .56: return False
    if share(v, lambda n: n in ('thumb_02_l', 'thumb_02_r', 'thumb_03_l', 'thumb_03_r')) > .3: return False
    if share(v, lambda n: '_02_' in n or '_03_' in n) > .25: return False
    return True
ok = {v.index for v in wrap.data.vertices if inwrap(v)}
bm = bmesh.new(); bm.from_mesh(wrap.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index not in ok], context='VERTS'); bm.normal_update(); uv = bm.loops.layers.uv.verify()
for f in bm.faces:
    S = 'l' if f.calc_center_median().x > 0 else 'r'; e, w = B[f'lowerarm_{S}'].head_local, B[f'hand_{S}'].head_local; d = (w-e).normalized(); a = d.orthogonal().normalized(); b = d.cross(a)
    A = []
    for l in f.loops:
        r = l.vert.co-w; A.append(math.atan2(r.dot(b), r.dot(a))/(2*math.pi))
    if max(A)-min(A) > .5: A = [x+1 if x < 0 else x for x in A]
    for l, x in zip(f.loops, A): l[uv].uv = (x*2, (l.vert.co-w).dot(d)*9+x*1.0)
off = {v: v.normal.copy() for v in bm.verts}
for v, n in off.items(): v.co += n*.0026
bm.to_mesh(wrap.data); bm.free()
def tex_wrap(n=1024):
    rng = np.random.default_rng(3); y, x = np.mgrid[0:n, 0:n]/n
    bands = 4; p = (y*bands) % 1.0; edge = np.exp(-(np.minimum(p, 1-p)/.045)**2)
    weave = np.sin(x*2*np.pi*170)*np.sin(y*2*np.pi*170)*.5
    def noise(k):
        g = rng.random((k, k)); xi = x*k; yi = y*k; a = xi.astype(int) % k; b = yi.astype(int) % k; fx = xi % 1; fy = yi % 1; fx = fx*fx*(3-2*fx); fy = fy*fy*(3-2*fy)
        return (g[b, a]*(1-fx)+g[b, (a+1) % k]*fx)*(1-fy)+(g[(b+1) % k, a]*(1-fx)+g[(b+1) % k, (a+1) % k]*fx)*fy
    N = noise(6)*.5+noise(14)*.3+noise(40)*.2
    h = p*.9-edge*.8+weave*.10+N*.25; dirt = np.clip((N-.48)*3, 0, 1)
    base = np.array([.70, .65, .56]); c = base[None, None]*(1-.55*edge[..., None])*(.86+.14*weave[..., None])*(1-dirt[..., None]*np.array([.35, .42, .5]))
    gx = np.roll(h, -1, 1)-np.roll(h, 1, 1); gy = np.roll(h, -1, 0)-np.roll(h, 1, 0); nn = np.dstack([-gx*3, -gy*3, np.ones_like(h)]); nn /= np.linalg.norm(nn, axis=2, keepdims=True)
    out = []
    for nm, a, dc in (('wrap_d', c, False), ('wrap_n', nn*.5+.5, True)):
        i = bpy.data.images.new(nm, n, n, is_data=dc); i.pixels.foreach_set(np.dstack([a, np.ones((n, n))]).astype(np.float32).ravel()); i.pack(); out.append(i)
    return out
def mat(o, nm, d, n, r):
    M = bpy.data.materials.new(nm); M.use_nodes = True; t = M.node_tree; b = t.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = r
    a = t.nodes.new('ShaderNodeTexImage'); a.image = d; t.links.new(a.outputs[0], b.inputs['Base Color']); c = t.nodes.new('ShaderNodeTexImage'); c.image = n; q = t.nodes.new('ShaderNodeNormalMap'); t.links.new(c.outputs[0], q.inputs['Color']); t.links.new(q.outputs[0], b.inputs['Normal'])
    o.data.materials.clear(); o.data.materials.append(M)
n = bpy.data.images.load(D+'Aksel_Skin_NRM.png'); n.colorspace_settings.name = 'Non-Color'
mat(body, 'handskin', bpy.data.images.load(D+'Aksel_Skin_diffuse.png'), n, .5); mat(wrap, 'wrap', *tex_wrap(), .92)
for i in bpy.data.images:
    if i.size[0] > 2048: i.scale(2048, 2048)
for o in (body, wrap):
    for p in o.data.polygons: p.use_smooth = True
    print(o.name, len(o.data.polygons))
bpy.ops.wm.save_as_mainfile(filepath=HERE+'/hands.blend')
bpy.ops.export_scene.gltf(filepath=ROOT+'/public/models/hands.glb', export_image_format='WEBP', export_image_quality=88, export_animations=False)
