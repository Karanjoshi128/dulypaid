import bpy, sys, math
from mathutils import Matrix, Vector, Euler

args = sys.argv[sys.argv.index("--") + 1:]
glb, outdir = args[0], args[1]
only = set(args[2:])
R = math.radians

for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)
bpy.ops.import_scene.gltf(filepath=glb)
sc = bpy.context.scene

try:
    sc.render.engine = "CYCLES"
except Exception as e:
    print("no cycles", e)
print("ENGINE", sc.render.engine)
if sc.render.engine == "CYCLES":
    sc.cycles.samples = 128
    sc.cycles.use_denoising = True
    sc.cycles.device = "CPU"
sc.render.film_transparent = True
sc.render.resolution_x = sc.render.resolution_y = 900
sc.render.image_settings.file_format = "PNG"
sc.render.image_settings.color_mode = "RGBA"
sc.view_settings.view_transform = "Standard"

# World: warm, low ambient so the forms read.
w = bpy.data.worlds.new("w"); sc.world = w; w.use_nodes = True
bg = [n for n in w.node_tree.nodes if n.type == "BACKGROUND"][0]
bg.inputs[0].default_value = (1.0, 0.93, 0.84, 1); bg.inputs[1].default_value = 0.55

def light(name, loc, power, size, color=(1, 0.97, 0.92)):
    d = bpy.data.lights.new(name, "AREA"); d.energy = power; d.size = size; d.color = color
    o = bpy.data.objects.new(name, d); sc.collection.objects.link(o); o.location = loc
    o.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
light("key", (-4.5, -5.5, 6.5), 900, 6)
light("fill", (6, -4, 1.5), 260, 6, (0.92, 0.95, 1))
light("rim", (2.5, 6, 5), 500, 4)

# Materials: a soft toy finish.
for m in bpy.data.materials:
    if not m.use_nodes: continue
    p = next((n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not p: continue
    base = m.name.split(".")[0]
    rough = {"gold": 0.28, "ink": 0.35, "white": 0.25, "paper": 0.6, "cell": 0.55, "blush": 0.6}.get(base, 0.42)
    p.inputs["Roughness"].default_value = rough
    if base == "gold": p.inputs["Metallic"].default_value = 0.2
    else: p.inputs["Metallic"].default_value = 0.0
    for key in ("Coat Weight", "Clearcoat"):
        if key in p.inputs and base in ("pink", "teal", "mari", "lilac", "gold", "ink"):
            p.inputs[key].default_value = 0.35

meshes = [o for o in bpy.data.objects if o.type == "MESH"]
for o in meshes:
    o.data.shade_smooth()
    try: o.data.set_sharp_from_angle(angle=R(38))
    except Exception: pass
    wn = o.modifiers.new("wn", "WEIGHTED_NORMAL"); wn.mode = "FACE_AREA"; wn.weight = 100; wn.keep_sharp = True
orig = {o.name: o.matrix_world.copy() for o in meshes}

cam_d = bpy.data.cameras.new("cam"); cam_d.lens = 70
cam = bpy.data.objects.new("cam", cam_d); sc.collection.objects.link(cam); sc.camera = cam

# name: (prefix, pitch back, yaw, roll)
POSES = {
    "tile-a": ("tile", 16, -24, 7),
    "tile-b": ("tile", 14, 26, -8),
    "coin": ("coin", 8, -32, 5),
    "chat": ("chat", 14, 22, -5),
    "calendar": ("cal", 12, -22, 3),
    "invoice": ("inv", 12, 24, -6),
}
for name, (pre, pitch, yaw, roll) in POSES.items():
    if only and name not in only: continue
    grp = [o for o in meshes if o.name.startswith(pre + "_")]
    for o in meshes:
        o.hide_render = o not in grp
        o.matrix_world = orig[o.name]
    pts = [orig[o.name] @ Vector(c) for o in grp for c in o.bound_box]
    c = sum(pts, Vector()) / len(pts)
    rot = Euler((R(90 - pitch), R(roll), R(yaw)), "XYZ").to_matrix().to_4x4()
    M = rot @ Matrix.Translation(-c)
    for o in grp: o.matrix_world = M @ orig[o.name]
    bpy.context.view_layer.update()
    vs = [o.matrix_world @ v.co for o in grp for v in o.data.vertices]
    lo = Vector((min(v.x for v in vs), min(v.y for v in vs), min(v.z for v in vs)))
    hi = Vector((max(v.x for v in vs), max(v.y for v in vs), max(v.z for v in vs)))
    mid = (lo + hi) / 2
    for o in grp: o.matrix_world = Matrix.Translation(-mid) @ o.matrix_world
    bpy.context.view_layer.update()
    rad = max((o.matrix_world @ v.co).length for o in grp for v in o.data.vertices)
    fov = 2 * math.atan(18 / cam_d.lens)
    dist = rad / math.sin(fov / 2) * 1.04
    dirv = Vector((0, -1, 0.14)).normalized()
    cam.location = dirv * dist
    cam.rotation_euler = (-dirv).to_track_quat("-Z", "Y").to_euler()
    sc.render.filepath = f"{outdir}/{name}.png"
    bpy.ops.render.render(write_still=True)
    print("RENDERED", name)
