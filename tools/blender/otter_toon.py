"""Loutre 3D en rendu « cellulo » (dessin animé années 50) — Blender 5.2, lancé sans interface.

  blender -b --factory-startup --python tools/blender/otter_toon.py -- OUT_DIR [--frames 1,40,80] [--step 2]

Construit tout par script : modèle (formes rondes fusionnées), matières cellulo + contour encre (coque inversée),
squelette + poids, visage animable (yeux, pupilles, paupières, sourcils, bouche), animation « en 2 »,
rendu EEVEE sur fond transparent + JSON de la position des pieds à l'écran (pour l'ombre dans Remotion).
"""
import bpy, bmesh, math, sys, os, json
from mathutils import Vector, Matrix, Euler
from bpy_extras.object_utils import world_to_camera_view

argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = os.path.abspath(argv[0] if argv else 'out/blender')
FRAMES = None
STEP = 2
for i, a in enumerate(argv):
    if a == '--frames': FRAMES = [int(x) for x in argv[i + 1].split(',')]
    if a == '--step': STEP = int(argv[i + 1])
os.makedirs(OUT, exist_ok=True)

# ------------------------------------------------------------------ scène
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
sc.render.engine = 'BLENDER_EEVEE'
sc.render.resolution_x, sc.render.resolution_y = 1400, 1920  # plus large que l'écran : pas de bord visible au montage
sc.render.fps = 24
sc.frame_start, sc.frame_end = 1, 120
sc.render.film_transparent = True
sc.render.image_settings.file_format = 'PNG'
sc.render.image_settings.color_mode = 'RGBA'
try:
    sc.view_settings.view_transform = 'Standard'
except Exception as e:
    print('view_transform', e)
world = bpy.data.worlds.new('W'); sc.world = world
world.use_nodes = True
world.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
world.node_tree.nodes['Background'].inputs[1].default_value = 0.0


def link(o):
    sc.collection.objects.link(o)
    return o


# ------------------------------------------------------------------ matières
def toon(name, rgb, shadow=(0.58, 0.52, 0.68), thresh=0.42):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    diff = nt.nodes.new('ShaderNodeBsdfDiffuse')
    s2r = nt.nodes.new('ShaderNodeShaderToRGB')
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    mul = nt.nodes.new('ShaderNodeVectorMath'); mul.operation = 'MULTIPLY'
    emi = nt.nodes.new('ShaderNodeEmission')
    ramp.color_ramp.interpolation = 'CONSTANT'
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (*shadow, 1)
    ramp.color_ramp.elements[1].position = thresh
    ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
    mul.inputs[1].default_value = rgb
    nt.links.new(diff.outputs[0], s2r.inputs[0])
    nt.links.new(s2r.outputs['Color'], ramp.inputs['Fac'])
    nt.links.new(ramp.outputs['Color'], mul.inputs[0])
    nt.links.new(mul.outputs[0], emi.inputs['Color'])
    nt.links.new(emi.outputs[0], out.inputs['Surface'])
    return m


def flat(name, rgb):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial'); emi = nt.nodes.new('ShaderNodeEmission')
    emi.inputs['Color'].default_value = (*rgb, 1)
    nt.links.new(emi.outputs[0], out.inputs['Surface'])
    return m


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)


INK = flat('encre', srgb('#241712')); INK.use_backface_culling = True
M_FUR = toon('fourrure', srgb('#9A6440'))
M_CREAM = toon('creme', srgb('#F3DFC1'))
M_DARK = toon('pattes', srgb('#6B4129'))
M_WHITE = flat('blanc_oeil', srgb('#FFFFFF'))
M_BLACK = flat('noir', srgb('#1A1210'))
M_MOUTH = flat('bouche', srgb('#7A2420'))
M_TONGUE = flat('langue', srgb('#E07468'))
M_BROW = flat('sourcil', srgb('#3A2418'))


def outline(ob, thick):
    ob.data.materials.append(INK)
    mod = ob.modifiers.new('contour', 'SOLIDIFY')
    mod.thickness = thick; mod.offset = 1.0; mod.use_flip_normals = True
    mod.material_offset = len(ob.data.materials) - 1
    mod.use_rim = False


