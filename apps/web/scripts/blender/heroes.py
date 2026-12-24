"""The student's hero. Every garment is photographed on every character, so a layer already knows ears, wings and antennas."""

import math
import os

import bmesh
import bpy

import kit
from characters import HEAD, NECK, arm, ARMS, body, eyes, fox, lying, portrait, smile, two_tone
from kit import ball, box, column, flat, group, link, melt, paint, ring, star_points, tube, word

sin, cos, pi = math.sin, math.cos, math.pi
SIZE = (600, 720)
VIEW = {"high": 2.08, "tall": 4.85, "fov": 16}
GOLD, INK = "gold", "ink"


def shell(radii, keep, thick=0.07, material="hair", at=(0, 0, 0), parent=None, voxel=0.028, smooth=8):
    """A part of a thick egg shell with a round edge: hair, caps and coats."""
    bpy.ops.mesh.primitive_uv_sphere_add(segments=96, ring_count=64, radius=1)
    item = bpy.context.object
    item.data.transform(kit.Matrix.Diagonal((*radii, 1)))
    data = bmesh.new()
    data.from_mesh(item.data)
    bmesh.ops.delete(data, geom=[v for v in data.verts if not keep(*v.co)], context="VERTS")
    data.to_mesh(item.data)
    data.free()
    wall = item.modifiers.new("Wall", "SOLIDIFY")
    wall.thickness, wall.offset = thick, 1
    clay = item.modifiers.new("Clay", "REMESH")
    clay.mode, clay.voxel_size = "VOXEL", voxel
    soft = item.modifiers.new("Soft", "SMOOTH")
    soft.factor, soft.iterations = 0.5, smooth
    item.location = at
    return kit.finish(item, material, parent)


def blush(head, x=0.6, z=-0.17):
    for side in (-1, 1):
        spot = lying(side * x, z, out=-0.005)
        ball(0.12, spot, paint("blush", "#e8826f", alpha=0.45, coat=0), (1.1, 0.16, 0.7), (0, 0, side * 38), head)


def brows(head, color, z=0.36, x=0.36, tilt=0.03):
    for side in (-1, 1):
        points = [lying(side * (x + t * 0.13), z + tilt * (1 - t * t) - t * 0.02, out=0.02) for t in (-1, -0.3, 0.3, 1)]
        tube(points, 0.03, color, head)


def human(suit, trim, legs, skin, hair, shoes="ink"):
    root = group("hero")
    body(root, suit, trim, legs, skin, shoes)
    head = group("head", (0, 0, HEAD), parent=root)
    ball(1, (0, 0, 0), skin, (1.0, 0.88, 0.9), parent=head)
    for side in (-1, 1):
        ball(0.2, (side * 0.99, 0.02, -0.06), skin, (0.55, 0.8, 1.1), parent=head)
    eyes(head, z=0.0)
    ball(0.075, (0, -0.9, -0.15), skin, (1.15, 0.8, 0.85), parent=head)
    smile(head, "smile", -0.83, -0.33, 0.15)
    blush(head)
    brows(head, hair)
    return root, head


def fall(value, start, end):
    t = min(1, max(0, (value - start) / (end - start)))
    return t * t * (3 - 2 * t)


def explorer():
    root, head = human("rust", "cream", "umber", "skin", "hair")
    # Short hair that is combed to the side.
    cap = shell((1.02, 0.9, 0.92), lambda x, y, z: z > 0.5 - 0.95 * fall(y, -0.35, 0.35) + 0.1 * x, 0.09, "hair", parent=head)
    locks = [((-0.62, -0.62, 0.5), (-0.15, -0.86, 0.72), (0.5, -0.72, 0.62), (0.84, -0.42, 0.36)), ((-0.3, -0.5, 0.82), (0.1, -0.68, 0.92), (0.55, -0.5, 0.82), (0.86, -0.24, 0.5))]
    for lock in locks:
        tube(lock, 1, "hair", head, radii=[0.1, 0.18, 0.19, 0.07])
    tube([(-0.06, 0.0, 0.93), (0.06, -0.08, 1.03), (0.22, -0.14, 1.05)], 1, "hair", head, radii=[0.14, 0.09, 0.03])
    return root


