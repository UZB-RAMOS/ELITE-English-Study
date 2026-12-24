"""The studio in which every picture of the site is taken: one set of materials, lamps and helpers for Blender 5."""

import math
from pathlib import Path

import bpy
from mathutils import Matrix, Vector

DATA = Path(__file__).resolve().parents[4] / ".data" / "blender"
OUT = DATA / "out"

# Colours of the school (styles/themes.css) and the few that a toy needs besides them.
COLORS = {
    "ivory": "#f7ead0", "shade": "#d9c19a", "gold": "#ebbd7a", "dark": "#1d1617", "accent": "#dfb06c", "deep": "#573d2a",
    "cream": "#f3e2c4", "ink": "#161213", "bronze": "#6f4a29", "umber": "#3e291c", "rust": "#a9522a", "olive": "#66702e",
    "fur": "#df8435", "snow": "#fff1de", "nose": "#1a1213", "white": "#fffaf0", "teal": "#2f7d86", "sky": "#a9d4dd",
    "sea": "#2f8c9e", "sand": "#ecd3a0", "leaf": "#5f7d3a", "stone": "#7d8f9b", "night": "#1e2a4c", "wood": "#8a5530",
    "skin": "#eeb78f", "tan": "#b97d53", "hair": "#4a2b1b", "black_hair": "#241917", "steel": "#a9bac2", "slate": "#54717b",
    "cat": "#5a5f94", "blue": "#5b7fb8", "violet": "#4a357f", "owl": "#875f45", "mint": "#7be7d8", "pink": "#eea0a8",
}


