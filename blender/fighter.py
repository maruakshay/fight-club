"""blender -b --python blender/fighter.py -- <name> [test]   Builds one fighter, saves .blend and .glb"""
import bpy, sys, os, json, math
from mathutils import Vector
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); sys.path.insert(0, HERE)
import poses
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.targetservice import TargetService
from bl_ext.user_default.mpfb.services.locationservice import LocationService
D = ROOT+'/assets-src/data/'; name = sys.argv[sys.argv.index('--')+1]; TEST = 'test' in sys.argv
sk = D+'skins/'
F = {
 'viktor': dict(macro=dict(age=.56, muscle=.86, weight=.62, height=.56, proportions=.72, race=(0, 1, 0)),
    t={'head/head-square': .7, 'chin/chin-width-incr': .5, 'chin/chin-prominent-incr': .4, 'nose/nose-hump-incr': .5, 'nose/nose-scale-horiz-incr': .4, 'eyebrows/eyebrows-trans-down': .5, 'neck/neck-scale-horiz-incr': .6, 'torso/torso-vshape-incr': .4},
    skin=(sk+'mindfront_aksel_skin/Aksel_Skin_diffuse.png', sk+'mindfront_aksel_skin/Aksel_Skin_NRM.png'),
    parts=['hair/short04/short04'], pants='clothes/cortu_cargo_pants/cortu_cargo_pants', shoes='clothes/shoes01/shoes01', ptint=(.9,.9,.9), eye='blue', hair=(.10, .062, .038)),
 'marcus': dict(macro=dict(age=.58, muscle=.95, weight=.70, height=.63, proportions=.78, race=(0, 0, 1)),
    t={'head/head-rectangular': .5, 'chin/chin-bones-incr': .5, 'eyebrows/eyebrows-trans-down': .5, 'neck/neck-scale-horiz-incr': .9, 'torso/torso-muscle-pectoral-incr': .5, 'torso/torso-vshape-incr': .5},
    skin=(sk+'mindfront_skin_male_african_middleage/skin_male_african_middleage.png', sk+'mindfront_skin_male_african_middleage/skin_male_african_middleage_NRM.png'),
    parts=[], ptint=(.42,.40,.36), pants='clothes/toigo_wool_pants/toigo_wool_pants', shoes='clothes/shoes02/shoes02', eye='brown', hair=(.012, .01, .009)),
 'ragnar': dict(macro=dict(age=.62, muscle=1.0, weight=.60, height=.60, proportions=.62, race=(0, 1, 0)),
    t={'head/head-oval': .4, 'cheek/l-cheek-bones-incr': .6, 'cheek/r-cheek-bones-incr': .6, 'nose/nose-scale-vert-incr': .4, 'eyebrows/eyebrows-trans-down': .6, 'eyebrows/eyebrows-angle-down': .4, 'neck/neck-scale-horiz-incr': .4, 'torso/torso-vshape-incr': .6},
    skin=(sk+'rehmanpolanski_skin_viking_tattoos/viking_male_diffuse.png', None),
    parts=['hair/short02/short02', 'clothes/rehmanpolanski_beard_viking/rehmanpolanski_beard_viking', 'clothes/rehmanpolanski_moustache_viking/rehmanpolanski_moustache_viking'], ptint=(.8,.75,.7), pants='clothes/cortu_cargo_pants/cortu_cargo_pants', shoes='clothes/shoes01/shoes01', eye='bluegreen', hair=(.26, .13, .06)),
 'danny': dict(macro=dict(age=.44, muscle=.66, weight=.46, height=.52, proportions=.6, race=(0, 1, 0)), t={'head/head-oval': .5, 'nose/nose-scale-vert-incr': .3, 'chin/chin-width-decr': .3},
    skin=(sk+'young_caucasian_male/young_lightskinned_male_diffuse.png', None), parts=['hair/short03/short03'], ptint=(.62, .62, .66), pants='clothes/toigo_wool_pants/toigo_wool_pants', shoes='clothes/shoes02/shoes02', eye='green', hair=(.12, .07, .04)),
 'kenji': dict(macro=dict(age=.60, muscle=.84, weight=.48, height=.50, proportions=.68, race=(1, 0, 0)), t={'head/head-square': .3, 'cheek/l-cheek-bones-incr': .5, 'cheek/r-cheek-bones-incr': .5, 'torso/torso-vshape-incr': .5},
    skin=(sk+'middleage_asian_male/middleage_lightskinned_male_diffuse2.png', None), parts=['hair/short01/short01'], ptint=(.16, .15, .17), pants='clothes/toigo_wool_pants/toigo_wool_pants', shoes='clothes/shoes02/shoes02', eye='brown', hair=(.03, .025, .022)),
 'sol': dict(macro=dict(age=.80, muscle=.88, weight=.68, height=.62, proportions=.6, race=(0, 1, 0)), t={'head/head-rectangular': .5, 'eyebrows/eyebrows-trans-down': .5, 'nose/nose-hump-incr': .5, 'chin/chin-prominent-incr': .4, 'neck/neck-scale-horiz-incr': .5},
    skin=(sk+'old_caucasian_male/old_lightskinned_male_diffuse.png', None), parts=[], suit='clothes/male_elegantsuit01/male_elegantsuit01', ptint=(.5, .48, .48), shoes='clothes/shoes01/shoes01', eye='blue', hair=(.35, .34, .33)),
}
def crowd(skin, suit, eye, hair, w): return dict(macro=dict(age=.55, muscle=.6, weight=w, height=.55, proportions=.5, race=(0, 1, 0)), t={}, skin=(sk+skin, None), parts=['hair/'+hair], suit='clothes/'+suit+'/'+suit, shoes='clothes/shoes02/shoes02', eye=eye, hair=(.05, .04, .03), ptint=(1, 1, 1))
F.update(crowd1=crowd('middleage_caucasian_male/middleage_lightskinned_male_diffuse.png', 'male_casualsuit02', 'brown', 'short01/short01', .55), crowd2=crowd('young_african_male/young_darkskinned_male_diffuse.png', 'male_casualsuit04', 'brown', 'short04/short04', .5), crowd3=crowd('middleage_asian_male/middleage_lightskinned_male_diffuse2.png', 'male_casualsuit06', 'brown', 'short03/short03', .7))
F = F[name]; CROWD = name.startswith('crowd'); SUIT = 'suit' in F; F.setdefault('pants', F.get('suit'))
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.scene.render.fps = poses.FPS
try: bpy.ops.preferences.addon_enable(module='bl_ext.user_default.mpfb')
except Exception as e: print('addon', e)
m = F['macro']; macro = TargetService.get_default_macro_info_dict(); macro.update({k: v for k, v in m.items() if k != 'race'}); macro['gender'] = 1.0
macro['race'] = dict(zip(('asian', 'caucasian', 'african'), m['race']))
body = HumanService.create_human(macro_detail_dict=macro); body.name = name
TD = LocationService.get_mpfb_data('targets')
for t, w in F['t'].items(): TargetService.load_target(body, f'{TD}/{t}.target.gz', weight=w)
arm = HumanService.add_builtin_rig(body, 'game_engine')
objs = {}
def add(rel, typ, sub=0):
    o = HumanService.add_mhclo_asset(D+rel+'.mhclo', body, asset_type=typ, subdiv_levels=0, material_type='MAKESKIN'); objs[o.name] = o
    if sub: o.modifiers.new('sub', 'SUBSURF').levels = sub
    return o