# ------------------------------------------------------------------ modèle (formes fusionnées)
def ell(bm, c, r, rot=(0, 0, 0), seg=40):
    M = Matrix.Translation(Vector(c)) @ Euler([math.radians(a) for a in rot]).to_matrix().to_4x4() @ Matrix.Diagonal((*r, 1))
    bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=seg // 2, radius=1.0, matrix=M)


def chain(bm, pts, radii, n=8, flat_x=1.0):
    for i in range(len(pts) - 1):
        a, b = Vector(pts[i]), Vector(pts[i + 1])
        for k in range(n):
            t = k / n
            r = radii[i] + (radii[i + 1] - radii[i]) * t
            ell(bm, a.lerp(b, t), (r * flat_x, r, r), seg=24)
    ell(bm, pts[-1], (radii[-1] * flat_x, radii[-1], radii[-1]), seg=24)


def finish(bm, name, voxel=0.007, smooth=12):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    ob = link(bpy.data.objects.new(name, me))
    me.remesh_voxel_size = voxel
    with bpy.context.temp_override(active_object=ob, object=ob, selected_objects=[ob]):
        bpy.ops.object.voxel_remesh()
    bm = bmesh.new(); bm.from_mesh(ob.data)
    for _ in range(smooth):
        bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bm.to_mesh(ob.data); bm.free()
    for p in ob.data.polygons: p.use_smooth = True
    return ob


bm = bmesh.new()
ell(bm, (0, 0, 0.36), (0.25, 0.22, 0.28))          # ventre
ell(bm, (0, 0.01, 0.60), (0.19, 0.17, 0.20))       # poitrine
ell(bm, (0, 0, 0.75), (0.14, 0.13, 0.12))          # cou
ell(bm, (0, 0, 0.93), (0.21, 0.185, 0.17))         # tête
for s_ in (-1, 1):
    ell(bm, (s_ * 0.165, 0.03, 1.045), (0.045, 0.03, 0.042))    # oreilles
    ell(bm, (s_ * 0.12, -0.01, 0.17), (0.095, 0.095, 0.11))     # cuisses
chain(bm, [(0, 0.16, 0.2), (0, 0.31, 0.12), (0, 0.45, 0.085), (0, 0.57, 0.12)], [0.085, 0.07, 0.055, 0.035], flat_x=1.35)  # queue
BODY = finish(bm, 'corps')

bm = bmesh.new()  # museau + joues + menton (crème)
ell(bm, (0, -0.135, 0.875), (0.125, 0.092, 0.082))
for s_ in (-1, 1):
    ell(bm, (s_ * 0.112, -0.09, 0.868), (0.088, 0.08, 0.072))
ell(bm, (0, -0.1, 0.815), (0.11, 0.08, 0.06))
FACE = finish(bm, 'museau', voxel=0.006, smooth=10)

bm = bmesh.new()  # plastron (crème) qui affleure du ventre
ell(bm, (0, -0.04, 0.43), (0.175, 0.2, 0.31))
BELLY = finish(bm, 'plastron', voxel=0.007, smooth=10)

bm = bmesh.new()  # pieds (foncés)
for s_ in (-1, 1):
    ell(bm, (s_ * 0.12, -0.085, 0.035), (0.07, 0.128, 0.044))
FEET = finish(bm, 'pieds', voxel=0.006, smooth=8)

ARMS = {}
for s, side in ((1, 'L'), (-1, 'R')):
    bm = bmesh.new()
    chain(bm, [(s * 0.17, -0.02, 0.68), (s * 0.215, -0.07, 0.535), (s * 0.13, -0.165, 0.475)], [0.052, 0.046, 0.044], n=6)
    ell(bm, (s * 0.115, -0.18, 0.47), (0.055, 0.05, 0.045))  # patte
    ARMS[side] = finish(bm, 'bras_' + side, voxel=0.006, smooth=8)

# couleurs par zones : crème (ventre, bas du visage), foncé (pieds, pattes)
def paint(ob, rule):
    ob.data.materials.clear()
    for m in (M_FUR, M_CREAM, M_DARK):
        ob.data.materials.append(m)
    for p in ob.data.polygons:
        p.material_index = rule(Vector(p.center), Vector(p.normal))

paint(BODY, lambda c, n: 0)
paint(FACE, lambda c, n: 1)
paint(BELLY, lambda c, n: 1)
paint(FEET, lambda c, n: 2)
for side, ob in ARMS.items():
    paint(ob, lambda c, n: 2 if c.z < 0.5 and c.y < -0.12 else 0)

