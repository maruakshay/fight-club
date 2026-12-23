"""Underground basement: room, lamp, and training equipment."""
import bpy, os, math, random, bmesh
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE); T = ROOT+'/assets-src/textures/'
bpy.ops.wm.read_factory_settings(use_empty=True); random.seed(4); C = bpy.context
def pbr(nm, t, size, tint=None, lim=2048):
    M = bpy.data.materials.new(nm); M.use_nodes = True; n = M.node_tree; b = n.nodes['Principled BSDF']; M['size'] = size
    def im(k, d):
        i = bpy.data.images.load(f'{T}{t}_{k}.jpg', check_existing=True)
        if d: i.colorspace_settings.name = 'Non-Color'
        if i.size[0] > lim: i.scale(lim, lim)
        x = n.nodes.new('ShaderNodeTexImage'); x.image = i; return x.outputs['Color']
    c = im('diff', 0)
    if tint:
        x = n.nodes.new('ShaderNodeMix'); x.data_type = 'RGBA'; x.blend_type = 'MULTIPLY'; x.inputs['Factor'].default_value = 1; x.inputs['B'].default_value = (*tint, 1); n.links.new(c, x.inputs['A']); c = x.outputs['Result']
    n.links.new(c, b.inputs['Base Color']); s = n.nodes.new('ShaderNodeSeparateColor'); n.links.new(im('arm', 1), s.inputs[0]); n.links.new(s.outputs[1], b.inputs['Roughness']); n.links.new(s.outputs[2], b.inputs['Metallic'])
    q = n.nodes.new('ShaderNodeNormalMap'); n.links.new(im('nor', 1), q.inputs['Color']); n.links.new(q.outputs[0], b.inputs['Normal']); return M
def flat(nm, col, r, m=0, e=None):
    M = bpy.data.materials.new(nm); M.use_nodes = True; b = M.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = m; M['size'] = 1
    if e: b.inputs['Emission Color'].default_value = (*e, 1); b.inputs['Emission Strength'].default_value = 1
    return M
brick, floor, conc = pbr('brick', 'worn_brick_wall', 2.4), pbr('floor', 'concrete_floor_worn_001', 3.2), pbr('concrete', 'concrete_wall_006', 3)
rust, leather, wood = pbr('rust', 'rusty_metal_02', 1.2, lim=1024), pbr('leather', 'brown_leather', .9, (.55, .3, .25), 1024), pbr('wood', 'rough_wood', 1.3, lim=1024)
iron, rubber, bulb, exitm = flat('iron', (.05, .05, .055), .42, 1), flat('rubber', (.018, .018, .02), .85), flat('bulb', (1, .85, .6), .4, 0, (1, .72, .38)), flat('exit', (.5, .02, .01), .4, 0, (1, .06, .03))
groups = {}
def fin(M, group=None, smooth=False, bevel=0):
    o = C.object
    if bevel:
        m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = 2; bpy.ops.object.modifier_apply(modifier='b')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    me = o.data; me.materials.clear(); me.materials.append(M); uv = me.uv_layers.active or me.uv_layers.new(); k = 1/M['size']; r = random.random() if group is None and M not in (floor, brick, conc) else 0
    for p in me.polygons:
        a = max(range(3), key=lambda i: abs(p.normal[i])); p.use_smooth = smooth
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co; uv.data[li].uv = ((c.y if a == 0 else c.x)*k+r, (c.y if a == 2 else c.z)*k+r)
    groups.setdefault(group or 'static_'+M.name, []).append(o); return o
