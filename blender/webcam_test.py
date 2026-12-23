"""Renders a fighter as a webcam would see him. Used to test hand tracking without a person.
blender -b blender/viktor.blend --python blender/webcam_test.py -- <outdir> <part> <parts>"""
import bpy, sys, os, json
from mathutils import Vector
out, part, parts = sys.argv[-3], int(sys.argv[-2]), int(sys.argv[-1]); os.makedirs(out, exist_ok=True)
sc = bpy.context.scene; arm = [o for o in bpy.data.objects if o.type == 'ARMATURE'][0]
sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x = 640; sc.render.resolution_y = 480; sc.eevee.taa_render_samples = 6; sc.render.image_settings.file_format = 'JPEG'; sc.view_settings.view_transform = 'Standard'
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.42, .44, .46, 1)
l = bpy.data.objects.new('l', bpy.data.lights.new('l', 'SUN')); l.data.energy = 2.2; l.rotation_euler = (.9, .3, 0); sc.collection.objects.link(l)
c = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(c); sc.camera = c; c.data.angle = 1.134; c.location = (0, -1.28, 1.50); c.rotation_euler = (Vector((0, 0, 1.44))-c.location).to_track_quat('-Z', 'Y').to_euler()
seq = [('idle', 48), ('jab', 20), ('idle', 14), ('cross', 28), ('idle', 14), ('hook', 31), ('idle', 14), ('uppercut', 32), ('idle', 14)]; i = 0; marks = []
for n, k in seq:
    marks.append([n, i])
    for f in range(k):
        if i % parts == part: arm.animation_data.action = bpy.data.actions[n]; sc.frame_set(f % 48); sc.render.filepath = f'{out}/{i:03d}.jpg'; bpy.ops.render.render(write_still=True)
        i += 1
if part == 0: json.dump(dict(n=i, marks=marks), open(out+'/seq.json', 'w'))