# ------------------------------------------------------------------ squelette
arm_data = bpy.data.armatures.new('os')
RIG = link(bpy.data.objects.new('rig', arm_data))
bpy.context.view_layer.objects.active = RIG
RIG.select_set(True)
if True:
    bpy.ops.object.mode_set(mode='EDIT')
    eb = arm_data.edit_bones
    def bone(name, h, t, parent=None):
        b = eb.new(name); b.head, b.tail = h, t
        if parent: b.parent = eb[parent]
        return b
    bone('root', (0, 0, 0), (0, 0, 0.1))
    bone('hips', (0, 0, 0.2), (0, 0, 0.46), 'root')
    bone('chest', (0, 0, 0.46), (0, 0, 0.74), 'hips')
    bone('head', (0, 0, 0.74), (0, 0, 1.06), 'chest')
    for s, sd in ((1, 'L'), (-1, 'R')):
        bone('arm.' + sd, (s * 0.17, -0.02, 0.68), (s * 0.215, -0.07, 0.535), 'chest')
        bone('fore.' + sd, (s * 0.215, -0.07, 0.535), (s * 0.12, -0.18, 0.47), 'arm.' + sd)
        bone('leg.' + sd, (s * 0.12, -0.01, 0.27), (s * 0.12, -0.03, 0.07), 'hips')
        bone('foot.' + sd, (s * 0.12, -0.03, 0.07), (s * 0.12, -0.2, 0.035), 'leg.' + sd)
    bone('tail1', (0, 0.15, 0.2), (0, 0.31, 0.12), 'hips')
    bone('tail2', (0, 0.31, 0.12), (0, 0.45, 0.085), 'tail1')
    bone('tail3', (0, 0.45, 0.085), (0, 0.58, 0.12), 'tail2')
    bpy.ops.object.mode_set(mode='OBJECT')
REST = {b.name: (b.head_local.copy(), b.tail_local.copy()) for b in arm_data.bones}


def seg_dist(p, a, b):
    ab = b - a; t = max(0, min(1, (p - a).dot(ab) / ab.length_squared))
    return (p - (a + ab * t)).length


def weigh(ob, choose):
    for name in REST:
        ob.vertex_groups.new(name=name)
    for v in ob.data.vertices:
        cands = choose(v.co)
        ds = sorted(((seg_dist(v.co, *REST[n]), n) for n in cands))[:2]
        ws = [1 / (d * d + 2e-4) for d, _ in ds]
        tot = sum(ws)
        for (d, n), w in zip(ds, ws):
            ob.vertex_groups[n].add([v.index], w / tot, 'REPLACE')
    mod = ob.modifiers.new('squelette', 'ARMATURE'); mod.object = RIG
    ob.parent = RIG


def body_choose(p):
    if p.y > 0.12 and p.z < 0.34: return ['hips', 'tail1', 'tail2', 'tail3']
    if p.z < 0.3 and abs(p.x) > 0.035:
        sd = 'L' if p.x > 0 else 'R'
        return ['hips', 'leg.' + sd, 'foot.' + sd]
    return ['hips', 'chest', 'head']

weigh(BODY, body_choose)
weigh(FACE, lambda p: ['head'])
weigh(BELLY, lambda p: ['hips', 'chest'])
weigh(FEET, lambda p: ['foot.L', 'leg.L'] if p.x > 0 else ['foot.R', 'leg.R'])
for sd, ob in ARMS.items():
    weigh(ob, lambda p, sd=sd: ['arm.' + sd, 'fore.' + sd])
outline(BODY, 0.009)  # après l'armature : le contour suit la déformation
outline(FEET, 0.008)
for ob in ARMS.values():
    outline(ob, 0.008)

# ------------------------------------------------------------------ visage (attaché à l'os de la tête)
bpy.context.view_layer.update()


def to_bone(ob, bone_name='head'):
    bpy.context.view_layer.update()
    mw = ob.matrix_world.copy()
    ob.parent = RIG; ob.parent_type = 'BONE'; ob.parent_bone = bone_name
    bpy.context.view_layer.update()
    ob.matrix_world = mw


def empty(name, co):
    e = link(bpy.data.objects.new(name, None)); e.location = co; e.empty_display_size = 0.02
    return e


