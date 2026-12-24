"""Covers of the courses and games, the pictures of empty pages and the places behind the hero."""

import math

import bpy

import characters
import heroes
import kit
from kit import ball, backdrop, blur, books, box, camera, column, flat, group, load, melt, paint, pencil, ring, shoot, stand, star_points, tube, word

sin, cos, pi = math.sin, math.cos, math.pi


# Paper under warm lamps looks stronger than its colour, so the sheets are a little paler than the posters.
GROUNDS = {"accent": "#d9b47e", "cream": "#f1e6d2", "rust": "#94492a", "bronze": "#6a4a30", "umber": "#3c2a20", "ink": "#181415"}


def stage(width, height, ground, tall=5.4, high=1.95, samples=72, fov=20, rise=1.0):
    """A sheet of coloured paper with the lamps of the studio. `tall` units fit into the height of the picture."""
    kit.reset(width, height, samples, clear=False)
    backdrop(paint(f"ground-{ground}", GROUNDS[ground], rough=0.8, coat=0, metal=0, soft=0), depth=5)
    kit.studio(1.55, 0.92, (0, 0, high))
    far = tall / 2 / math.tan(math.radians(fov / 2)) * width / height
    camera((0, -far, high + rise), (0, 0, high), fov)


def cast(who, at, wear=(), spin=0, size=1.0):
    """A hero of the school on the scene."""
    holder = group(who, at, (0, 0, spin), size)
    before = set(bpy.context.scene.objects)
    heroes.CHARACTERS[who]()
    for name in wear:
        heroes.OUTFITS[name](who)
    for item in set(bpy.context.scene.objects) - before:
        if item.parent is None:
            item.parent = holder
    return holder


def pose(name, at, spin=0, size=1.0):
    holder = group(name, at, (0, 0, spin), size)
    before = set(bpy.context.scene.objects)
    characters.POSES[name](0.12)
    for item in set(bpy.context.scene.objects) - before:
        if item.parent is None:
            item.parent = holder
    return holder


def prop(name, at, turn=(0, 0, 0), size=0.6, ground=False, recolor=None):
    item = load(name, at, turn, size, recolor=recolor)
    return stand(item) if ground else item


def cup(at, size=1.0, color="ivory"):
    item = group("cup", at, size=size)
    profile = [(0.0, 0.05), (0.55, 0.05), (0.72, 0.16), (0.86, 0.5), (0.92, 1.45), (0.86, 1.47), (0.8, 1.42), (0.75, 0.55), (0.6, 0.24), (0.0, 0.2)]
    vertices, faces, sides = [], [], 96
    for radius, z in profile:
        vertices += [(cos(2 * pi * s / sides) * radius, sin(2 * pi * s / sides) * radius, z) for s in range(sides)]
    for row in range(len(profile) - 1):
        faces += [(row * sides + s, row * sides + (s + 1) % sides, (row + 1) * sides + (s + 1) % sides, (row + 1) * sides + s) for s in range(sides)]
    mesh = bpy.data.meshes.new("cup")
    mesh.from_pydata(vertices, [], faces)
    kit.finish(kit.link(bpy.data.objects.new("cup", mesh), item), color, item, subdivide=2)
    column(0.8, 0.02, (0, 0, 1.24), paint("tea", "#7a3a14", rough=0.08, coat=1), parent=item)
    tube([(0.84, 0, 1.2), (1.32, 0, 1.22), (1.4, 0, 0.72), (0.84, 0, 0.42)], 0.1, color, item)
    column(1.4, 0.07, (0, 0, 0.0), "ink", top=1.46, round=0.03, parent=item)
    ring(1.42, 0.03, (0, 0, 0.04), "gold", parent=item)
    ring(0.905, 0.028, (0, 0, 1.3), "gold", parent=item)
    for index, x in enumerate((-0.28, 0.1, 0.42)):
        points = [(x + 0.12 * sin(t * 1.5 + index), 0, 1.65 + t * 0.26) for t in range(6)]
        tube(points, 1, paint("steam", "#fffaf0", rough=0.9, coat=0, alpha=0.75), item, radii=[0.015, 0.055, 0.07, 0.06, 0.04, 0.01])
    return item