def image(p, data=False):
    i = bpy.data.images.load(p, check_existing=True)
    if data: i.colorspace_settings.name = 'Non-Color'
    return i
def mat(o, nm, diff, nrm=None, rough=.6, alpha=None, tint=None, col=None):
    M = bpy.data.materials.new(nm); M.use_nodes = True; n = M.node_tree; b = n.nodes['Principled BSDF']; b.inputs['Roughness'].default_value = rough
    if diff:
        t = n.nodes.new('ShaderNodeTexImage'); t.image = image(diff); out = t.outputs['Color']
        if tint:
            x = n.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs['Factor'].default_value = 1; x.inputs['B'].default_value = (*tint, 1); n.links.new(out, x.inputs['A']); out = x.outputs['Result']
        n.links.new(out, b.inputs['Base Color'])
        if alpha == 'mask':
            r = n.nodes.new('ShaderNodeMath'); r.operation = 'GREATER_THAN'; r.inputs[1].default_value = .4; n.links.new(t.outputs['Alpha'], r.inputs[0]); n.links.new(r.outputs[0], b.inputs['Alpha'])
        elif alpha: n.links.new(t.outputs['Alpha'], b.inputs['Alpha'])
    if col: b.inputs['Base Color'].default_value = (*col, 1)
    if nrm:
        t = n.nodes.new('ShaderNodeTexImage'); t.image = image(nrm, True); q = n.nodes.new('ShaderNodeNormalMap'); n.links.new(t.outputs['Color'], q.inputs['Color']); n.links.new(q.outputs[0], b.inputs['Normal'])
    o.data.materials.clear(); o.data.materials.append(M); return M
