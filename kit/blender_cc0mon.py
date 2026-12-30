"""CC0mon Build helper for Blender (4.4 or newer; tested in 5.3). CC0.

Paste this into Blender's Scripting tab, or let an agent run it. Set PACK first.

    import sys; sys.path.append(r"/path/to/the/pack/kit")
    import blender_cc0mon as cc0
    cc0.PACK = r"/path/to/the/pack"
    blobby  = cc0.add("Blobby")                      # name, number or id. Returns the top object
    vigil   = cc0.add("Vigil", at=(2, 0, 0))
    cc0.play(vigil, "walk")                        # any clip in cc0.clips(vigil)
    cc0.stage(); cc0.ps1_look()                      # simple light, camera and chunky render settings
"""
import bpy, json, math, os, re

PACK = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) if "__file__" in globals() else ""
LOOPS = {"idle", "walk", "run"}


def catalog():
    with open(os.path.join(PACK, "catalog.json"), encoding="utf-8") as f:
        return json.load(f)["characters"]


def find(key):
    k = re.sub(r"\s*#\d+$", "", str(key).strip().lower())        # "Vigil #244" works too
    for c in catalog():
        if k == c["id"] or k == c["name"].lower() or (c["kind"] == "cc0mon" and k == str(c["number"])):
            return c
    raise KeyError(f"Nobody called {key!r} in the catalog")


def parts(top):
    return [top] + list(top.children_recursive)


def add(key, at=(0, 0, 0), turn=0.0, scale=1.0, as_in_art=False):
    """Imports one character, standing on Z = 0 with its nose toward -Y (the front view).
    as_in_art=True keeps the 66 side-on creatures the way their pixel art stands."""
    c = find(key)
    before = set(bpy.data.objects)
    actions = set(bpy.data.actions)
    fps = bpy.context.scene.render.fps
    bpy.context.scene.render.fps = 30                     # the clips are made at 30 pictures a second
    bpy.ops.import_scene.gltf(filepath=os.path.join(PACK, c["file"]))
    bpy.context.scene.render.fps = 30 if fps == 24 else fps
    new = [o for o in bpy.data.objects if o not in before]
    model = next(o for o in new if o.parent not in new)
    # an empty on top to move, turn and scale, so the clips never fight with you
    top = bpy.data.objects.new(c["id"], None)
    bpy.context.scene.collection.objects.link(top)
    model.parent = top
    model.rotation_mode = "XYZ"
    model.rotation_euler = (0, 0, 0 if as_in_art else math.radians(-c.get("heading", 0)))
    top.location, top.rotation_euler, top.scale = at, (0, 0, math.radians(turn)), (scale,) * 3
    names = {}
    for a in [a for a in bpy.data.actions if a not in actions]:
        clip = a.name.split(".")[0]
        a.name = f'{c["id"]}:{clip}'
        a.use_fake_user = True
        names[clip] = a.name
    top["cc0mon"], top["clips"] = c["id"], names
    for o in new:                                          # drop the importer's stacked tracks: play() sets one clip at a time
        if o.animation_data:
            for t in list(o.animation_data.nla_tracks):
                o.animation_data.nla_tracks.remove(t)
    if "idle" in clips(top):
        play(top, "idle")
    return top


def clips(top):
    return sorted(top["clips"].keys())


def play(top, clip, start=1):
    """Shows one clip on one character and sets the scene's end to the clip's last picture."""
    if clip not in top["clips"]:
        raise KeyError(f"{top.name} has {clips(top)}, not {clip!r}")
    act = bpy.data.actions[top["clips"][clip]]
    slots = {s.name_display.split(".")[0]: s for s in act.slots}
    for o in parts(top)[1:]:
        slot = slots.get(o.name.split(".")[0])
        if not slot:
            if o.animation_data:
                o.animation_data.action = None
            continue
        data = o.animation_data or o.animation_data_create()
        data.action = act
        data.action_slot = slot
        for curve in act.layers[0].strips[0].channelbag(slot).fcurves:
            for m in list(curve.modifiers):
                curve.modifiers.remove(m)
            if clip in LOOPS:
                curve.modifiers.new("CYCLES")
    scene = bpy.context.scene
    scene.frame_start, scene.frame_end = start, max(start + 1, round(act.frame_range[1]))
    return scene.frame_end


def stage(size=6.0):
    """A dark floor, one warm light, one cool light and a camera in front."""
    s = bpy.context.scene
    bpy.ops.mesh.primitive_plane_add(size=40)
    floor = bpy.context.object
    floor.name = "floor"
    m = bpy.data.materials.new("floor")
    m.use_nodes = True
    m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.03, 0.025, 0.05, 1)
    m.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 1
    floor.data.materials.append(m)
    for name, power, colour, spot in (("warm", 3.2, (1, .92, .8), (.7, .25, .5)), ("cool", 1.2, (.55, .65, 1), (.9, -.3, -2.2))):
        d = bpy.data.lights.new(name, "SUN")
        d.energy, d.color = power, colour
        o = bpy.data.objects.new(name, d)
        o.rotation_euler = spot
        s.collection.objects.link(o)
    cam = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    cam.location, cam.rotation_euler = (0, -size * 1.35, 1.7), (math.radians(85), 0, 0)
    s.collection.objects.link(cam)
    s.camera = cam
    s.world = s.world or bpy.data.worlds.new("world")
    s.world.use_nodes = True
    back = next((n for n in s.world.node_tree.nodes if n.type == "BACKGROUND"), None)
    if not back:
        back = s.world.node_tree.nodes.new("ShaderNodeBackground")
        out = s.world.node_tree.nodes.new("ShaderNodeOutputWorld")
        s.world.node_tree.links.new(back.outputs[0], out.inputs[0])
    back.inputs[0].default_value = (.02, .016, .04, 1)


def ps1_look(width=320, height=240):
    """Small, hard pixels. Scale the picture up later with "nearest" / no smoothing."""
    r = bpy.context.scene.render
    r.resolution_x, r.resolution_y, r.resolution_percentage = width, height, 100
    r.filter_size = 0.01
    r.dither_intensity = 1.0
    bpy.context.scene.view_settings.view_transform = "Standard"