def box(c, s, M, g=None, rot=(0, 0, 0), bv=.012): bpy.ops.mesh.primitive_cube_add(size=1, location=c, rotation=rot); C.object.scale = s; return fin(M, g, False, bv)
def cyl(c, r, h, M, g=None, rot=(0, 0, 0), v=20, bv=0): bpy.ops.mesh.primitive_cylinder_add(radius=r, depth=h, location=c, rotation=rot, vertices=v); return fin(M, g, True, bv)
def tor(c, R, r, M, g=None, rot=(0, 0, 0), a=20, b=8): bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=c, rotation=rot, major_segments=a, minor_segments=b); return fin(M, g, True)
def plane(c, sx, sy, M, rot=(0, 0, 0), cuts=1): bpy.ops.mesh.primitive_plane_add(size=1, location=c, rotation=rot); C.object.scale = (sx, sy, 1); return fin(M)
def chain(x, y, z0, z1, g=None):
    n = int((z1-z0)/.042)
    for i in range(n): tor((x, y, z0+(i+.5)*(z1-z0)/n), .017, .0045, iron, g, (math.pi/2, 0, (i % 2)*math.pi/2), 8, 5); C.object.scale = (1, 1, 1)
W, D, H = 10, 10, 3.3; P = math.pi
plane((0, 0, 0), W, D, floor); plane((0, 0, H), W, D, conc, (P, 0, 0))
plane((0, D/2, H/2), W, H, brick, (P/2, 0, 0)); plane((0, -D/2, H/2), W, H, brick, (P/2, 0, P)); plane((-W/2, 0, H/2), D, H, brick, (P/2, 0, P/2)); plane((W/2, 0, H/2), D, H, brick, (P/2, 0, -P/2))
for x, y, sx, sy in ((0, D/2-.05, W, .1), (0, -D/2+.05, W, .1), (-W/2+.05, 0, .1, D), (W/2-.05, 0, .1, D)): box((x, y, .22), (sx, sy, .44), conc)
for y in (-3, 0, 3):                                          # steel ceiling beams
    if y == 0: y = .9
    box((0, y, H-.03), (W, .22, .03), rust); box((0, y, H-.15), (W, .03, .22), rust); box((0, y, H-.27), (W, .22, .03), rust)
for x in (-3.7, 3.7):
    for y in (3.1, -3.1): box((x, y, H/2), (.42, .42, H), conc, bv=.03); box((x, y, .5), (.46, .46, .05), rust); box((x, y, 1.5), (.46, .46, .05), rust)
for i, (z, r) in enumerate(((2.95, .06), (2.78, .035), (2.68, .035))):   # pipes
    cyl((0, D/2-.18, z), r, W, rust, rot=(0, P/2, 0)); cyl((-W/2+.18, 0, z), r, D, rust, rot=(P/2, 0, 0))
    for x in range(-4, 5, 2): cyl((x, D/2-.18, z), r*1.35, .06, iron, rot=(0, P/2, 0))
cyl((2.2, D/2-.2, 1.5), .06, 3, rust)
box((-1.7, D/2-.04, 1.06), (1.15, .12, 2.12), rust, bv=.02); box((-1.7, D/2-.11, 1.03), (.96, .05, 2.0), iron, bv=.01); cyl((-1.36, D/2-.17, 1.02), .015, .16, rust); box((-1.7, D/2-.1, 2.32), (.5, .07, .16), exitm)
# heavy bag, pivot at the ceiling
bx, by = -2.35, 2.0
cyl((bx, by, 1.32), .19, 1.12, leather, 'Bag', v=32, bv=.035); tor((bx, by, 1.80), .19, .012, iron, 'Bag', a=32); tor((bx, by, .84), .19, .012, iron, 'Bag', a=32)
for a in range(4):
    x, y = bx+.15*math.cos(a*P/2), by+.15*math.sin(a*P/2); d = Vector((bx, by, 2.25))-Vector((x, y, 1.87)); cyl((Vector((x, y, 1.87))+d/2)[:], .006, d.length, iron, 'Bag', d.to_track_quat('Z', 'Y').to_euler(), 6)