def tex(rel, pick):                       # find a texture of an asset
    d = D+os.path.dirname(rel); L = sorted(f for f in os.listdir(d) if f.lower().endswith('.png'))
    r = [f for f in L if any(p in f.lower() for p in pick)]; return d+'/'+r[0] if r else None
def diffuse(rel):
    d = D+os.path.dirname(rel); L = sorted(f for f in os.listdir(d) if f.lower().endswith('.png'))
    r = [f for f in L if 'diff' in f.lower()] or [f for f in L if 'norm' not in f.lower()]; return d+'/'+r[0]
eyes = add('eyes/high-poly/high-poly', 'Eyes'); mat(eyes, 'eyes', D+f"eyes/materials/{F['eye']}_eye.png", rough=.08, alpha='blend')
o = add('eyebrows/eyebrow001/eyebrow001', 'Eyebrows'); mat(o, 'brow', D+'eyebrows/eyebrow001/eyebrow001.png', alpha='blend', tint=[min(1, c*2.2) for c in F['hair']])
o = add('eyelashes/eyelashes01/eyelashes01', 'Eyelashes'); mat(o, 'lash', D+'eyelashes/eyelashes01/eyelashes01.png', alpha='blend')
o = add('teeth/teeth_base/teeth_base', 'Teeth'); mat(o, 'teeth', D+'teeth/teeth_base/teeth.png', rough=.3)
for p in F['parts']:
    o = add(p, 'Hair' if p.startswith('hair') else 'Clothes'); mat(o, 'hair_'+os.path.basename(p), diffuse(p), rough=.62, alpha='mask')
pants = add(F['pants'], 'Clothes', 0 if SUIT else 1); mat(pants, 'pants', diffuse(F['pants']), tex(F['pants'], ['norm']), .86, tint=F['ptint'])
shoes = add(F['shoes'], 'Clothes'); mat(shoes, 'shoes', diffuse(F['shoes']), tex(F['shoes'], ['norm']), .6, tint=(.28,.24,.22))
mat(body, 'skin', *F['skin'], rough=.52)
TargetService.bake_targets(body)
for ob in [body, *objs.values()]:
    bpy.context.view_layer.objects.active = ob
    for md in list(ob.modifiers):
        if md.type in ('MASK', 'SUBSURF'):
            with bpy.context.temp_override(object=ob, active_object=ob): bpy.ops.object.modifier_apply(modifier=md.name)
    for p in ob.data.polygons: p.use_smooth = True
# remove the skin that the trousers hide, so it cannot show through
import bmesh
zs = [v.co.z for v in pants.data.vertices]; lo, hi = min(zs)+.05, max(zs)-.09
low = {g.index for g in body.vertex_groups if g.name.split('_')[0] in ('thigh', 'calf', 'pelvis')}
bones = {g.index for g in body.vertex_groups if g.name in arm.data.bones}
def hid(v):
    w = [(g.weight, g.group) for g in v.groups if g.group in bones]
    return lo < v.co.z < hi and w and sum(a for a, g in w if g in low) > .5*sum(a for a, g in w)
kill = {v.index for v in body.data.vertices if hid(v)} if not SUIT else set()
if not SUIT:                                 # pull the skin in under the waistband
    top = max(zs)
    for v in body.data.vertices:
        w = sum(g.weight for g in v.groups if body.vertex_groups[g.group].name.split('_')[0] in ('pelvis', 'spine', 'thigh'))
        if w > .5: v.co -= v.normal*.009*max(0, 1-max(0, v.co.z-(top-.035))/.03)