def bubble(text, at, wide=2.0, tall=1.1, color="ivory", ink="ink", left=True, size=0.55, turn=(0, 0, 0)):
    item = group("bubble", at, turn)
    side = -1 if left else 1
    shape = kit.rounded(wide, tall, 0.3)
    flat(shape, 0.3, (0, 0, 0), color, bevel=0.09, parent=item)
    flat([(side * wide * 0.3, -tall / 2 + 0.15), (side * wide * 0.08, -tall / 2 + 0.15), (side * wide * 0.34, -tall / 2 - 0.42)], 0.26, (0, 0, 0), color, bevel=0.05, parent=item)
    word(text, size, 0.08, (0, -0.19, 0), ink, parent=item)
    return item


# Courses ------------------------------------------------------------------------------------------------------------
def kids():
    stage(1280, 720, "accent")
    pose("wave", (0.35, 0.2, 0), 4, 1.02)
    prop("step-01", (-2.75, -0.1, 0), (0, 0, 6), 0.62, True)
    books([(1.9, "rust", 4), (1.6, "ink", -8), (1.35, "ivory", 10)], (3.1, 0.2, 0))
    flat(star_points(0.4), 0.2, (3.1, 0, 1.55), "gold", (8, 14, 0), bevel=0.05)


def a1():
    stage(1280, 720, "cream")
    cast("explorer", (-1.7, 0, 0), ("cap", "book"), 8, 1.03)
    bubble("Hello!", (1.75, 0.2, 3.1), 2.7, 1.2, "accent", "ink", True, 0.62, (0, -4, -6))
    prop("step-01", (2.2, 0.1, 0), (0, 0, -10), 0.42, True)
    books([(1.6, "bronze", -5), (1.3, "rust", 8)], (-3.85, 0.3, 0))


def a2():
    stage(1280, 720, "accent")
    cast("guide", (1.95, 0.2, 0), ("scarf",), -8, 1.03)
    cup((-1.15, -0.3, 0), 1.05)
    bubble("Tea?", (0.1, 0.8, 3.45), 1.7, 0.95, "ink", "gold", False, 0.5, (0, 3, 4))
    prop("step-06", (-3.35, 0.9, 0), (0, 0, 14), 0.54, True)


def b1():
    stage(1280, 720, "rust")
    cast("cat", (1.8, 0.1, 0), ("headphones",), -8, 1.03)
    heights = (0.7, 1.5, 1.0, 2.3, 3.0, 1.8, 2.5, 1.2, 0.8)
    for index, height in enumerate(heights):
        color = ("gold", "ivory", "ink")[index % 3]
        column(0.16, height, (-4.1 + index * 0.47, 0.2, 1.75), color, round=0.15)


def b2():
    stage(1280, 720, "ink", 5.6, 2.1)
    prop("book", (0, 0, 2.3), (0, 0, 0), 0.84)


def c1():
    stage(1280, 720, "bronze")
    cast("owl", (-1.8, 0, 0), ("glasses", "scarf"), 8, 1.03)
    pile = books([(3.0, "ink", 3), (2.7, "rust", -5), (2.4, "ivory", 4), (2.1, "ink", -3)], (2.1, 0.3, 0))
    prop("step-10", (2.0, 0.2, 2.35), (0, 0, -8), 0.6)
    return pile


def speaking():
    stage(1280, 720, "cream")
    cast("explorer", (1.9, 0.2, 0), ("jacket",), -8, 1.03)
    prop("step-04", (-1.6, 0, 1.95), (0, 0, 0), 0.72)
    bubble("Yes!", (-3.65, 0.4, 3.35), 1.6, 0.9, "ink", "gold", False, 0.48, (0, -5, 10))


def grammar():
    stage(1280, 720, "umber")
    cast("robot", (-1.9, 0.1, 0), (), 8, 1.0)
    prop("step-07", (1.75, 0.2, 1.95), (0, 0, -8), 0.66)


def vocabulary():
    stage(1280, 720, "accent")
    cast("fox", (-1.75, 0, 0), ("glasses",), 6, 1.0)
    prop("step-02", (1.95, 0.2, 2.0), (0, 0, -6), 0.72)


# Games --------------------------------------------------------------------------------------------------------------
def tile(text, at, color="ivory", ink="ink", size=1.0, turn=(0, 0, 0)):
    item = group("tile", at, turn, size)
    box((0.94, 0.3, 0.94), (0, 0, 0), color, 0.1, parent=item)
    if text:
        word(text, 0.72, 0.06, (0, -0.17, 0), ink, parent=item)
    return item