def guide():
    root, head = human("olive", "cream", "ink", "tan", "black_hair")
    shell((1.02, 0.92, 0.93), lambda x, y, z: z > 0.52 - 1.6 * fall(y, -0.3, 0.12) - 0.3 * x * x, 0.1, "black_hair", parent=head)
    # Long hair behind the shoulders and a parting in the middle.
    melt([ball(0.62, (0, 0.5, -0.55), stretch=(1.35, 0.66, 1.1)), ball(0.4, (-0.62, 0.36, -0.85), stretch=(0.9, 0.8, 1.1)), ball(0.4, (0.62, 0.36, -0.85), stretch=(0.9, 0.8, 1.1))], 0.035, 10, "black_hair").parent = head
    for side in (-1, 1):
        tube([(0.02 * side, -0.62, 0.78), (side * 0.42, -0.74, 0.62), (side * 0.86, -0.48, 0.3), (side * 1.02, -0.16, -0.12)], 1, "black_hair", head, radii=[0.13, 0.19, 0.17, 0.08])
        ball(0.055, (side * 1.03, -0.1, -0.3), GOLD, parent=head)
    arc = (pi * i / 20 for i in range(21))
    tube([(cos(a) * 1.13, -0.3 * sin(a), 0.03 + 0.99 * sin(a)) for a in arc], 0.05, GOLD, head)
    return root


def under(cover, part):
    """Marks a raised part that a coat or a hat has to hide."""
    part["under"] = cover
    return part


def robot():
    root = group("hero")
    body(root, "slate", "steel", "slate", "steel", "ink")
    under("coat", flat(kit.rounded(0.62, 0.42, 0.1), 0.08, (0, -0.55, 1.08), "ink", (6, 0, 0), parent=root))
    for index, color in enumerate((GOLD, "mint", "cream")):
        under("coat", ball(0.06, (-0.18 + index * 0.18, -0.6, 1.08), paint(color, glow=0.5 if color == "mint" else 0), parent=root))
    head = group("head", (0, 0, HEAD), parent=root)
    box((1.98, 1.52, 1.52), (0, 0, 0), "steel", 0.46, parent=head)
    flat(kit.rounded(1.5, 0.94, 0.3), 0.1, (0, -0.74, 0.0), paint("screen", "#10201f", rough=0.08, coat=1), parent=head)
    for side in (-1, 1):
        ball(0.17, (side * 0.36, -0.8, 0.06), paint("mint", glow=1.4), (0.9, 0.2, 1.2), parent=head)
        column(0.26, 0.22, (side * 1.03, 0, 0), GOLD, turn=(0, 90, 0), round=0.05, parent=head)
    tube([(-0.15, -0.81, -0.22), (-0.07, -0.82, -0.27), (0.07, -0.82, -0.27), (0.15, -0.81, -0.22)], 0.03, paint("mint", glow=1.4), head)
    column(0.045, 0.4, (0, 0, 0.92), "slate", parent=head)
    ball(0.13, (0, 0, 1.18), GOLD, parent=head)
    return root


def owl():
    root = group("hero")
    down = ((0.5, 0, 1.36), (0.78, -0.02, 1.1), (0.8, -0.08, 0.72))
    body(root, "owl", None, "accent", "owl", "accent", arms=[arm(-1, *down), arm(1, *down)], tummy="snow")
    for row, count in enumerate((2, 3, 2)):
        for index in range(count):
            x, z = (index - (count - 1) / 2) * 0.24, 1.2 - row * 0.19
            tube([(x - 0.07, -0.57 + abs(x) * 0.12, z + 0.03), (x, -0.6 + abs(x) * 0.12, z - 0.03), (x + 0.07, -0.57 + abs(x) * 0.12, z + 0.03)], 0.022, "owl", root)
    head = group("head", (0, 0, HEAD), parent=root)
    ball(1, (0, 0, 0), "owl", (1.04, 0.9, 0.9), parent=head)
    for side in (-1, 1):
        tube([(side * 0.5, -0.1, 0.62), (side * 0.72, -0.12, 0.92), (side * 0.92, -0.1, 1.2)], 1, "umber", head, radii=[0.26, 0.19, 0.03])
        x, y, z = lying(side * 0.39, 0.04, (1.04, 0.9, 0.9))
        turn = (0, 0, side * 24)
        ball(0.45, (x, y + 0.02, z), "snow", (0.98, 0.3, 1), turn, head)
        ball(0.235, (x - side * 0.03, y - 0.09, z), paint("nose", rough=0.06, coat=1), (0.95, 0.4, 1.05), turn, head)
        ball(0.07, (x - side * 0.03 + 0.07, y - 0.185, z + 0.1), paint("white", glow=0.6), (1, 0.5, 1), parent=head)
    column(0.15, 0.32, (0, -0.98, -0.2), GOLD, top=0.015, turn=(155, 0, 0), round=0.03, parent=head)
    return root