def blob(name, co, r, mat, parent=None, rot=(0, 0, 0), seg=32, outline_t=None):
    bm = bmesh.new(); ell(bm, (0, 0, 0), r, seg=seg)
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = True
    ob = link(bpy.data.objects.new(name, me)); ob.data.materials.append(mat)
    ob.location = co; ob.rotation_euler = [math.radians(a) for a in rot]
    if parent:
        bpy.context.view_layer.update()
        ob.parent = parent
        ob.matrix_parent_inverse = parent.matrix_world.inverted()
    if outline_t: outline(ob, outline_t)
    return ob


EYES = {}
for s, sd in ((1, 'L'), (-1, 'R')):
    ctrl = empty('oeil.' + sd, (s * 0.074, -0.168, 0.965))
    to_bone(ctrl)
    white = blob('blanc.' + sd, (s * 0.074, -0.168, 0.965), (0.047, 0.022, 0.062), M_WHITE, ctrl, rot=(0, 0, s * 14), outline_t=0.005)
    pupil = blob('pupille.' + sd, (s * 0.074, -0.186, 0.958), (0.024, 0.01, 0.034), M_BLACK, ctrl, rot=(0, 0, s * 14))
    shine = blob('reflet.' + sd, (s * 0.074 - 0.009, -0.196, 0.972), (0.008, 0.004, 0.009), M_WHITE, pupil)
    brow_c = empty('sourcil.' + sd, (s * 0.078, -0.16, 1.045))
    to_bone(brow_c)
    brow = blob('sourcil_f.' + sd, (s * 0.078, -0.16, 1.045), (0.04, 0.012, 0.011), M_BROW, brow_c, rot=(0, s * -8, s * 14))
    EYES[sd] = dict(ctrl=ctrl, pupil=pupil, pupil0=pupil.location.copy(), brow=brow, brow0=brow.location.copy(), browR=brow.rotation_euler.copy())

nose = blob('nez', (0, -0.228, 0.905), (0.042, 0.026, 0.03), M_BLACK, outline_t=0.003)
blob('nez_reflet', (-0.012, -0.252, 0.917), (0.011, 0.005, 0.006), M_WHITE, nose)
to_bone(nose)