def heart(at, size, color):
    points = []
    for index in range(48):
        t = index / 48 * 2 * pi
        points.append((16 * sin(t) ** 3 / 17 * size, (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)) / 17 * size))
    return flat(points, size * 0.8, at, color, (0, 0, 0), bevel=size * 0.3)


def hangman():
    stage(800, 500, "cream", 4.6, 1.75, rise=0.8)
    for index, char in enumerate("HE__O"):
        x = (index - 2) * 1.2
        if char == "_":
            box((0.94, 0.4, 0.16), (x, 0, 0.62), "gold", 0.07)
        else:
            tile(char, (x, 0, 1.02), "ink", "gold", 1.08)
    for index in range(5):
        heart(((index - 2) * 0.86, 0.1, 2.85), 0.34, "rust" if index < 4 else "shade")


def live_quiz():
    stage(800, 500, "ink", 4.6, 1.75, rise=0.8)
    for index, (x, z, color, ink) in enumerate(((-1.95, 2.55, "accent", "ink"), (1.95, 2.55, "ivory", "ink"), (-1.95, 1.0, "rust", "ivory"), (1.95, 1.0, "bronze", "ivory"))):
        item = group("answer", (x, 0.3, z), (0, 0, 8 if x < 0 else -8))
        flat(kit.rounded(2.1, 1.2, 0.25), 0.34, (0, 0, 0), color, bevel=0.1, parent=item)
        word("ABCD"[index], 0.7, 0.08, (0, -0.2, 0), ink, parent=item)
    watch = group("watch", (0, -0.7, 1.75), (0, 0, 0))
    column(1.0, 0.34, (0, 0, 0), "gold", turn=(90, 0, 0), round=0.1, parent=watch)
    column(0.82, 0.05, (0, -0.17, 0), "ivory", turn=(90, 0, 0), parent=watch)
    column(0.13, 0.26, (0, 0, 1.1), "gold", parent=watch)
    column(0.24, 0.2, (0, 0, 1.3), "ink", round=0.05, parent=watch)
    for index in range(12):
        angle = index / 12 * 2 * pi
        box((0.05, 0.03, 0.16 if index % 3 == 0 else 0.09), (sin(angle) * 0.68, -0.2, cos(angle) * 0.68), "ink", 0.01, (0, math.degrees(angle), 0), watch)
    tube([(0, -0.24, 0), (0.3, -0.24, 0.42)], 0.04, "rust", watch)
    ball(0.09, (0, -0.24, 0), "ink", parent=watch)


def sentence_builder():
    stage(800, 500, "bronze", 4.6, 1.75, rise=0.8)
    for text, x, z, wide, color, ink, turn in (("I", -2.3, 2.45, 1.0, "ink", "gold", 3), ("like", -0.62, 2.45, 1.9, "ivory", "ink", -2), ("tea.", 1.6, 2.45, 2.0, "rust", "ivory", 2), ("We", -1.75, 1.0, 1.6, "ivory", "ink", -2), ("play.", 0.55, 1.0, 2.5, "ink", "ivory", 2)):
        item = group("word", (x, 0, z), (0, turn, 0))
        flat(kit.rounded(wide, 1.1, 0.22), 0.42, (0, 0, 0), color, bevel=0.1, parent=item)
        word(text, 0.68, 0.08, (0, -0.24, 0.02), ink, parent=item)
    item = pencil(1.5, (2.45, -0.5, 0.9), (0, 52, 0), "gold")
    return item