def cat():
    root = group("hero")
    body(root, "accent", "cream", "cat", "cat", "ink")
    tube([(0.2, 0.45, 0.6), (0.9, 0.6, 0.45), (1.35, 0.55, 0.95), (1.2, 0.5, 1.55), (1.42, 0.45, 1.95)], 1, "cat", root, radii=[0.13, 0.15, 0.15, 0.14, 0.11])
    head = group("head", (0, 0, HEAD), parent=root)
    face = melt([ball(0.93, (0, 0, 0), stretch=(1.1, 0.93, 0.92)), ball(0.36, (-0.17, -0.66, -0.3), stretch=(1, 0.8, 0.72)), ball(0.36, (0.17, -0.66, -0.3), stretch=(1, 0.8, 0.72))], 0.032, 14)
    two_tone(face, "cat", "snow", lambda x, y, z: 0.34 - math.hypot(x * 0.82, (z + 0.36) * 1.25) if y < 0 else -1)
    face.parent = head
    for side in (-1, 1):
        ear = group("ear", (side * 0.56, 0.05, 0.46), (-4, side * 20, side * -12), parent=head)
        for color, size, y in (("cat", 1, 0), ("pink", 0.62, -0.15)):
            part = tube([(0, 0, 0), (0, 0, 0.36), (0, 0, 0.66), (0, 0, 0.86)], 1, color, radii=[0.45, 0.36, 0.17, 0.04])
            kit.place(part, (0, y, 0.04), (0, 0, 0), (size, 0.5 * size, size))
            part.parent = ear
        for index in range(3):
            tilt = (index - 1) * 0.12
            tube([(side * 0.55, -0.8, -0.24 + tilt * 0.4), (side * 0.92, -0.78, -0.22 + tilt), (side * 1.22, -0.66, -0.26 + tilt * 1.7)], 0.013, "white", head)
    eyes(head, z=0.05, size=1.05)
    ball(0.07, (0, -0.97, -0.2), "pink", (1.3, 0.8, 0.85), parent=head)
    smile(head, "smile", -0.93, -0.36, 0.12)
    under("hat", flat(star_points(0.2), 0.08, (0, -0.72, 0.56), GOLD, (-36, 0, 0), bevel=0.02, parent=head))
    return root


CHARACTERS = {"fox": lambda: fox(coat=True), "explorer": explorer, "guide": guide, "robot": robot, "owl": owl, "cat": cat}
# Where glasses sit: x and z of an eye, how far in front of the head, radius of a lens.
EYES = {"fox": (0.36, 0.06, -0.96, 0.27), "explorer": (0.36, 0.0, -0.94, 0.27), "guide": (0.36, 0.0, -0.94, 0.27), "robot": (0.36, 0.06, -0.92, 0.27), "owl": (0.4, 0.04, -1.03, 0.36), "cat": (0.36, 0.05, -0.96, 0.28)}


# Head ---------------------------------------------------------------------------------------------------------------
# Hair lifts the small hats that stand on top of the head.
LIFT = {"explorer": 0.24, "guide": 0.14, "robot": 0.05}
# Hats that go around the head need room for it as well.
ROOM = {"explorer": 1.14, "guide": 1.13}


def on_head(who=None):
    return group("hat", (0, 0, HEAD + LIFT.get(who, 0)))


def around_head(who):
    return group("hat", (0, 0, HEAD), size=ROOM.get(who, 1))


def cap(who):
    hat = around_head(who)
    shell((1.08, 0.97, 1.0), lambda x, y, z: z > 0.42, 0.06, "rust", parent=hat)
    visor = shell((1.02, 1.42, 0.3), lambda x, y, z: z > 0.02 and y < -0.72, 0.05, "umber", (0, 0, 0.38), hat, 0.024)
    visor.rotation_euler[0] = math.radians(7)
    ball(0.09, (0, 0, 1.07), "umber", (1, 1, 0.6), parent=hat)
    # The letter of the school in front: a sports cap, not a uniform.
    word("E", 0.44, 0.07, (0, -0.79, 0.75), "cream", (-44, 0, 0), bevel=0.014, parent=hat)


def beanie(who):
    hat = around_head(who)
    knit = paint("bronze", rough=0.8, coat=0)
    shell((1.07, 0.96, 1.04), lambda x, y, z: z > 0.45, 0.07, knit, parent=hat)
    ring(0.95, 0.15, (0, 0, 0.46), paint("cream", rough=0.85, coat=0), parent=hat, stretch=(1.09, 0.98, 0.95))
    for index in range(36):
        angle = index / 36 * 2 * pi
        x, y = cos(angle) * 1.18, sin(angle) * 1.075
        tube([(x * 0.99, y * 0.99, 0.34), (x * 1.015, y * 1.015, 0.46), (x * 0.99, y * 0.99, 0.58)], 0.03, paint("shade", rough=0.9, coat=0), hat)
    ball(0.24, (0, 0, 1.26), paint("cream", rough=0.95, coat=0), parent=hat)