def rgb(name):
    """A colour by name or as #rrggbb, in the linear numbers that Blender works with."""
    text = COLORS.get(name, name).lstrip("#")
    values = [int(text[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in values)


def reset(width, height, samples=96, clear=True):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    cycles = scene.cycles
    cycles.samples, cycles.use_denoising = samples, True
    cycles.use_adaptive_sampling, cycles.adaptive_threshold = True, 0.02
    cycles.max_bounces, cycles.caustics_reflective, cycles.caustics_refractive = 6, False, False
    preferences = bpy.context.preferences.addons["cycles"].preferences
    for kind in ("OPTIX", "CUDA", "HIP"):
        try:
            preferences.compute_device_type = kind
            preferences.get_devices()
        except TypeError:
            continue
        cards = [device for device in preferences.devices if device.type == kind]
        if cards:
            for device in preferences.devices:
                device.use = device.type == kind
            cycles.device = "GPU"
            cycles.denoiser = "OPTIX" if kind == "OPTIX" else "OPENIMAGEDENOISE"
            break
    render = scene.render
    render.resolution_x, render.resolution_y, render.resolution_percentage = width, height, 100
    render.film_transparent = clear
    render.use_persistent_data = True
    render.image_settings.file_format = "PNG"
    render.image_settings.color_mode = "RGBA" if clear else "RGB"
    render.image_settings.color_depth = "8"
    # Colours stay what they are; only the brightest highlights are bent.
    scene.view_settings.view_transform = "Khronos PBR Neutral"
    scene.world = bpy.data.worlds.new("World")
    scene.world.use_nodes = True
    background = next(node for node in scene.world.node_tree.nodes if node.type == "BACKGROUND")
    background.inputs[0].default_value = (*rgb("#d8c7ae"), 1)
    background.inputs[1].default_value = 0.42
    MATERIALS.clear()
    return scene


MATERIALS = {}
# name: roughness, metalness, clear coat, soft light under the surface
FINISH = {"gold": (0.24, 1, 0, 0), "accent": (0.4, 0.15, 0.25, 0), "dark": (0.3, 0, 0.6, 0), "ink": (0.3, 0, 0.6, 0), "ivory": (0.5, 0, 0.1, 0.05)}


def paint(name, color=None, rough=None, metal=None, coat=None, glow=0, soft=None, alpha=1):
    """A material by the name of its colour. `paint("gold")` is metal, everything unknown is smooth vinyl."""
    key = (name, color, rough, metal, coat, glow, soft, alpha)
    if key in MATERIALS:
        return MATERIALS[key]
    r, m, c, s = FINISH.get(name, (0.42, 0, 0.18, 0.06))
    material = bpy.data.materials.new(name)
    material.use_nodes = True
    node = next(n for n in material.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    shade = (*rgb(color or name), 1)
    node.inputs["Base Color"].default_value = shade
    node.inputs["Roughness"].default_value = r if rough is None else rough
    node.inputs["Metallic"].default_value = m if metal is None else metal
    node.inputs["Coat Weight"].default_value = c if coat is None else coat
    node.inputs["Coat Roughness"].default_value = 0.12
    node.inputs["Subsurface Weight"].default_value = s if soft is None else soft
    node.inputs["Subsurface Radius"].default_value = (0.1, 0.06, 0.04)
    node.inputs["Alpha"].default_value = alpha
    if glow:
        node.inputs["Emission Color"].default_value = shade
        node.inputs["Emission Strength"].default_value = glow
    MATERIALS[key] = material
    return material


def link(item, parent=None):
    if item.name not in bpy.context.scene.collection.all_objects:
        bpy.context.scene.collection.objects.link(item)
    if parent:
        item.parent = parent
    return item


def group(name="group", at=(0, 0, 0), turn=(0, 0, 0), size=1, parent=None):
    item = bpy.data.objects.new(name, None)
    item.location, item.rotation_euler = at, [math.radians(v) for v in turn]
    item.scale = (size,) * 3 if isinstance(size, (int, float)) else size
    return link(item, parent)


def finish(item, material, parent=None, bevel=0, smooth=True, subdivide=0):
    if material is not None:
        item.data.materials.clear()
        item.data.materials.append(paint(material) if isinstance(material, str) else material)
    if parent:
        item.parent = parent
    if bevel:
        edge = item.modifiers.new("Bevel", "BEVEL")
        edge.width, edge.segments, edge.limit_method = bevel, 4, "ANGLE"
    if subdivide:
        item.modifiers.new("Subdivision", "SUBSURF").render_levels = subdivide
    if smooth and item.type == "MESH":
        item.data.shade_smooth()
        if bevel:
            item.modifiers.new("Normals", "WEIGHTED_NORMAL").keep_sharp = True
    return item


def place(item, at, turn, size=(1, 1, 1)):
    item.location, item.rotation_euler, item.scale = at, [math.radians(v) for v in turn], size
    return item


def box(size, at=(0, 0, 0), material="ivory", round=0.05, turn=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1)
    item = bpy.context.object
    item.data.transform(Matrix.Diagonal((*size, 1)))
    return finish(place(item, at, turn), material, parent, bevel=min(round, min(size) * 0.49))


def ball(radius, at=(0, 0, 0), material="ivory", stretch=(1, 1, 1), turn=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=64, ring_count=32, radius=radius)
    return finish(place(bpy.context.object, at, turn, stretch), material, parent)


def column(radius, height, at=(0, 0, 0), material="ivory", top=None, turn=(0, 0, 0), round=0.02, sides=96, parent=None):
    """Stands along z."""
    bpy.ops.mesh.primitive_cone_add(vertices=sides, radius1=radius, radius2=radius if top is None else top, depth=height)
    return finish(place(bpy.context.object, at, turn), material, parent, bevel=round)


def ring(radius, tube, at=(0, 0, 0), material="gold", turn=(0, 0, 0), parent=None, stretch=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=radius, minor_radius=tube, major_segments=128, minor_segments=24)
    return finish(place(bpy.context.object, at, turn, stretch), material, parent)


def tube(points, radius, material="gold", parent=None, radii=None, closed=False):
    """A round bar along a smooth line. `radii` makes it thicker and thinner on the way."""
    data = bpy.data.curves.new("tube", "CURVE")
    data.dimensions, data.bevel_depth, data.bevel_resolution, data.use_fill_caps = "3D", radius, 8, True
    line = data.splines.new("NURBS")
    line.points.add(len(points) - 1)
    for index, (point, at) in enumerate(zip(line.points, points)):
        point.co = (*at, 1)
        point.radius = radii[index] if radii else 1
    line.order_u, line.use_endpoint_u, line.use_cyclic_u, line.resolution_u = min(4, len(points)), True, closed, 16
    item = link(bpy.data.objects.new("tube", data))
    finish(item, material, parent, smooth=False)
    if not closed:
        for end in (0, -1):
            ball(radius * (radii[end] if radii else 1), points[end], material, parent=parent or item)
    return item


def capsule(start, end, thick, thin=None, material="ivory", parent=None):
    thin = thick if thin is None else thin
    steps = [i / 4 for i in range(5)]
    points = [tuple(a + (b - a) * s for a, b in zip(start, end)) for s in steps]
    return tube(points, 1, material, parent, radii=[thick + (thin - thick) * s for s in steps])


def flat(points, depth, at=(0, 0, 0), material="ivory", turn=(0, 0, 0), bevel=0.03, parent=None, smooth_line=False):
    """A drawing in the x/z plane that is `depth` thick along y."""
    outline = [(float(x), float(z)) for x, z in points]
    if smooth_line:
        count, fine = len(outline), []
        for index in range(count):
            p = [outline[(index + d) % count] for d in (-1, 0, 1, 2)]
            for t in (0, 0.25, 0.5, 0.75):
                fine.append(tuple(0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t**3) for a, b, c, d in zip(*p)))
        outline = fine
    area = sum(x1 * z2 - x2 * z1 for (x1, z1), (x2, z2) in zip(outline, outline[1:] + outline[:1]))
    if area < 0:
        outline.reverse()
    count = len(outline)
    vertices = [(x, -depth / 2, z) for x, z in outline] + [(x, depth / 2, z) for x, z in outline]
    faces = [tuple(range(count)), tuple(reversed(range(count, 2 * count)))]
    faces += [(i, i + count, (i + 1) % count + count, (i + 1) % count) for i in range(count)]
    mesh = bpy.data.meshes.new("flat")
    mesh.from_pydata(vertices, [], faces)
    item = link(bpy.data.objects.new("flat", mesh))
    return finish(place(item, at, turn), material, parent, bevel=min(bevel, depth * 0.45))


def word(text, size, depth=0.1, at=(0, 0, 0), material="dark", turn=(0, 0, 0), bevel=0.012, parent=None):
    """Letters that stand in the x/z plane and look at the camera (-y)."""
    data = bpy.data.curves.new("word", "FONT")
    data.body, data.align_x, data.align_y = text, "CENTER", "CENTER"
    data.font = bpy.data.fonts.load(str(DATA / "golos.ttf"), check_existing=True)
    data.size, data.extrude, data.bevel_depth, data.bevel_resolution = size, depth / 2, bevel, 3
    item = link(bpy.data.objects.new("word", data))
    holder = group("word", at, turn, parent=parent)
    item.rotation_euler, item.parent = (math.pi / 2, 0, 0), holder
    finish(item, material, smooth=False)
    return holder


def star_points(radius, inner=0.46, count=5):
    return [
        (math.sin(math.pi / count * i) * radius * (inner if i % 2 else 1), math.cos(math.pi / count * i) * radius * (inner if i % 2 else 1))
        for i in range(count * 2)
    ]


def rounded(width, height, radius, steps=8):
    """The outline of a card with round corners."""
    points = []
    for cx, cz, start in ((1, 1, 0), (-1, 1, 90), (-1, -1, 180), (1, -1, 270)):
        for step in range(steps + 1):
            angle = math.radians(start + 90 * step / steps)
            points.append((cx * (width / 2 - radius) + math.cos(angle) * radius, cz * (height / 2 - radius) + math.sin(angle) * radius))
    return points


def melt(items, voxel=0.03, smooth=8, material=None, parent=None):
    """Joins several solids into one body with soft seams, like clay."""
    bpy.ops.object.select_all(action="DESELECT")
    for item in items:
        item.select_set(True)
    bpy.context.view_layer.objects.active = items[0]
    bpy.ops.object.convert(target="MESH")
    bpy.ops.object.join()
    body = bpy.context.object
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    remesh = body.modifiers.new("Remesh", "REMESH")
    remesh.mode, remesh.voxel_size = "VOXEL", voxel
    relax = body.modifiers.new("Smooth", "SMOOTH")
    relax.factor, relax.iterations = 0.5, smooth
    return finish(body, material, parent)


def load(name, at=(0, 0, 0), turn=(0, 0, 0), size=1, parent=None, recolor=None):
    """A model of the site (prepare.ts). Its materials are exchanged for ours by name."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(DATA / f"models/{name}.glb"))
    fresh = [item for item in bpy.data.objects if item not in before]
    holder = group(name, at, turn, size, parent)
    for item in fresh:
        if item.parent is None:
            item.parent = holder
        if item.type == "MESH":
            for slot in item.material_slots:
                ink = slot.material.name.split(".")[0]
                slot.material = paint((recolor or {}).get(ink, ink if ink in COLORS else "gold"))
    return holder


def lamp(at, size, power, color="#fff1dc", target=(0, 0, 0), shadow=True, spread=180):
    data = bpy.data.lights.new("lamp", "AREA")
    data.shape, data.size, data.size_y = "RECTANGLE", size[0], size[1]
    data.energy, data.color, data.use_shadow, data.spread = power, rgb(color), shadow, math.radians(spread)
    item = link(bpy.data.objects.new("lamp", data))
    item.location = at
    item.rotation_euler = (Vector(target) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    item.visible_camera = False
    return item


def studio(scale=1, key=1.0, target=(0, 0, 0)):
    """A large soft key from the upper left, a fill, and long strips behind and above for the edges of gold and lacquer."""
    s, p = scale, scale * scale * key
    lamp((-5 * s, -8 * s, 8 * s), (6 * s, 6 * s), 1120 * p, "#fffaf4", target=target)
    lamp((7 * s, -9 * s, 2 * s), (4 * s, 9 * s), 420 * p, "#fff7ec", target=target, shadow=False)
    # A wide, dim screen beside the camera: flat gold that looks at the viewer mirrors it instead of a dark room.
    lamp((1.5 * s, -15 * s, 5 * s), (12 * s, 10 * s), 300 * p, "#fff3df", target=target, shadow=False)
    lamp((0, -2 * s, 11 * s), (12 * s, 4 * s), 560 * p, "#fffaf2", target=target)
    lamp((9 * s, 5 * s, 5 * s), (3 * s, 10 * s), 700 * p, "#fff0d9", target=target)
    lamp((-9 * s, 5 * s, 3 * s), (3 * s, 10 * s), 600 * p, "#fff8ee", target=target)


def floor(z=0, catch=True, material=None, size=60):
    bpy.ops.mesh.primitive_plane_add(size=size, location=(0, 0, z))
    item = bpy.context.object
    if catch:
        item.is_shadow_catcher = True
    return finish(item, material, smooth=False)


def backdrop(color, depth=6, z=0, width=60, radius=3.5):
    """An endless sheet of one colour: floor and wall without an edge."""
    profile = [(-30, 0), (depth - radius, 0)]
    profile += [(depth - radius + math.sin(math.radians(a)) * radius, radius - math.cos(math.radians(a)) * radius) for a in range(6, 91, 6)]
    profile.append((depth, 40))
    vertices = [(x, y, z + h) for y, h in profile for x in (-width / 2, width / 2)]
    faces = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(len(profile) - 1)]
    mesh = bpy.data.meshes.new("backdrop")
    mesh.from_pydata(vertices, [], faces)
    item = link(bpy.data.objects.new("backdrop", mesh))
    return finish(item, paint(color, rough=0.75, coat=0, metal=0, soft=0) if isinstance(color, str) else color)


def camera(at, target=(0, 0, 0), fov=24, shift=(0, 0)):
    data = bpy.data.cameras.new("camera")
    data.sensor_fit, data.angle = "AUTO", math.radians(fov)
    data.shift_x, data.shift_y = shift
    item = link(bpy.data.objects.new("camera", data))
    item.location = at
    item.rotation_euler = (Vector(target) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = item
    return item


def shoot(name):
    scene = bpy.context.scene
    path = OUT / f"{name}.png"
    path.parent.mkdir(parents=True, exist_ok=True)
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)
    print(f"PICTURE {name}", flush=True)


def lowest(holder):
    bpy.context.view_layer.update()
    points = [child.matrix_world @ Vector(corner) for child in holder.children_recursive if child.type != "EMPTY" for corner in child.bound_box]
    return min(point.z for point in points)


def stand(holder, z=0):
    """Puts a group on the floor."""
    holder.location.z += z - lowest(holder)
    return holder


def books(rows, at=(0, 0, 0), turn=0, parent=None):
    """A pile from the lowest book up. Each row is (width, colour, turn)."""
    pile = group("books", at, (0, 0, turn), parent=parent)
    z = 0
    for index, (width, color, twist) in enumerate(rows):
        thick = 0.3 + 0.05 * (index % 2)
        one = group("book", (0, 0, z + thick / 2), (0, 0, twist), parent=pile)
        box((width - 0.06, width * 0.68, thick - 0.09), (0.02, -0.02, 0), "ivory", 0.01, parent=one)
        for side in (-1, 1):
            box((width, width * 0.72, 0.05), (0, 0, side * (thick / 2 - 0.025)), color, 0.02, parent=one)
        box((0.05, width * 0.72, thick), (-width / 2 + 0.025, 0, 0), color, 0.022, parent=one)
        box((width, 0.045, thick), (0, width * 0.36 - 0.02, 0), color, 0.02, parent=one)
        z += thick
    return pile


def pencil(length=2.4, at=(0, 0, 0), turn=(0, 0, 0), color="gold", parent=None):
    """Lies along x with the point on the right."""
    item = group("pencil", at, turn, parent=parent)
    column(0.15, length, (0, 0, 0), color, turn=(0, 90, 0), sides=6, round=0.012, parent=item)
    column(0.148, 0.4, (length / 2 + 0.2, 0, 0), "sand", top=0.045, turn=(0, 90, 0), sides=48, round=0, parent=item)
    column(0.05, 0.13, (length / 2 + 0.4, 0, 0), "ink", top=0.006, turn=(0, 90, 0), sides=32, round=0, parent=item)
    column(0.158, 0.2, (-length / 2 - 0.1, 0, 0), "steel" if color == "gold" else "gold", turn=(0, 90, 0), round=0.02, parent=item)
    column(0.15, 0.24, (-length / 2 - 0.3, 0, 0), "rust", turn=(0, 90, 0), round=0.05, parent=item)
    return item


def blur(focus, stop=0.35):
    """What lies behind the hero is slightly out of focus."""
    lens = bpy.context.scene.camera.data
    lens.dof.use_dof, lens.dof.focus_distance, lens.dof.aperture_fstop = True, focus, stop