def bee(at, size=1.0, turn=(0, 0, 0)):
    item = group("bee", at, turn, size)
    trunk = ball(0.8, (0, 0, 0), "gold", (1.25, 0.95, 0.95), parent=item)
    trunk.modifiers.new("Fine", "SUBSURF").render_levels = 2
    trunk.modifiers["Fine"].levels = 2
    characters.two_tone(trunk, "accent", "ink", lambda x, y, z: 0.1 - min(abs(x - 0.05), abs(x - 0.45), abs(x - 0.82)))
    head = ball(0.58, (-1.05, -0.05, 0.12), "accent", parent=item)
    for x, z in ((-1.32, 0.2), (-0.98, 0.2)):
        ball(0.1, (x, -0.54 + abs(x + 1.1) * 0.2, z), paint("nose", rough=0.06, coat=1), (0.86, 0.5, 1.16), parent=item)
        ball(0.03, (x + 0.03, -0.6 + abs(x + 1.1) * 0.2, z + 0.05), paint("white", glow=0.6), parent=item)
    tube([(-1.24, -0.58, -0.06), (-1.15, -0.62, -0.11), (-1.06, -0.6, -0.06)], 0.02, "nose", item)
    for side in (-1, 1):
        tube([(-1.15, side * 0.15 - 0.1, 0.6), (-1.3, side * 0.22 - 0.1, 0.85), (-1.5, side * 0.28 - 0.1, 0.95)], 0.03, "ink", item)
        ball(0.075, (-1.5, side * 0.28 - 0.1, 0.95), "ink", parent=item)
        wing = ball(0.62, (0.05 + 0.3 * (side > 0), side * 0.25, 1.05), paint("wing", "#fffaf0", rough=0.12, coat=1, alpha=0.8), (0.62, 0.16, 1.1), (side * 14, 24 + side * 10, 0), item)
    column(0.13, 0.35, (1.12, 0, 0), "ink", top=0.005, turn=(0, 90, 0), round=0, parent=item)
    return head, wing


def spelling_bee():
    stage(800, 500, "umber", 4.6, 1.75, rise=0.8)
    for index, (column_, row, char) in enumerate(((0, 0, "B"), (1, 0, "E"), (0.5, 1, "E"), (1.5, 1, ""), (2, 0, ""), (1.5, -1, "S"), (0.5, -1, ""))):
        x, z = 0.55 + column_ * 1.22, 1.75 + row * 1.06
        cell = column(0.68, 0.45, (x, 0.2, z), "accent" if char else "bronze", turn=(90, 0, 0), sides=6, round=0.07)
        cell.rotation_euler = (pi / 2, 0, 0)
        if char:
            word(char, 0.66, 0.07, (x, -0.06, z), "ink")
    bee((-1.75, -0.2, 1.75), 0.92, (0, -6, 10))


def word_guess():
    stage(800, 500, "ink", 4.6, 1.75, rise=0.8)
    # The word is LEARN: gold is a letter in the wrong place, green is in the right one.
    for row, (guess, marks) in enumerate((("PLANE", "-o+oo"), ("TEACH", "-++--"), ("LEARN", "+++++"))):
        for index, (char, mark) in enumerate(zip(guess, marks)):
            tile(char, ((index - 2) * 1.14, 0, 2.95 - row * 1.16), {"-": "bronze", "o": "accent", "+": "olive"}[mark], "ink" if mark == "o" else "ivory", 1.04)


def word_match():
    stage(800, 500, "accent", 4.6, 1.75, rise=0.8)
    for text, z, color, ink in (("star", 2.7, "ivory", "ink"), ("cup", 0.95, "ink", "gold")):
        flat(kit.rounded(2.3, 1.15, 0.24), 0.32, (-1.95, 0, z), color, bevel=0.09)
        word(text, 0.66, 0.08, (-1.95, -0.19, z + 0.02), ink)
    flat(star_points(0.72), 0.34, (2.1, 0, 1.0), "gold", (0, 8, 0), bevel=0.09)
    cup((2.0, 0, 2.15), 0.62)
    tube([(-0.75, 0, 2.7), (0.1, -0.1, 2.6), (0.5, -0.1, 1.2), (1.35, 0, 1.0)], 0.05, "rust")
    tube([(-0.75, 0.1, 0.95), (0.0, 0.2, 1.05), (0.4, 0.2, 2.5), (1.1, 0.1, 2.65)], 0.05, "ink")


# Empty pages --------------------------------------------------------------------------------------------------------
def clear_stage(tall=4.3, high=1.95, samples=72):
    kit.reset(960, 720, samples)
    kit.studio(1.3, 0.88, (0, 0, high))
    kit.floor(0)
    far = tall / 2 / math.tan(math.radians(8)) * 960 / 720
    camera((0, -far, high + 0.8), (0, 0, high), 16)


def no_lessons():
    clear_stage()
    pose("sleep", (-0.95, 0, 0))
    books([(1.7, "rust", 4), (1.45, "ink", -6), (1.2, "ivory", 8)], (1.75, 0.1, 0))


def no_homework():
    clear_stage()
    pose("cheer", (-0.85, 0, 0), size=0.94)
    prop("step-09", (1.75, 0.3, 0), (0, 0, -8), 0.5, True)