def doppi(who):
    hat = on_head(who)
    lift = 0.7 if who == "explorer" else 0.6
    # Four soft walls that lean inwards.
    column(0.95, 0.5, (0, 0, lift + 0.25), "ink", top=0.8, turn=(0, 0, 45), round=0.09, sides=4, parent=hat)
    column(0.99, 0.13, (0, 0, lift + 0.03), "ink", top=0.98, turn=(0, 0, 45), round=0.03, sides=4, parent=hat)
    white = paint("white", rough=0.6, coat=0)
    for side in range(4):
        wall = group("wall", (0, 0, lift), (0, 0, 90 * side), parent=hat)
        for x in (-0.3, 0.3):
            pepper = [(0.0, -0.13), (0.1, -0.08), (0.12, 0.02), (0.06, 0.1), (0.02, 0.17), (-0.06, 0.2), (-0.03, 0.12), (-0.09, 0.04), (-0.1, -0.06)]
            flat([(px * (1 if x > 0 else -1), pz) for px, pz in pepper], 0.03, (x, -0.625, 0.29), white, (-12, 0, 0), bevel=0.01, parent=wall, smooth_line=True)
        for index in range(9):
            ball(0.028, ((index - 4) * 0.145, -0.7, 0.035), white, (1, 0.5, 1), parent=wall)


def headphones(who):
    hat = around_head(who)
    arc = [(cos(a) * 1.13, 0.02, sin(a) * 1.12 + 0.02) for a in (pi * i / 16 for i in range(17))]
    tube(arc, 0.075, "ink", hat)
    tube([(x * 0.985, y, z * 0.985) for x, y, z in arc[4:13]], 0.1, "umber", hat)
    for side in (-1, 1):
        column(0.36, 0.2, (side * 1.12, -0.02, -0.02), "ink", turn=(0, 90, 0), round=0.07, parent=hat)
        column(0.31, 0.12, (side * 1.25, -0.02, -0.02), GOLD, turn=(0, 90, 0), round=0.04, parent=hat)
        column(0.17, 0.05, (side * 1.32, -0.02, -0.02), "ink", turn=(0, 90, 0), round=0.02, parent=hat)


def partyhat(who):
    hat = on_head(who)
    cone = group("cone", (0, -0.05, 0.62 if who == "explorer" else 0.72), (6, 6, 0), parent=hat)
    column(0.52, 1.05, (0, 0, 0.5), "rust", top=0.03, round=0.02, parent=cone)
    for z in (0.12, 0.38, 0.62, 0.82):
        ring(0.5 * (1 - (z + 0.02) / 1.06) + 0.015, 0.035, (0, 0, z), GOLD, (0, 10, 0), cone)
    ball(0.13, (0, 0, 1.04), "cream", parent=cone)


def sunhat(who):
    hat = around_head(who)
    straw = paint("sand", rough=0.75, coat=0)
    # The hair of the boy stands up in front, so his hat has a taller crown.
    crown_size = (1.0, 0.97, 1.16) if who == "explorer" else (0.98, 0.9, 1.0)
    shell(crown_size, lambda x, y, z: z > 0.5, 0.06, straw, parent=hat)
    column(1.62, 0.07, (0, 0, 0.55), straw, top=1.58, round=0.03, parent=hat).scale = (1, 0.92, 1)
    for radius in (1.12, 1.3, 1.48):
        ring(radius, 0.018, (0, 0, 0.59), paint("shade", rough=0.8, coat=0), parent=hat, stretch=(1, 0.92, 1))
    ring(0.9, 0.09, (0, 0, 0.66), "rust", parent=hat, stretch=(1.04, 0.95, 0.9))