chain(bx, by, 2.25, H-.02, 'Bag')
# hanging lamp, pivot at the ceiling
bpy.ops.mesh.primitive_cone_add(radius1=.30, radius2=.055, depth=.20, location=(0, 0, 2.62), vertices=40, end_fill_type='NOTHING'); m = C.object.modifiers.new('s', 'SOLIDIFY'); m.thickness = .006; bpy.ops.object.modifier_apply(modifier='s'); fin(iron, 'Lamp', True)
cyl((0, 0, 2.75), .055, .09, iron, 'Lamp'); cyl((0, 0, 3.03), .008, .52, rubber, 'Lamp', v=8); bpy.ops.mesh.primitive_uv_sphere_add(radius=.052, location=(0, 0, 2.60), segments=20, ring_count=12); fin(bulb, 'Lamp', True)
# equipment
box((3.0, 1.9, .43), (.36, 1.25, .08), leather, bv=.03)
for y in (1.45, 2.35): box((3.0, y, .2), (.30, .06, .40), iron)
cyl((3.0, 2.5, .98), .014, 1.9, iron, rot=(0, P/2, 0))
for x in (2.62, 3.38): box((x, 2.55, .5), (.05, .05, 1.0), iron); box((x, 2.55, .03), (.08, .5, .05), iron)
for x in (2.2, 2.26, 3.74, 3.80): cyl((x, 2.5, .98), .21, .045, rubber, rot=(0, P/2, 0), v=36, bv=.008)
for i, (x, y, a) in enumerate(((2.1, 1.2, .4), (2.35, .95, 1.2), (3.9, .9, .1))):
    R = Matrix.Rotation(a, 3, 'Z'); cyl((x, y, .075), .015, .26, iron, rot=(0, P/2, a))
    for s in (-.10, .10): v = R @ Vector((s, 0, 0)); cyl((x+v.x, y+v.y, .075), .075, .07, rubber, rot=(0, P/2, a), v=12, bv=.008)
for i in range(4): tor((-3.75+.03*(i % 2), .8, .11+i*.20), .27, .105, rubber, a=36, b=14)
for x, y, r in ((-4.2, 2.1, .2), (-3.95, -1.0, 1.0), (4.3, -.6, .4)):
    cyl((x, y, .44), .29, .88, rust, v=32, bv=.012)
    for z in (.02, .3, .58, .87): tor((x, y, z), .292, .013, rust, a=32, b=6)
def crate(x, y, z, s, a):
    R = Matrix.Rotation(a, 3, 'Z')
    for i in range(5):
        for f in range(4):
            v = Matrix.Rotation(f*P/2, 3, 'Z') @ Vector((s/2, 0, 0)); v = R @ v; box((x+v.x, y+v.y, z+(i+.5)*s/5), (.022, s, s/5-.012), wood, rot=(0, 0, a+f*P/2), bv=.004)
        v = R @ Vector((0, (i-2)*s/5, 0)); box((x+v.x, y+v.y, z+s), (s, s/5-.012, .022), wood, rot=(0, 0, a), bv=.004)
crate(4.1, 3.9, 0, .8, .1); crate(4.2, 3.95, .82, .62, .5); crate(-4.2, 4.0, 0, .85, -.12); crate(1.2, 4.35, 0, .6, .3)
cyl((1.5, 2.9, .44), .17, .04, wood, bv=.008)
for a in range(3): cyl((1.5+.12*math.cos(a*2.1), 2.9+.12*math.sin(a*2.1), .21), .014, .43, iron, v=8)
bpy.ops.mesh.primitive_cone_add(radius1=.11, radius2=.15, depth=.27, location=(1.95, 3.0, .135), vertices=28); fin(rust, None, True)
for g, L in groups.items():
    bpy.ops.object.select_all(action='DESELECT'); [o.select_set(True) for o in L]; C.view_layer.objects.active = L[0]; bpy.ops.object.join(); o = C.object; o.name = o.data.name = g
    piv = dict(Bag=(bx, by, H), Lamp=(0, 0, H)).get(g)
    if piv: C.scene.cursor.location = piv; bpy.ops.object.origin_set(type='ORIGIN_CURSOR')
    print(g, len(o.data.polygons))
bpy.ops.wm.save_as_mainfile(filepath=HERE+'/arena.blend')
bpy.ops.export_scene.gltf(filepath=ROOT+'/public/models/arena.glb', export_image_format='WEBP', export_image_quality=80, export_animations=False)