def no_results():
    clear_stage()
    pose("thinking", (-1.0, 0, 0))
    glass = group("glass", (1.75, -0.2, 1.75), (0, 32, 0))
    ring(0.78, 0.13, (0, 0, 0), "gold", (90, 0, 0), glass)
    column(0.74, 0.05, (0, 0, 0), paint("pane", "#eaf6f7", rough=0.03, alpha=0.28, coat=1), turn=(90, 0, 0), parent=glass)
    column(0.13, 1.3, (0, 0, -1.55), "ink", round=0.06, parent=glass)
    column(0.16, 0.2, (0, 0, -0.95), "gold", round=0.04, parent=glass)


def offline():
    clear_stage()
    pose("sad", (-1.0, 0, 0))
    plug = group("plug", (1.6, 0, 2.1), (0, 28, 0))
    box((0.95, 0.6, 0.75), (0, 0, 0), "ink", 0.16, parent=plug)
    for x in (-0.24, 0.24):
        column(0.07, 0.42, (x, 0, 0.55), "gold", round=0.03, parent=plug)
    column(0.2, 0.3, (0, 0, -0.48), "ink", top=0.27, round=0.05, parent=plug)
    tube([(1.35, 0, 1.62), (1.1, 0.1, 0.9), (1.5, 0.2, 0.25), (2.2, 0.1, 0.1), (2.75, 0, 0.12)], 0.075, "ink")


def lost():
    clear_stage()
    pose("thinking", (-1.4, 0.1, 0))
    for index, char in enumerate("404"):
        word(char, 1.4, 0.36, (0.52 + index * 0.87, -0.3 + 0.1 * index, 0.58), "gold" if index != 1 else "ink", (0, (-7, 0, 9)[index], 0), bevel=0.05)


def broken():
    clear_stage()
    pose("sad", (-1.35, 0, 0))
    for x, z, size, color, twist in ((1.35, 1.75, 0.85, "gold", 0), (2.15, 0.72, 0.52, "ink", 14)):
        gear = group("gear", (x, 0, z), (0, twist, 0))
        points = []
        for step in range(80):
            angle = step / 80 * 2 * pi
            points.append((sin(angle) * size * (1.0 if step % 10 < 5 else 0.8), cos(angle) * size * (1.0 if step % 10 < 5 else 0.8)))
        flat(points, 0.34, (0, 0, 0), color, bevel=0.05, parent=gear)
        column(size * 0.36, 0.38, (0, 0, 0), "ivory" if color == "gold" else "gold", turn=(90, 0, 0), round=0.05, parent=gear)
        column(size * 0.16, 0.42, (0, 0, 0), "ink", turn=(90, 0, 0), round=0.03, parent=gear)


# Places behind the hero ---------------------------------------------------------------------------------------------
def place(ground=None, key=0.9, samples=64):
    """The same camera as for the hero, so both stand on the same floor."""
    characters.portrait(600, 720, samples, **heroes.VIEW)
    bpy.context.scene.render.film_transparent = False
    if ground:
        backdrop(paint(*ground, rough=0.9, coat=0) if isinstance(ground, tuple) else ground, depth=7)
    blur(17.4, 0.2)


def hill(x, y, wide, tall, color):
    return ball(1, (x, y, 0), color, (wide, wide * 0.5, tall))


def sunset():
    place("accent")
    ball(1.05, (1.35, 6.0, 3.75), paint("sun", "#f6d79a", glow=0.9), (1, 0.2, 1))
    box((9, 9, 0.1), (0, 1, -0.04), paint("umber", rough=0.8, coat=0), 0.01)
    hill(-2.6, 5.2, 3.6, 1.5, "bronze")
    hill(2.9, 4.6, 3.4, 1.15, "rust")
    hill(0, 3.4, 5.2, 0.55, "umber")