def crown(who):
    hat = on_head(who)
    points = []
    count = 7
    for index in range(count * 2):
        points.append((index / (count * 2), 0.56 if index % 2 == 0 else 0.26))
    steps = 168
    vertices, faces = [], []
    for step in range(steps):
        way = step / steps * count
        tip = 1 - abs((way % 1) * 2 - 1)
        angle = step / steps * 2 * pi - pi / 2 + pi / count
        top = 0.24 + 0.36 * tip**1.25
        for z, radius in ((0, 0.72), (top, 0.72 + 0.12 * top)):
            vertices.append((cos(angle) * radius, sin(angle) * radius * 0.95, z))
    for step in range(steps):
        a, b = step * 2, (step + 1) % steps * 2
        faces.append((a, b, b + 1, a + 1))
    mesh = bpy.data.meshes.new("crown")
    mesh.from_pydata(vertices, [], faces)
    item = link(bpy.data.objects.new("crown", mesh), hat)
    wall = item.modifiers.new("Wall", "SOLIDIFY")
    wall.thickness = 0.06
    kit.finish(item, GOLD, hat, bevel=0.015)
    item.location = (0, 0, 0.6)
    ring(0.72, 0.06, (0, 0, 0.62), GOLD, parent=hat, stretch=(1, 0.95, 1))
    for index in range(count):
        angle = (index + 0.5) / count * 2 * pi - pi / 2 + pi / count
        x, y = cos(angle), sin(angle) * 0.95
        ball(0.065, (x * 0.8, y * 0.8, 1.23), GOLD, parent=hat)
        ball(0.075, (x * 0.77, y * 0.77, 0.8), paint("ruby", "#a3261f" if index % 2 else "#1d1617", rough=0.05, coat=1), (1, 1, 1.25), parent=hat)


# Face ---------------------------------------------------------------------------------------------------------------
def glasses(who):
    x, z, y, r = EYES[who]
    face = on_head()
    for side in (-1, 1):
        turn = (90, 0, side * 14)
        ring(r, 0.035, (side * (x + 0.02), y - 0.03, z), GOLD, turn, face)
        tube([(side * (x + r), y + 0.03, z + 0.04), (side * 0.98, -0.45, z + 0.06), (side * 1.08, 0.0, z + 0.04)], 0.028, GOLD, face)
    tube([(-(x + 0.02 - r), y - 0.07, z + 0.03), (0, y - 0.13, z + 0.09), (x + 0.02 - r, y - 0.07, z + 0.03)], 0.03, GOLD, face)


def sunglasses(who):
    x, z, y, r = EYES[who]
    face = on_head()
    dark = paint("shades", "#0d0a0b", rough=0.04, coat=1)
    for side in (-1, 1):
        lens = kit.rounded(r * 2.2, r * 1.6, r * 0.62)
        flat(lens, 0.09, (side * (x + 0.02), y - 0.05, z), dark, (0, 0, side * 14), bevel=0.03, parent=face)
        tube([(side * (x + r), y + 0.02, z + 0.1), (side * 0.99, -0.45, z + 0.1), (side * 1.08, 0.0, z + 0.05)], 0.035, "ink", face)
    tube([(-0.16, y - 0.09, z + 0.12), (0, y - 0.13, z + 0.14), (0.16, y - 0.09, z + 0.12)], 0.035, GOLD, face)


# Body ---------------------------------------------------------------------------------------------------------------
TORSO = (0.66 * 0.98, 0.66 * 0.84, 0.66 * 1.04)


def coat(material, bottom=-0.5, thick=0.06, flare=0.0, opening=0.0, sleeves=True):
    root = group("coat")
    radii = tuple(r + 0.015 for r in TORSO)
    item = shell(radii, lambda x, y, z: z > bottom and z < 0.62 and not (y < 0 and abs(x) < opening * (1.2 - z * 0.5)), thick, material, (0, 0, 1.03), root, smooth=16)
    if flare:
        item.modifiers.clear()
        for vertex in item.data.vertices:
            low = max(0, 0.15 - vertex.co.z)
            vertex.co.x *= 1 + low * flare
            vertex.co.y *= 1 + low * flare
            vertex.co.z -= low * 0.35
        wall = item.modifiers.new("Wall", "SOLIDIFY")
        wall.thickness, wall.offset = thick, 1
        clay = item.modifiers.new("Clay", "REMESH")
        clay.mode, clay.voxel_size = "VOXEL", 0.028
        soft = item.modifiers.new("Soft", "SMOOTH")
        soft.factor, soft.iterations = 0.5, 8
    if sleeves:
        for side in (-1, 1):
            points = arm(side, *ARMS["down"])
            wrist = tuple(a + (b - a) * 0.72 for a, b in zip(points[1], points[2]))
            tube([points[0], points[1], wrist], 1, material, root, radii=[0.235, 0.255, 0.235])
    return root


