"""Build and render the RepoReel mascot in Blender (headless).

    blender --background --factory-startup --python marketing/video/blender_mascot.py

Produces pixel-art style PNG sequences under .local-media/remotion/promo/:

  mascot-idle/mascot-####.png    150x150 transparent, 60f @30fps
  mascot-wave/...                60f
  mascot-point/...               45f
  mascot-jump/...                45f
  room/room-####.png             270x480, 108f (mascot idling in the room)

Renders at low resolution on purpose: Remotion upscales with
`image-rendering: pixelated`, which is what gives the chunky voxel look.
"""

import math
import os
import sys

import bpy
from mathutils import Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUT = os.path.join(ROOT, ".local-media", "remotion", "promo")

FPS = 30


# --------------------------------------------------------------------------
# scene helpers
# --------------------------------------------------------------------------

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.film_transparent = True
    scene.render.resolution_percentage = 100
    try:
        scene.render.engine = "BLENDER_EEVEE_NEXT"
    except TypeError:
        scene.render.engine = "BLENDER_EEVEE"
    eevee = scene.eevee
    for attr, value in (("taa_render_samples", 24), ("use_gtao", True)):
        if hasattr(eevee, attr):
            setattr(eevee, attr, value)
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    return scene


def material(name, color, roughness=0.72, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def cube(name, size, location, mat, bevel=0.02, rotation=(0, 0, 0), scale=None):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=location, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = scale if scale is not None else (size[0], size[1], size[2])
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    if bevel > 0:
        modifier = obj.modifiers.new("Bevel", "BEVEL")
        modifier.width = bevel
        modifier.segments = 2
    return obj


def plane(name, size, location, mat, rotation=(0, 0, 0)):
    bpy.ops.mesh.primitive_plane_add(size=1.0, location=location, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (size[0], size[1], 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    return obj


def look_at(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def add_camera(location, target, lens=52):
    camera_data = bpy.data.cameras.new("Camera")
    camera_data.lens = lens
    camera = bpy.data.objects.new("Camera", camera_data)
    bpy.context.scene.collection.objects.link(camera)
    camera.location = location
    look_at(camera, target)
    bpy.context.scene.camera = camera
    return camera


def area_light(name, location, energy, color, size, target=(0, 0, 0.8)):
    data = bpy.data.lights.new(name, "AREA")
    data.energy = energy
    data.color = color
    data.size = size
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = location
    look_at(obj, target)
    return obj


# --------------------------------------------------------------------------
# mascot
# --------------------------------------------------------------------------

def mascot_materials():
    """Materials are created after the scene reset (reset wipes datablocks)."""
    return {
        "body": material("Body", (0.60, 0.14, 0.06)),
        "face": material("Face", (0.05, 0.03, 0.03)),
        "mouth": material("Mouth", (0.09, 0.02, 0.03)),
        "tongue": material("Tongue", (0.85, 0.20, 0.32)),
        "shine": material("Shine", (1.0, 0.95, 0.9), emission=(1, 0.9, 0.85), emission_strength=1.2),
    }


def build_mascot():
    """Return (root, parts) with the body at the origin, facing -Y."""
    mats = mascot_materials()
    BODY, FACE, MOUTH = mats["body"], mats["face"], mats["mouth"]
    TONGUE, SHINE = mats["tongue"], mats["shine"]
    root = bpy.data.objects.new("MascotRoot", None)
    bpy.context.scene.collection.objects.link(root)

    body = cube("Body", None, (0, 0, 0.92), BODY, bevel=0.05, scale=(0.95, 0.62, 0.95))
    body.parent = root

    arm_l = cube("ArmL", None, (-0.62, 0, 0.88), BODY, bevel=0.04, scale=(0.36, 0.28, 0.28))
    arm_l.parent = root
    arm_r = cube("ArmR", None, (0.62, 0, 0.88), BODY, bevel=0.04, scale=(0.36, 0.28, 0.28))
    arm_r.parent = root

    leg_l = cube("LegL", None, (-0.25, 0, 0.29), BODY, bevel=0.04, scale=(0.26, 0.28, 0.34))
    leg_l.parent = root
    leg_r = cube("LegR", None, (0.25, 0, 0.29), BODY, bevel=0.04, scale=(0.26, 0.28, 0.34))
    leg_r.parent = root

    # Face sits just in front of the body's -Y face.
    front = -0.32
    eye_l = cube("EyeL", None, (-0.22, front, 0.99), FACE, bevel=0.0, scale=(0.17, 0.02, 0.24))
    eye_l.parent = root
    eye_r = cube("EyeR", None, (0.22, front, 0.99), FACE, bevel=0.0, scale=(0.17, 0.02, 0.24))
    eye_r.parent = root

    shine_l = cube("ShineL", None, (-0.265, front - 0.03, 1.06), SHINE, bevel=0.0, scale=(0.05, 0.02, 0.06))
    shine_l.parent = root
    shine_r = cube("ShineR", None, (0.175, front - 0.03, 1.06), SHINE, bevel=0.0, scale=(0.05, 0.02, 0.06))
    shine_r.parent = root

    brow_l = cube("BrowL", None, (-0.23, front, 1.18), FACE, bevel=0.0, scale=(0.15, 0.02, 0.04),
                  rotation=(0, 0, math.radians(8)))
    brow_l.parent = root
    brow_r = cube("BrowR", None, (0.23, front, 1.18), FACE, bevel=0.0, scale=(0.15, 0.02, 0.04),
                  rotation=(0, 0, math.radians(-8)))
    brow_r.parent = root

    mouth = cube("Mouth", None, (0, front, 0.72), MOUTH, bevel=0.01, scale=(0.36, 0.02, 0.16))
    mouth.parent = root
    tongue = cube("Tongue", None, (0, front - 0.03, 0.685), TONGUE, bevel=0.0, scale=(0.24, 0.02, 0.06))
    tongue.parent = root

    parts = {
        "body": body,
        "arm_l": arm_l,
        "arm_r": arm_r,
        "leg_l": leg_l,
        "leg_r": leg_r,
        "eyes": [eye_l, eye_r],
        "brows": [brow_l, brow_r],
        "shines": [shine_l, shine_r],
        "mouth": mouth,
        "tongue": tongue,
    }
    return root, parts


# --------------------------------------------------------------------------
# animations (all baked per frame, then rendered as PNG sequences)
# --------------------------------------------------------------------------

def animate_idle(parts, frames):
    for f in range(frames):
        t = f / frames * math.tau
        bob = math.sin(t) * 0.035
        parts["body"].location.z = 0.92 + bob
        parts["arm_l"].location.z = 0.88 + bob
        parts["arm_r"].location.z = 0.88 + bob
        parts["arm_l"].rotation_euler = (0, math.radians(6), math.radians(4) * math.sin(t))
        parts["arm_r"].rotation_euler = (0, math.radians(-6), math.radians(-4) * math.sin(t))
        parts["leg_l"].location.z = 0.29
        parts["leg_r"].location.z = 0.29
        for obj in (parts["body"],) + tuple(parts["eyes"]) + tuple(parts["brows"]) + tuple(
                parts["shines"]) + (parts["mouth"], parts["tongue"]):
            obj.keyframe_insert("location", frame=f + 1)
        for obj in (parts["arm_l"], parts["arm_r"]):
            obj.keyframe_insert("location", frame=f + 1)
            obj.keyframe_insert("rotation_euler", frame=f + 1)


def animate_wave(parts, frames):
    for f in range(frames):
        t = f / frames * math.tau
        bob = math.sin(t * 2) * 0.02
        parts["body"].location.z = 0.92 + bob
        parts["arm_r"].location = (0.70, 0, 1.30 + bob)
        parts["arm_r"].rotation_euler = (0, 0, math.radians(20) * math.sin(t * 6))
        parts["arm_l"].rotation_euler = (0, math.radians(8), 0)
        for obj in (parts["body"], parts["arm_r"], parts["arm_l"]):
            obj.keyframe_insert("location", frame=f + 1)
            obj.keyframe_insert("rotation_euler", frame=f + 1)


def animate_point(parts, frames):
    for f in range(frames):
        t = f / frames * math.tau
        bob = math.sin(t) * 0.02
        parts["body"].location.z = 0.92 + bob
        parts["arm_l"].location = (-0.88, -0.12, 1.02 + bob)
        parts["arm_l"].rotation_euler = (0, math.radians(-12), math.radians(70))
        parts["arm_r"].rotation_euler = (0, math.radians(6), math.radians(-6))
        for obj in (parts["body"], parts["arm_l"], parts["arm_r"]):
            obj.keyframe_insert("location", frame=f + 1)
            obj.keyframe_insert("rotation_euler", frame=f + 1)


def animate_jump(parts, frames):
    for f in range(frames):
        p = f / frames
        if p < 0.25:            # crouch
            lift, squash = 0.0, 0.82
        elif p < 0.55:          # air
            k = (p - 0.25) / 0.30
            lift = math.sin(k * math.pi) * 0.55
            squash = 1.06
        else:                   # land + settle
            k = (p - 0.55) / 0.45
            lift = 0.0
            squash = 0.86 + 0.14 * k
        z = 0.92 + lift
        parts["body"].location.z = z
        parts["body"].scale = (0.95, 0.62, 0.95 * squash)
        for name in ("arm_l", "arm_r"):
            arm = parts[name]
            sign = -1 if name == "arm_l" else 1
            arm.location = (0.62 * sign, 0, 0.88 + lift + 0.1 * (squash - 1) * 4)
            arm.rotation_euler = (0, 0, math.radians(-35 * sign if lift > 0 else 8 * sign))
        for name in ("leg_l", "leg_r"):
            leg = parts[name]
            sign = -1 if name == "leg_l" else 1
            leg.location = (0.25 * sign, 0, 0.29 + lift * 0.9)
        for obj in [parts["body"], parts["arm_l"], parts["arm_r"], parts["leg_l"], parts["leg_r"]]:
            obj.keyframe_insert("location", frame=f + 1)
            obj.keyframe_insert("rotation_euler", frame=f + 1)
        parts["body"].keyframe_insert("scale", frame=f + 1)


# --------------------------------------------------------------------------
# rooms and lights
# --------------------------------------------------------------------------

def build_studio():
    area_light("Key", (-2.2, -2.6, 3.2), 420, (1.0, 0.76, 0.55), 3.0)
    area_light("Fill", (2.6, -2.0, 1.8), 130, (0.6, 0.72, 1.0), 3.0)
    area_light("Front", (0.3, -3.4, 1.5), 150, (1.0, 0.86, 0.72), 3.2)
    area_light("Rim", (0.8, 2.4, 2.6), 260, (1.0, 0.85, 0.7), 2.0)
    world = bpy.data.worlds.new("World")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (0.015, 0.013, 0.012, 1)
    bg.inputs[1].default_value = 1.0
    bpy.context.scene.world = world


def wood_material():
    mat = bpy.data.materials.new("Floor")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    bsdf = nodes.get("Principled BSDF")
    tex = nodes.new("ShaderNodeTexWave")
    tex.inputs["Scale"].default_value = 2.4
    tex.inputs["Distortion"].default_value = 8.0
    tex.inputs["Detail"].default_value = 3.0
    ramp = nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].color = (0.30, 0.17, 0.08, 1)
    ramp.color_ramp.elements[1].color = (0.66, 0.42, 0.22, 1)
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Rotation"].default_value = (0, 0, math.radians(90))
    coord = nodes.new("ShaderNodeTexCoord")
    links.new(coord.outputs["Object"], mapping.inputs["Vector"])
    links.new(mapping.outputs["Vector"], tex.inputs["Vector"])
    links.new(tex.outputs["Color"], ramp.inputs["Fac"])
    links.new(ramp.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = 0.55
    return mat


def build_room():
    floor_mat = wood_material()
    wall_mat = material("Wall", (0.52, 0.45, 0.37), roughness=0.95)
    base_mat = material("Baseboard", (0.72, 0.70, 0.66), roughness=0.8)
    plane("Floor", (7, 7), (0, 0.6, 0), floor_mat)
    plane("Ceiling", (7, 7), (0, 0.6, 4.2), material("CeilingMat", (0.10, 0.09, 0.08)))
    plane("BackWall", (7, 6), (0, 2.6, 3.0), wall_mat, rotation=(math.radians(90), 0, 0))
    plane("SideWall", (7, 6), (-3.2, 0, 3.0), wall_mat, rotation=(0, math.radians(90), 0))
    cube("BaseboardBack", None, (0, 2.55, 0.08), base_mat, bevel=0.01, scale=(7, 0.08, 0.16))
    cube("BaseboardSide", None, (-3.15, 0, 0.08), base_mat, bevel=0.01, scale=(0.08, 7, 0.16))

    # Light shaft: a warm spot above the room with a window frame gobo.
    spot_data = bpy.data.lights.new("Shaft", "SPOT")
    spot_data.energy = 2600
    spot_data.color = (1.0, 0.86, 0.66)
    spot_data.spot_size = math.radians(56)
    spot_data.spot_blend = 0.25
    spot_data.shadow_soft_size = 0.6
    spot = bpy.data.objects.new("Shaft", spot_data)
    bpy.context.scene.collection.objects.link(spot)
    spot.location = (-2.6, -1.4, 4.2)
    look_at(spot, (1.2, 2.4, 1.2))

    frame_mat = material("Gobo", (0.02, 0.02, 0.02))
    cube("GoboH", None, (-2.6, -1.4, 3.4), frame_mat, bevel=0.0, scale=(1.6, 0.06, 0.10))
    cube("GoboV", None, (-2.6, -1.4, 3.4), frame_mat, bevel=0.0, scale=(0.10, 0.06, 1.6))

    area_light("Bounce", (2.0, -2.4, 1.4), 140, (0.95, 0.9, 1.0), 3.0)
    area_light("Ceiling", (0.0, 0.6, 3.6), 220, (1.0, 0.9, 0.78), 3.0, target=(0, 1.2, 0.4))
    world = bpy.data.worlds.new("RoomWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    bg.inputs[0].default_value = (0.012, 0.011, 0.010, 1)
    bpy.context.scene.world = world


# --------------------------------------------------------------------------
# rendering
# --------------------------------------------------------------------------

def render_sequence(path, frames, camera_loc, camera_target, lens=52, width=150, height=150):
    scene = bpy.context.scene
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.filepath = os.path.join(path, "")
    os.makedirs(path, exist_ok=True)
    camera = add_camera(camera_loc, camera_target, lens)
    scene.camera = camera
    scene.frame_start = 1
    scene.frame_end = frames
    bpy.ops.render.render(animation=True)


def main():
    os.makedirs(OUT, exist_ok=True)

    # --- studio mascot loops (transparent) ---
    room_only = bool(os.environ.get("ROOM_ONLY"))
    for name, anim, frames in (() if room_only else (
        ("mascot-idle", animate_idle, 60),
        ("mascot-wave", animate_wave, 60),
        ("mascot-point", animate_point, 45),
        ("mascot-jump", animate_jump, 45),
    )):
        reset_scene()
        build_studio()
        root, parts = build_mascot()
        anim(parts, frames)
        render_sequence(
            os.path.join(OUT, name),
            frames,
            camera_loc=(0, -4.6, 1.35),
            camera_target=(0, 0, 0.78),
            lens=68,
            width=150,
            height=150,
        )
        print(f"[mascot] rendered {name} ({frames}f)", flush=True)

    # --- room shot with the mascot idling ---
    reset_scene()
    scene = bpy.context.scene
    scene.render.film_transparent = False
    build_room()
    root, parts = build_mascot()
    animate_idle(parts, 108)
    root.location = (0, 0.3, 0)
    render_sequence(
        os.path.join(OUT, "room"),
        108,
        camera_loc=(0, -5.2, 1.45),
        camera_target=(0, 0.4, 1.05),
        lens=34,
        width=270,
        height=480,
    )
    print("[room] rendered", flush=True)


if __name__ == "__main__":
    main()
    sys.exit(0)