def classroom():
    place("cream")
    box((9, 9, 0.1), (0, 1, -0.04), paint("floor", "#9a6438", rough=0.5), 0.01)
    box((4.9, 0.14, 2.55), (0, 5, 3.0), "wood", 0.05)
    box((4.55, 0.1, 2.2), (0, 4.93, 3.0), paint("board", "#22302a", rough=0.8, coat=0), 0.02)
    chalk = paint("chalk", "#f4efe2", rough=0.9, coat=0)
    word("Aa Bb Cc", 0.62, 0.01, (-0.55, 4.86, 3.65), chalk, bevel=0.002)
    for x, z, wide in ((-1.35, 3.05, 1.5), (-1.55, 2.65, 1.1), (1.35, 3.05, 1.3), (1.2, 2.65, 1.6)):
        box((wide, 0.02, 0.05), (x, 4.86, z), chalk, 0.01)
    books([(1.3, "rust", 5), (1.1, "ink", -6), (0.95, "olive", 8)], (-1.9, 3.0, 0))
    globe = group("globe", (1.95, 3.2, 0))
    ball(0.52, (0, 0, 0.95), "teal", parent=globe)
    ring(0.6, 0.035, (0, 0, 0.95), "gold", (90, 0, 24), globe)
    column(0.36, 0.1, (0, 0, 0.05), "gold", parent=globe)
    column(0.05, 0.4, (0, 0, 0.25), "gold", parent=globe)


def beach():
    place("sky")
    box((30, 14, 0.1), (0, 9.2, 0.02), paint("sea", rough=0.12, coat=1), 0.01)
    ball(1, (0, -0.5, -0.45), paint("sand", rough=0.9, coat=0), (7, 3.6, 0.55))
    ball(0.62, (-1.35, 6.5, 4.0), paint("sun", "#f8dc98", glow=1.0), (1, 0.2, 1))
    trunk = [(1.95, 2.0, 0), (1.85, 2.0, 1.2), (1.6, 2.0, 2.4), (1.3, 2.0, 3.35)]
    tube(trunk, 1, "wood", radii=[0.2, 0.16, 0.14, 0.12])
    for index in range(8):
        angle = index / 8 * 2 * pi + 0.3
        x, y = cos(angle), sin(angle)
        leaf = tube([(1.3, 2.0, 3.35), (1.3 + x * 0.6, 2 + y * 0.6, 3.7), (1.3 + x * 1.15, 2 + y * 1.15, 3.5), (1.3 + x * 1.45, 2 + y * 1.45, 3.0)], 1, "leaf", radii=[0.06, 0.2, 0.17, 0.02])
    for x, y in ((1.2, 1.8), (1.45, 1.75)):
        ball(0.15, (x, y, 3.2), "umber")
    return leaf


def mountains():
    place(("air", "#cfdde2"))
    snow = paint("snow", "#ffffff", rough=0.7, coat=0)
    for x, y, wide, tall, color in ((-1.6, 5.8, 2.5, 3.9, "stone"), (1.75, 5.4, 2.2, 3.1, paint("rock", "#66757f")), (0.3, 6.4, 2.0, 4.4, paint("far", "#93a3ab"))):
        peak = column(wide, tall, (x, y, tall / 2), color, top=0.03, sides=6, round=0.03, turn=(0, 0, 12 * x))
        peak.data.shade_flat()
        share = 0.3
        cap = column(wide * share * 1.1, tall * share, (x, y - 0.03, tall * (1 - share / 2) + 0.03), snow, top=0.03, sides=6, round=0.02, turn=(0, 0, 12 * x))
        cap.data.shade_flat()
    box((9, 9, 0.1), (0, 1, -0.04), paint("leaf", rough=0.8, coat=0), 0.01)
    ball(1, (0, 3.4, -0.5), paint("leaf", rough=0.8, coat=0), (6.5, 2.4, 0.85))
    for x, y, size in ((-1.95, 2.6, 0.9), (-1.35, 3.1, 0.7), (1.9, 2.8, 1.0), (1.45, 3.3, 0.7)):
        for step in range(3):
            column(size * (0.55 - step * 0.13), size * 0.6, (x, y, 0.35 + size * (0.45 + step * 0.36)), paint("pine", "#3f5a36", rough=0.8), top=0.02, round=0.02)


def library():
    place("umber", samples=72)
    colors = ("rust", "ivory", "gold", "olive", "ink", "bronze", "teal", "accent")
    for level in range(4):
        z = 0.15 + level * 1.25
        box((6, 0.9, 0.12), (0, 4.6, z), "wood", 0.03)
        x, index = -2.6, level * 3
        while x < 2.6:
            wide = 0.16 + (index * 37 % 7) * 0.022
            tall = 0.78 + (index * 53 % 9) * 0.03
            if index % 11 != 7:
                box((wide - 0.015, 0.55, tall), (x + wide / 2, 4.45, z + 0.06 + tall / 2), colors[(index * 5 + level) % 8], 0.02)
                if index % 3 == 0:
                    box((wide - 0.005, 0.56, 0.05), (x + wide / 2, 4.445, z + 0.06 + tall * 0.75), "gold", 0.01)
            x, index = x + wide, index + 1
    box((6, 0.1, 5.4), (0, 5.05, 2.5), "bronze", 0.02)
    box((9, 9, 0.1), (0, 1, -0.04), paint("floor", "#7a4a2a", rough=0.4), 0.01)