def hoodie(_):
    root = coat("ivory")
    ring(0.4, 0.15, (0, 0.04, NECK + 0.04), "ivory", (12, 0, 0), root, (1.12, 1.05, 0.95))
    flat([(-0.3, -0.14), (0.3, -0.14), (0.24, 0.14), (-0.24, 0.14)], 0.07, (0, -0.615, 0.84), "shade", (8, 0, 0), bevel=0.03, parent=root)
    for side in (-1, 1):
        tube([(side * 0.12, -0.5, 1.42), (side * 0.13, -0.6, 1.28), (side * 0.12, -0.62, 1.14)], 0.022, GOLD, root)


def jacket(_):
    leather = paint("leather", "#241a18", rough=0.3, coat=0.7)
    root = coat(leather, bottom=-0.42, opening=0.12)
    for side in (-1, 1):
        flat([(0, 0), (side * 0.27, 0.06), (side * 0.3, -0.12), (side * 0.03, -0.36)][:: side], 0.07, (side * 0.07, -0.56, 1.47), leather, (-22, 0, side * 14), bevel=0.02, parent=root)
        tube([(side * 0.13, -0.5, 1.36), (side * 0.15, -0.61, 1.1), (side * 0.15, -0.56, 0.72)], 0.02, GOLD, root)
        box((0.2, 0.05, 0.03), (side * 0.38, -0.55, 0.92), GOLD, 0.012, (0, side * -12, side * 34), root)
    ring(0.42, 0.09, (0, 0.05, NECK + 0.02), leather, (12, 0, 0), root, (1.08, 1, 1.1))


def raincoat(_):
    slick = paint("slick", "#e0a63c", rough=0.16, coat=0.9)
    root = coat(slick, bottom=-0.48, flare=0.55)
    ring(0.4, 0.13, (0, 0.03, NECK + 0.03), slick, (10, 0, 0), root, (1.12, 1.05, 0.9))
    tube([(0, -0.52, 1.42), (0, -0.66, 1.1), (0, -0.7, 0.8), (0, -0.72, 0.52)], 0.018, paint("seam", "#a8721c"), root)
    for z, y in ((1.28, -0.645), (1.03, -0.69), (0.78, -0.72)):
        ball(0.06, (0.12, y, z), "umber", (1, 0.5, 1), parent=root)


def scarf(_):
    wool = paint("rust", rough=0.8, coat=0)
    knot = group("scarf", (0, 0, NECK + 0.06), (5, 0, 0))
    ring(0.47, 0.18, (0, 0, 0), wool, parent=knot, stretch=(1.12, 1.02, 0.85))
    end = group("end", (0.28, -0.56, -0.05), (-8, 9, 0), parent=knot)
    box((0.34, 0.11, 0.86), (0, 0, -0.4), wool, 0.05, parent=end)
    for z in (-0.36, -0.52, -0.68):
        box((0.346, 0.116, 0.06), (0, 0, z), paint("cream", rough=0.8, coat=0), 0.012, parent=end)
    ball(0.19, (0.28, -0.53, -0.02), wool, (1, 0.7, 0.9), parent=knot)


def medal(_):
    root = group("medal")
    for side in (-1, 1):
        flat([(side * 0.4, 0.4), (side * 0.26, 0.45), (-side * 0.05, 0.0), (side * 0.07, -0.03)][:: side], 0.03, (0, -0.585, 1.03), paint("rust", rough=0.6, coat=0), (-9, 0, 0), bevel=0.008, parent=root)
    column(0.25, 0.09, (0, -0.69, 0.9), GOLD, turn=(90, 0, 0), round=0.03, parent=root)
    ring(0.19, 0.02, (0, -0.74, 0.9), GOLD, (90, 0, 0), root)
    flat(star_points(0.14), 0.05, (0, -0.74, 0.9), "ink", bevel=0.01, parent=root)


# Back ---------------------------------------------------------------------------------------------------------------
def front(item):
    """This part lies over a coat, the rest of the garment hangs behind it."""
    for part in (item, *item.children_recursive):
        part["front"] = True
    return item


def backpack(_):
    root = group("pack")
    box((1.62, 0.62, 1.3), (0, 0.78, 1.1), "rust", 0.26, parent=root)
    box((1.2, 0.2, 0.55), (0, 1.12, 0.85), "umber", 0.09, parent=root)
    for side in (-1, 1):
        box((0.3, 0.42, 0.62), (side * 0.88, 0.76, 0.82), "umber", 0.12, parent=root)
        front(tube([(side * 0.4, 0.45, 1.5), (side * 0.4, -0.05, 1.62), (side * 0.41, -0.52, 1.32), (side * 0.45, -0.55, 0.95), (side * 0.6, -0.1, 0.72), (side * 0.6, 0.5, 0.75)], 0.075, "umber", root))
        front(box((0.17, 0.06, 0.1), (side * 0.43, -0.63, 1.08), GOLD, 0.02, (-4, 0, side * 24), root))
    tube([(-0.16, 0.75, 1.74), (0, 0.75, 1.9), (0.16, 0.75, 1.74)], 0.045, "umber", root)