bm = bmesh.new(); bm.from_mesh(body.data); bmesh.ops.delete(bm, geom=[v for v in bm.verts if v.index in kill], context='VERTS'); bm.to_mesh(body.data); bm.free()
hgt = max(v.co.z for v in body.data.vertices); print('HEIGHT', hgt, 'TRIS', {o.name: sum(len(p.vertices)-2 for p in o.data.polygons) for o in [body, *objs.values()]})
S = poses.Solver(arm)
def studio():
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x = 480; sc.render.resolution_y = 640; sc.eevee.taa_render_samples = 16
    w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.03, .035, .045, 1)
    for loc, e, sz, c in (((1.2, -1.6, 3), 110, .5, (1, .82, .6)), ((-2.5, 1.5, 2), 90, 1, (.5, .7, 1)), ((-2, -3, 1.5), 25, 2, (1, .9, .8))):
        l = bpy.data.lights.new('l', 'AREA'); l.energy = e; l.size = sz; l.color = c; ob = bpy.data.objects.new('l', l); sc.collection.objects.link(ob); ob.location = loc; ob.rotation_euler = (Vector((0, 0, 1.2))-Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    c = bpy.data.cameras.new('c'); co = bpy.data.objects.new('c', c); sc.collection.objects.link(co); sc.camera = co; return sc, co
def shot(sc, co, frm, at, lens, out):
    co.location = frm; co.data.lens = lens; co.rotation_euler = (Vector(at)-Vector(frm)).to_track_quat('-Z', 'Y').to_euler(); sc.render.filepath = out; bpy.ops.render.render(write_still=True)
if TEST:
    sc, co = studio(); P = HERE+'/previews/'+name
    poses.apply(arm, S.solve(poses.RELAX)); shot(sc, co, (.25, -.75, hgt-.08), (0, 0, hgt-.12), 60, P+'_face.png'); shot(sc, co, (.6, -3.2, 1.3), (0, 0, .92), 50, P+'_body.png')
    poses.apply(arm, S.solve(poses.STANCE)); shot(sc, co, (.5, -2.6, 1.5), (0, 0, 1.0), 50, P+'_stance.png')
    sys.exit()
arm.name = name
poses.bake(arm, ['cheer', 'inspect'] if CROWD else list(poses.CLIPS))
arm.animation_data.action = bpy.data.actions['inspect' if CROWD else 'idle']
for im in bpy.data.images:
    p_ = bpy.path.abspath(im.filepath); lim = 512 if CROWD else 2048 if '/skins/' in p_ else 256 if '/teeth/' in p_ else 1024
    if im.size[0] > lim: im.scale(lim, int(im.size[1]*lim/im.size[0]))
if CROWD:
    for n_, o_ in list(objs.items()):
        if any(q in n_ for q in ('teeth', 'eyelash', 'eyebrow')): bpy.data.objects.remove(o_); objs.pop(n_)
    for o_ in [body, *objs.values()]:
        md = o_.modifiers.new('dec', 'DECIMATE'); md.ratio = .3 if o_ is body else .6
        with bpy.context.temp_override(object=o_, active_object=o_):
            bpy.ops.object.modifier_move_to_index(modifier='dec', index=0); bpy.ops.object.modifier_apply(modifier='dec')
bpy.ops.wm.save_as_mainfile(filepath=f'{HERE}/{name}.blend')
bpy.ops.object.select_all(action='DESELECT')
for ob in [arm, body, *objs.values()]: ob.hide_set(False); ob.select_set(True)
bpy.ops.export_scene.gltf(filepath=f'{ROOT}/public/models/{name}.glb', use_selection=True, export_image_format='WEBP', export_image_quality=86, export_animation_mode='ACTIONS', export_force_sampling=False, export_yup=True, export_skins=True, export_morph=False, export_extras=False)
meta = {n: dict(dur=c['keys'][-1][0], hit=c.get('hit'), hand=c.get('hand'), loop=bool(c.get('loop'))) for n, c in poses.CLIPS.items()}
CROWD or json.dump(meta, open(ROOT+'/public/models/clips.json', 'w'), indent=1); print('EXPORTED', name)

if 'sheet' in sys.argv:
    sc, co = studio(); sc.render.resolution_x = 220; sc.render.resolution_y = 260; sc.eevee.taa_render_samples = 4; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.15, .16, .18, 1)
    os.makedirs('/tmp/claude-501/sheet', exist_ok=True); i = 0
    for n, c in poses.CLIPS.items():
        arm.animation_data.action = bpy.data.actions[n]; T = [k[0] for k in c['keys']]; T = [T[1], c.get('hit') or T[len(T)//2], T[-2]] if n != 'ko' else [.45, .78, 1.6]
        for t in T:
            sc.frame_set(round(t*30)); shot(sc, co, (1.7, -2.6, 1.35) if n != 'ko' else (2.8, -1.8, 1.7), (0, -.15, .98) if n != 'ko' else (0, .3, .5), 42, f'/tmp/claude-501/sheet/{i:03d}.png'); i += 1