def market():
    place("cream")
    box((9, 9, 0.1), (0, 1, -0.04), paint("ground", "#c79a62", rough=0.8, coat=0), 0.01)
    for index in range(10):
        x = -2.7 + index * 0.6
        stripe = paint("rust", rough=0.7, coat=0) if index % 2 else paint("ivory", rough=0.7, coat=0)
        box((0.6, 1.9, 0.06), (x, 4.0, 3.95), stripe, 0.01, (24, 0, 0))
        column(0.3, 0.06, (x, 3.12, 3.55), stripe, turn=(90, 0, 0), round=0.01)
    for x in (-2.6, 2.6):
        column(0.07, 4.2, (x, 3.3, 2.0), "wood")
    for side, colors in ((-1, ("rust", "accent")), (1, ("leaf", "ruby"))):
        for step, color in enumerate(colors):
            x = side * (1.35 + step * 0.95)
            box((0.9, 0.85, 0.35), (x, 3.3, 0.95), "wood", 0.04)
            fruit = paint(color, "#a3261f" if color == "ruby" else None, rough=0.3)
            for index in range(9):
                ball(0.17, (x - 0.27 + (index % 3) * 0.27, 3.05 + (index // 3) * 0.26, 1.2 + (0.1 if index == 4 else 0)), fruit)
    box((6, 1.1, 0.75), (0, 3.4, 0.38), "bronze", 0.04)


def city():
    place("night")
    ball(0.5, (1.35, 6.4, 4.0), paint("moon", "#fff1cf", glow=1.1), (1, 0.3, 1))
    lit = paint("window", "#f2c777", glow=1.6)
    for index, (x, y, wide, tall) in enumerate(((-2.0, 5.2, 1.0, 3.1), (-1.0, 5.8, 0.9, 4.1), (-0.05, 5.4, 0.95, 2.7), (0.9, 5.9, 0.85, 3.5), (1.85, 5.2, 1.05, 2.9))):
        box((wide, 0.9, tall), (x, y, tall / 2), paint(f"tower-{index % 2}", "#33426e" if index % 2 else "#2a3760"), 0.03)
        for row in range(int(tall / 0.42) - 1):
            for col in range(3):
                if (index * 7 + row * 5 + col * 3) % 4:
                    box((wide * 0.17, 0.03, 0.2), (x + (col - 1) * wide * 0.28, y - 0.46, 0.55 + row * 0.42), lit, 0.01)
    for x, y, z in ((-1.8, 7, 4.2), (-0.4, 7, 4.4), (0.3, 7, 3.9), (1.95, 7, 3.6), (-2.0, 7, 3.6)):
        ball(0.035, (x, y - 0.4, z), paint("star", "#fff1cf", glow=2))
    box((12, 9, 0.1), (0, 1, -0.05), paint("street", "#161d38", rough=0.3), 0.01)


def job(scene, name):
    def run():
        scene()
        shoot(name)

    return run


JOBS = {f"course-{f.__name__}": job(f, f"courses/{f.__name__}") for f in (kids, a1, a2, b1, b2, c1, speaking, grammar, vocabulary)}
JOBS |= {f"game-{name}": job(f, f"games/{name}") for name, f in {"hangman": hangman, "live-quiz": live_quiz, "sentence-builder": sentence_builder, "spelling-bee": spelling_bee, "word-guess": word_guess, "word-match": word_match}.items()}
JOBS |= {f"empty-{name}": job(f, f"empty/{name}") for name, f in {"no-lessons": no_lessons, "no-homework": no_homework, "no-results": no_results, "offline": offline, "404": lost, "500": broken}.items()}
JOBS |= {f"bg-{f.__name__}": job(f, f"hero/backgrounds/{f.__name__}") for f in (sunset, classroom, beach, mountains, library, market, city)}