def drape(material, stars=False):
    root = group("cape")
    rows, columns = 40, 120
    vertices, faces = [], []

    def point(u, v):
        # u runs from one side over the back to the other, v from the collar down.
        angle = math.radians(-14 + 208 * u)
        wide = 0.5 + 0.78 * v**0.8
        fold = 1 + 0.045 * v * sin(u * 2 * pi * 6.5)
        return (cos(angle) * wide * fold * 1.06, sin(angle) * wide * fold * 0.95 + 0.04, NECK + 0.08 - 1.32 * v)

    for row in range(rows + 1):
        for column_ in range(columns + 1):
            vertices.append(point(column_ / columns, row / rows))
    for row in range(rows):
        for column_ in range(columns):
            a = row * (columns + 1) + column_
            faces.append((a, a + 1, a + columns + 2, a + columns + 1))
    mesh = bpy.data.meshes.new("cape")
    mesh.from_pydata(vertices, [], faces)
    item = link(bpy.data.objects.new("cape", mesh), root)
    item.modifiers.new("Wall", "SOLIDIFY").thickness = 0.04
    kit.finish(item, material, root)
    front(ring(0.45, 0.085, (0, 0.02, NECK + 0.06), material, (6, 0, 0), root, (1.14, 1.04, 1)))
    front(ball(0.1, (0, -0.52, NECK + 0.0), GOLD, (1, 0.6, 1), parent=root))
    if stars:
        # The inner side of the cape faces the camera.
        for u, v, size in ((0.05, 0.4, 0.07), (0.04, 0.68, 0.11), (0.02, 0.93, 0.06), (0.95, 0.4, 0.07), (0.96, 0.68, 0.11), (0.98, 0.93, 0.06), (0.17, 0.95, 0.07), (0.83, 0.95, 0.07)):
            x, y, z = point(u, v)
            flat(star_points(size), 0.03, (x * 0.96, y - 0.06, z), GOLD, bevel=0.008, parent=root)


def cape(_):
    drape(paint("velvet", "#7e2f1d", rough=0.7, coat=0))


def star_cape(_):
    drape(paint("midnight", "#1f2145", rough=0.6, coat=0), True)


def balloons(_):
    root = group("balloons")
    hand = (-0.8, -0.3, 0.98)
    for (x, y, z), color, size in (((-1.62, 0.5, 3.3), "rust", 0.36), ((-1.2, 0.75, 3.95), GOLD, 0.34), ((-1.72, 0.7, 2.45), "ivory", 0.3)):
        shine = paint(f"balloon-{color}", kit.COLORS[color], rough=0.12, metal=0.75 if color == GOLD else 0, coat=1)
        ball(size, (x, y, z), shine, (0.92, 0.92, 1.16), parent=root)
        column(0.05, 0.08, (x, y, z - size * 1.2), shine, top=0.01, round=0, parent=root)
        tube([(x, y, z - size * 1.2), (x * 0.96, y * 0.6, (z + hand[2]) / 2), hand], 0.012, "cream", root)


# Hand ---------------------------------------------------------------------------------------------------------------
def book(_):
    root = group("book", (0.86, -0.42, 0.98), (-8, 10, -14))
    box((0.74, 0.17, 0.92), (0, 0, 0), "ivory", 0.02, parent=root)
    for y in (-0.105, 0.105):
        box((0.8, 0.045, 0.99), (-0.01, y, 0), "bronze", 0.02, parent=root)
    box((0.06, 0.25, 0.99), (-0.4, 0, 0), "bronze", 0.022, parent=root)
    word("ABC", 0.24, 0.03, (0.02, -0.135, 0.14), GOLD, bevel=0.005, parent=root)
    box((0.42, 0.02, 0.03), (0.02, -0.135, -0.12), GOLD, 0.005, parent=root)
    box((0.28, 0.02, 0.03), (0.02, -0.135, -0.22), GOLD, 0.005, parent=root)