mouth_c = empty('bouche', (0, -0.205, 0.835)); to_bone(mouth_c)
# sourire fermé : courbe épaisse
cu = bpy.data.curves.new('sourire', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 0.0055; cu.bevel_resolution = 3
sp = cu.splines.new('BEZIER'); sp.bezier_points.add(2)
for bp, co in zip(sp.bezier_points, [(-0.05, -0.198, 0.85), (0, -0.218, 0.828), (0.05, -0.198, 0.85)]):
    bp.co = co; bp.handle_left_type = bp.handle_right_type = 'AUTO'
smile = link(bpy.data.objects.new('sourire', cu)); smile.data.materials.append(M_BLACK)
bpy.context.view_layer.update()
smile.parent = mouth_c
smile.matrix_parent_inverse = mouth_c.matrix_world.inverted()
# bouche ouverte (joie) : demi-ellipse sombre + langue
open_m = blob('bouche_ouverte', (0, -0.208, 0.826), (0.05, 0.02, 0.036), M_MOUTH, mouth_c, outline_t=0.004)
blob('langue', (0, -0.222, 0.812), (0.03, 0.01, 0.016), M_TONGUE, open_m)

# moustaches
for s in (-1, 1):
    for k, (dz, ang) in enumerate([(0.012, 6), (0.0, 0), (-0.012, -7)]):
        c2 = bpy.data.curves.new('moust', 'CURVE'); c2.dimensions = '3D'; c2.bevel_depth = 0.0022
        sp2 = c2.splines.new('POLY'); sp2.points.add(1)
        x0, z0 = s * 0.085, 0.872 + dz
        sp2.points[0].co = (x0, -0.205, z0, 1)
        sp2.points[1].co = (x0 + s * 0.12, -0.17, z0 + math.sin(math.radians(ang)) * 0.12, 1)
        w = link(bpy.data.objects.new('moust', c2)); w.data.materials.append(M_BLACK)
        to_bone(w)

# ------------------------------------------------------------------ lumière + caméra
sun = link(bpy.data.objects.new('soleil', bpy.data.lights.new('soleil', 'SUN')))
sun.data.energy = 3.0
sun.rotation_mode = 'QUATERNION'
sun.rotation_quaternion = Vector((0, 0, -1)).rotation_difference(Vector((0.55, 0.9, -0.75)).normalized())
cam = link(bpy.data.objects.new('camera', bpy.data.cameras.new('camera')))
cam.data.lens = 50
cam.data.sensor_fit = 'VERTICAL'
cam.data.sensor_height = 36.0  # même champ vertical que le premier essai
cam.location = (0, -3.6, 0.62)
cam.rotation_euler = (math.radians(87.5), 0, 0)
sc.camera = cam

# ------------------------------------------------------------------ animation (procédurale, posée « en 2 »)
P = RIG.pose.bones
for pb in P: pb.rotation_mode = 'XYZ'
bpy.context.preferences.edit.keyframe_new_interpolation_type = 'CONSTANT'

def ease(t): t = max(0, min(1, t)); return t * t * (3 - 2 * t)
def bump(f, a, b): return 0 if f <= a or f >= b else math.sin(math.pi * (f - a) / (b - a))
def kf(f, keys):
    if f <= keys[0][0]: return keys[0][1]
    for (t0, v0), (t1, v1) in zip(keys, keys[1:]):
        if f <= t1: return v0 + (v1 - v0) * ease((f - t0) / (t1 - t0))
    return keys[-1][1]
def wob(f, t0, amp, freq=2.2, decay=5.0):
    dt = (f - t0) / 24
    return 0 if dt < 0 else amp * math.exp(-decay * dt) * math.sin(2 * math.pi * freq * dt)

WALK_END = 56
def pose(f):
    walk = 1 - ease((f - 46) / 10)
    x = kf(f, [(1, 1.05), (WALK_END, 0.0)]) if f < WALK_END else 0.0
    ph = (1.05 - x) / 0.26 * math.pi  # phase liée à la distance
    st = math.sin(ph)
    turn = kf(f, [(58, -90), (66, 8), (70, 0)])
    yaw = -90 if f < 58 else turn
    hop = 0.0; sq = 0.0
    # tassement à l'arrêt, joie, saut
    sq += wob(f, WALK_END, 0.08, 2.4, 6)
    if 82 <= f < 88: sq += 0.10 * ease((f - 82) / 6)
    if 88 <= f <= 100:
        u = (f - 88) / 12; hop = 0.18 * 4 * u * (1 - u); sq -= 0.07 * math.sin(math.pi * u)
    sq += wob(f, 100, 0.1, 2.6, 6)
    sq += 0.012 * math.sin(f * 0.25)
    root = P['root']  # os vertical : X local = X monde, Y local = haut, Z local = vers l'arrière de la caméra
    root.location = (x, abs(st) * 0.035 * walk + hop, 0)
    root.rotation_euler = (0, math.radians(yaw), 0)
    root.scale = (1 + sq * 0.6, 1 - sq, 1 + sq * 0.6)
    P['hips'].rotation_euler = (0, math.radians(3 * st * walk), math.radians(7 * st * walk))
    P['chest'].rotation_euler = (math.radians(4 * walk), math.radians(-4 * st * walk), 0)
    look = kf(f, [(60, 0), (66, -8), (74, 6), (82, 0)])
    P['head'].scale = (1.12, 1.12, 1.12)
    P['head'].rotation_euler = (math.radians(-3 * math.sin(ph - 0.6) * walk + kf(f, [(88, 0), (94, -8), (102, 0)])), math.radians(look + wob(f, 66, 6, 2, 4)), math.radians(2 * st * walk))
    for sd, sgn in (('L', 1), ('R', -1)):
        P['leg.' + sd].rotation_euler = (math.radians(28 * st * sgn * walk), 0, 0)
        P['foot.' + sd].rotation_euler = (math.radians(-12 * max(0, st * sgn) * walk), 0, 0)
        P['arm.' + sd].rotation_euler = (math.radians(-22 * st * sgn * walk), 0, math.radians(sgn * 8 * bump(f, 86, 102)))
        P['fore.' + sd].rotation_euler = (0, 0, 0)
    # coucou du bras droit
    wave = ease((f - 102) / 6) if f >= 102 else 0
    WS = 1.0  # sens vérifié : le bras se lève vers l'extérieur
    P['arm.R'].rotation_euler = (math.radians(-15 * wave), 0, math.radians(WS * 125 * wave))
    P['fore.R'].rotation_euler = (0, 0, math.radians(WS * (20 * wave + 22 * math.sin((f - 102) * 0.8) * wave)))
    for k, n in enumerate(('tail1', 'tail2', 'tail3')):
        P[n].rotation_euler = (math.radians(6 * math.sin(f * 0.3 - k * 0.8)), 0, math.radians((14 * st * walk + 6 * math.sin(f * 0.22 - k * 0.9)) * (1 + 0.3 * k)))
    # visage
    blink = 1.0
    for t in (40, 72, 112):
        if t <= f < t + 4: blink = 0.12
    happy = ease((f - 76) / 4)
    for sd, sgn in (('L', 1), ('R', -1)):
        E = EYES[sd]
        E['ctrl'].scale = (1, 1, blink * (1 - 0.15 * happy))
        lx = -0.012 if f < 58 else kf(f, [(58, -0.012), (64, 0.0)])
        E['pupil'].location = E['pupil0'] + Vector((lx, 0, kf(f, [(84, 0), (90, 0.01), (100, 0)])))
        E['brow'].location = E['brow0'] + Vector((0, 0, 0.018 * happy + 0.02 * bump(f, 60, 74)))
        E['brow'].rotation_euler = (E['browR'].x, E['browR'].y + math.radians(sgn * (-10 * bump(f, 60, 74) - 6 * happy)), E['browR'].z)
    open_m.scale = (1, 1, max(0.001, happy))
    smile.hide_render = happy > 0.5
    smile.hide_viewport = smile.hide_render


def keyframe(f):
    for pb in P:
        for path in ('location', 'rotation_euler', 'scale'):
            pb.keyframe_insert(path, frame=f)
    for E in EYES.values():
        E['ctrl'].keyframe_insert('scale', frame=f)
        E['pupil'].keyframe_insert('location', frame=f)
        E['brow'].keyframe_insert('location', frame=f)
        E['brow'].keyframe_insert('rotation_euler', frame=f)
    open_m.keyframe_insert('scale', frame=f)
    smile.keyframe_insert('hide_render', frame=f)


for f in range(1, 121, STEP):
    pose(f)
    keyframe(f)
# interpolation constante = animation « en 2 » (comme les vieux dessins animés)
for ob in bpy.data.objects:
    ad = ob.animation_data
    if ad and ad.action:
        for layer in getattr(ad.action, 'layers', []):
            for strip in layer.strips:
                for cb in strip.channelbags:
                    for fc in cb.fcurves:
                        for kp in fc.keyframe_points: kp.interpolation = 'CONSTANT'
        for fc in getattr(ad.action, 'fcurves', []) or []:
            for kp in fc.keyframe_points: kp.interpolation = 'CONSTANT'

if '--debug' in argv:
    for f in (1, 21, 71, 81):
        sc.frame_set(f)
        hb = RIG.matrix_world @ P['head'].tail
        print(f"DBG f{f} headTail={tuple(round(v,3) for v in hb)} root={tuple(round(v,3) for v in P['root'].location)}")
        for n in ('oeil.L', 'blanc.L', 'pupille.L', 'sourcil.L', 'sourcil_f.L', 'nez', 'bouche', 'bouche_ouverte'):
            o = bpy.data.objects[n]
            print(f"DBG   {n:14s} world={tuple(round(v,3) for v in o.matrix_world.translation)} parent={o.parent.name if o.parent else None}/{o.parent_type} basis={tuple(round(v,3) for v in o.location)}")
    sys.exit(0)

# ------------------------------------------------------------------ rendu + positions à l'écran
frames = FRAMES or list(range(1, 121, STEP))
feet = {}
for f in frames:
    sc.frame_set(f)
    p = world_to_camera_view(sc, cam, RIG.matrix_world @ P['root'].matrix.translation)
    hop = P['root'].location.y
    ground = world_to_camera_view(sc, cam, RIG.matrix_world @ Vector((P['root'].location.x, 0, 0)))
    feet[f] = {'x': ground.x * sc.render.resolution_x, 'y': (1 - ground.y) * sc.render.resolution_y, 'hop': hop}
    sc.render.filepath = os.path.join(OUT, f'loutre_{f:04d}.png')
    bpy.ops.render.render(write_still=True)
    print('rendu', f)
json.dump(feet, open(os.path.join(OUT, 'pieds.json'), 'w'))
print('FINI', len(frames), 'images ->', OUT)