def flag(_):
    root = group("flag", (0.82, -0.38, 0.95), (0, 7, 0))
    column(0.035, 2.0, (0, 0, 0.75), "wood", parent=root)
    ball(0.07, (0, 0, 1.78), GOLD, parent=root)
    rows, columns = 16, 40
    vertices = [(0.03 + 0.8 * c / columns, 0.09 * sin(c / columns * 2 * pi * 1.1) * (c / columns) ** 0.5, 1.68 - 0.62 * r / rows - 0.05 * sin(c / columns * 5)) for r in range(rows + 1) for c in range(columns + 1)]
    faces = [(r * (columns + 1) + c, r * (columns + 1) + c + 1, (r + 1) * (columns + 1) + c + 1, (r + 1) * (columns + 1) + c) for r in range(rows) for c in range(columns)]
    mesh = bpy.data.meshes.new("flag")
    mesh.from_pydata(vertices, [], faces)
    cloth = link(bpy.data.objects.new("flag", mesh), root)
    cloth.modifiers.new("Wall", "SOLIDIFY").thickness = 0.03
    kit.finish(cloth, paint("umber", rough=0.6, coat=0), root)
    word("E", 0.4, 0.05, (0.44, -0.1, 1.33), GOLD, (0, 0, -8), bevel=0.012, parent=root)


OUTFITS = {
    "cap": cap, "beanie": beanie, "doppi": doppi, "headphones": headphones, "partyhat": partyhat, "sunhat": sunhat, "crown": crown,
    "glasses": glasses, "sunglasses": sunglasses, "hoodie": hoodie, "jacket": jacket, "raincoat": raincoat, "scarf": scarf, "medal": medal,
    "backpack": backpack, "cape": cape, "balloons": balloons, "star-cape": star_cape, "book": book, "flag": flag,
}  # fmt: skip


def character(who, samples=64):
    portrait(*SIZE, samples, **VIEW)
    CHARACTERS[who]()


# Raised parts of a hero that would push through these garments. They are away while the garment is photographed.
COVERS = {"hat": ("cap", "beanie", "doppi", "partyhat", "sunhat", "crown"), "coat": ("hoodie", "raincoat")}


def alone(who):
    character(who, 96)
    kit.floor(0)
    kit.shoot(f"hero/{who}/plain")


def dressed(who):
    """Pictures per garment: both together, from which its shadow is taken, and the garment alone, where the hero cuts a hole.
    What is worn on the back comes in two parts, because a coat goes between them."""
    character(who, 48)
    scene = bpy.context.scene
    hero = [item for item in scene.objects if item.type in ("MESH", "CURVE", "FONT")]
    kit.shoot(f"hero/{who}/bare")
    only = os.environ.get("ONLY")
    for name, dress in OUTFITS.items():
        if only and name not in only.split(","):
            continue
        away = [item for item in hero if name in COVERS.get(item.get("under"), ())]
        for item in away:
            item.hide_render = True
        if away:
            kit.shoot(f"hero/{who}/{name}-bare")
        before = set(scene.objects)
        dress(who)
        kit.shoot(f"hero/{who}/{name}-both")
        for item in hero:
            item.is_holdout = True
        fresh = [item for item in scene.objects if item not in before]
        over = [item for item in fresh if item.get("front")]
        for part, hidden in (("only", over), ("front", [item for item in fresh if item not in over])) if over else (("only", []),):
            for item in hidden:
                item.hide_render = True
            kit.shoot(f"hero/{who}/{name}-{part}")
            for item in hidden:
                item.hide_render = False
        for item in hero:
            item.is_holdout = item.hide_render = False
        for item in set(scene.objects) - before:
            bpy.data.objects.remove(item)


def fitting(who, names):
    """A quick look at some garments together."""
    character(who, 32)
    for name in names:
        OUTFITS[name](who)
    kit.floor(0)
    kit.shoot(f"try/{who}-{'-'.join(names)}")


JOBS = {f"plain-{who}": (lambda who=who: alone(who)) for who in CHARACTERS}
JOBS |= {f"dress-{who}": (lambda who=who: dressed(who)) for who in CHARACTERS}
TRIES = [("fox", ["cap", "hoodie", "book"]), ("explorer", ["doppi", "jacket", "flag"]), ("guide", ["glasses", "scarf", "backpack"]), ("robot", ["crown", "cape", "medal"]), ("owl", ["glasses", "beanie", "balloons"]), ("cat", ["sunglasses", "headphones", "raincoat"]), ("fox", ["doppi", "star-cape", "glasses"]), ("guide", ["sunhat", "raincoat"]), ("explorer", ["partyhat", "backpack", "medal"])]
TRY = {f"try-{index}": (lambda who=who, names=names: fitting(who, names)) for index, (who, names) in enumerate(TRIES)}


class Jobs(dict):
    """`try-…` jobs run only when they are asked for by name."""

    def __missing__(self, key):
        return TRY[key]


JOBS = Jobs(JOBS)
