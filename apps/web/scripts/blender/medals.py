"""Badges as enamel medals, and the things of the shop that are not clothes."""

import math

import bpy

import kit
from kit import ball, books, box, camera, column, flat, group, link, load, paint, pencil, ring, shoot, star_points, tube

sin, cos, pi = math.sin, math.cos, math.pi
ENAMEL = {"LEARNER": ("enamel-bronze", "#5a3a20"), "EXPLORER": ("enamel-rust", "#8e3f1f"), "PLAYER": ("enamel-ink", "#171214")}


def relief(icon, size, ground, at=(0, 0, 0), height=0.07, parent=None, clip=0.98):
    """A disc whose picture is raised and gilded. The masks come from prepare.ts."""
    steps = 420
    image = bpy.data.images.load(str(kit.DATA / f"masks/{icon}.png"), check_existing=True)
    image.colorspace_settings.name = "Non-Color"
    width = image.size[0]
    pixels = list(image.pixels[:])[::4]

    def value(u, v):
        x, y = u * (width - 1), v * (width - 1)
        x0, y0 = int(x), int(y)
        x1, y1 = min(width - 1, x0 + 1), min(width - 1, y0 + 1)
        fx, fy = x - x0, y - y0
        top = pixels[y0 * width + x0] * (1 - fx) + pixels[y0 * width + x1] * fx
        low = pixels[y1 * width + x0] * (1 - fx) + pixels[y1 * width + x1] * fx
        return top * (1 - fy) + low * fy

    # A soft slope between the ground and the picture, so that its edge catches light.
    field = [[value(c / steps, r / steps) for c in range(steps + 1)] for r in range(steps + 1)]
    for _ in range(3):
        field = [[(field[max(0, r - 1)][c] + field[min(steps, r + 1)][c] + field[r][max(0, c - 1)] + field[r][min(steps, c + 1)] + 2 * field[r][c]) / 6 for c in range(steps + 1)] for r in range(steps + 1)]
    index, vertices, tones = {}, [], []
    for r in range(steps + 1):
        for c in range(steps + 1):
            x, z = (c / steps - 0.5) * 2, (r / steps - 0.5) * 2
            if x * x + z * z > clip * clip:
                continue
            index[(r, c)] = len(vertices)
            rise = min(1, max(0, (field[r][c] - 0.1) / 0.8))
            vertices.append((x * size, -height * rise * rise * (3 - 2 * rise), z * size))
            tones.append(field[r][c] - 0.32)
    faces = [(index[(r, c)], index[(r, c + 1)], index[(r + 1, c + 1)], index[(r + 1, c)]) for r in range(steps) for c in range(steps) if all(k in index for k in ((r, c), (r, c + 1), (r + 1, c + 1), (r + 1, c)))]
    mesh = bpy.data.meshes.new("relief")
    mesh.from_pydata(vertices, [], faces)
    mesh.shade_smooth()
    mesh.attributes.new("tone", "FLOAT", "POINT").data.foreach_set("value", tones)
    item = link(bpy.data.objects.new("relief", mesh), parent)
    item.location = at
    enamel, gold = paint(*ground, rough=0.16, coat=1, metal=0), paint("gold", rough=0.22)
    material = enamel.copy()
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    other = next(n for n in gold.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    tone, edge, color = nodes.new("ShaderNodeAttribute"), nodes.new("ShaderNodeMapRange"), nodes.new("ShaderNodeMix")
    tone.attribute_name = "tone"
    edge.inputs["From Min"].default_value, edge.inputs["From Max"].default_value = -0.05, 0.05
    color.data_type = "RGBA"
    sockets = [socket for socket in color.inputs if socket.type == "RGBA"]
    sockets[0].default_value, sockets[1].default_value = shader.inputs["Base Color"].default_value, other.inputs["Base Color"].default_value
    links.new(tone.outputs["Fac"], edge.inputs["Value"])
    links.new(edge.outputs[0], color.inputs[0])
    links.new(next(s for s in color.outputs if s.type == "RGBA"), shader.inputs["Base Color"])
    links.new(edge.outputs[0], shader.inputs["Metallic"])
    mesh.materials.append(material)
    return item


def medal(icon, category):
    kit.reset(512, 512, 80)
    kit.studio(0.62, 0.95)
    # The medal is turned to the left, so this is the screen that its flat gold mirrors.
    kit.lamp((-4.4, -9, 2.4), (7, 7), 190, "#fff3df", shadow=False)
    coin = group("medal", turn=(-7, 0, -13))
    column(1.5, 0.24, (0, 0.05, 0), "gold", turn=(90, 0, 0), round=0.08, sides=160, parent=coin)
    ring(1.36, 0.085, (0, -0.08, 0), "gold", (90, 0, 0), coin)
    for index in range(56):
        angle = index / 56 * 2 * pi
        ball(0.036, (cos(angle) * 1.225, -0.09, sin(angle) * 1.225), "gold", parent=coin)
    ring(1.14, 0.03, (0, -0.085, 0), "gold", (90, 0, 0), coin)
    relief(icon, 1.14, ENAMEL[category], (0, -0.075, 0), 0.085, coin)
    camera((0, -9.6, 0.25), (0, 0, 0), 19.5)
    shoot(f"badges/badge-{icon}")


def shelf(ground="cream", tall=4.0, high=1.5):
    """Goods of the shop stand on the same paper as the covers."""
    from scenes import stage

    stage(800, 800, ground, tall, high, rise=0.9)


def sticker_pencil():
    shelf()
    pencil(2.0, (0.05, 0, 1.45), (0, 52, 0), "gold")


def sticker_book():
    shelf("accent")
    item = group("book", (0, 0, 1.45), (-6, 8, -24))
    box((1.75, 0.38, 2.25), (0, 0, 0), "ivory", 0.02, parent=item)
    for y in (-0.22, 0.22):
        box((1.9, 0.07, 2.42), (-0.03, y, 0), "ink", 0.035, parent=item)
    box((0.1, 0.51, 2.42), (-0.95, 0, 0), "ink", 0.045, parent=item)
    kit.word("ABC", 0.6, 0.05, (0, -0.27, 0.35), "gold", bevel=0.012, parent=item)
    box((1.0, 0.03, 0.05), (0, -0.265, -0.3), "gold", 0.012, parent=item)
    box((0.66, 0.03, 0.05), (0, -0.265, -0.5), "gold", 0.012, parent=item)


def sticker_lamp():
    shelf("bronze")
    item = group("lamp", (0, 0, 1.55), (0, 12, 0))
    glass = paint("bulb", "#ffd98a", rough=0.08, coat=1, glow=0.75)
    kit.melt([ball(0.82, (0, 0, 0.35)), column(0.62, 0.7, (0, 0, -0.32), top=0.7, round=0), column(0.4, 0.3, (0, 0, -0.75), round=0)], 0.035, 16, glass).parent = item
    for index in range(4):
        ring(0.37, 0.07, (0, 0, -0.98 - index * 0.13), "gold", parent=item)
    column(0.36, 0.55, (0, 0, -1.15), "gold", parent=item)
    column(0.26, 0.16, (0, 0, -1.5), "ink", top=0.34, round=0.04, parent=item)


def sticker_cap():
    shelf("rust")
    load("step-10", (0, 0, 1.55), (0, 0, -8), 0.66)


def shield():
    shelf("accent")
    kit.lamp((-7, -13, 4.5), (9, 9), 330, "#fff3df", target=(0, 0, 1.5), shadow=False)
    item = group("shield", (0, 0, 1.55), (-4, 0, -14))
    outline = [(0, 1.3), (0.55, 1.1), (1.1, 0.95), (1.1, 0.1), (0.95, -0.45), (0.6, -0.95), (0, -1.35), (-0.6, -0.95), (-0.95, -0.45), (-1.1, 0.1), (-1.1, 0.95), (-0.55, 1.1)]
    flat(outline, 0.36, (0, 0.05, 0), "gold", bevel=0.09, parent=item)
    flat([(x * 0.84, z * 0.84) for x, z in outline], 0.12, (0, -0.13, 0), paint("shield", "#171214", rough=0.18, coat=1), bevel=0.03, parent=item)
    relief("streak-week", 0.95, ("shield", "#171214"), (0, -0.195, 0.02), 0.09, item, 0.72)


def screen(ground, body, panel, main, second, text, round_, glow):
    """A little monitor that shows the colours of a theme."""
    shelf(ground, 4.2)
    item = group("screen", (0, 0, 1.85), (-3, 0, -13))
    flat(kit.rounded(3.3, 2.2, 0.16), 0.2, (0, 0.05, 0), "ink", bevel=0.05, parent=item)
    face = lambda color, power=glow: paint(f"px-{color}", color, rough=0.4, coat=0.4, glow=power)  # noqa: E731
    flat(kit.rounded(3.08, 1.98, 0.1), 0.03, (0, -0.06, 0), face(body, 0.5), bevel=0.01, parent=item)
    flat(kit.rounded(0.62, 1.7, round_), 0.04, (-1.12, -0.09, 0), face(panel, 0.6), bevel=0.01, parent=item)
    for index in range(4):
        flat(kit.rounded(0.4, 0.14, round_ * 0.5), 0.05, (-1.12, -0.11, 0.6 - index * 0.3), face(main if index == 0 else text), bevel=0.008, parent=item)
    flat(kit.rounded(2.05, 0.75, round_), 0.04, (0.35, -0.09, 0.47), face(main), bevel=0.01, parent=item)
    flat(kit.rounded(0.95, 0.82, round_), 0.04, (-0.2, -0.09, -0.44), face(second), bevel=0.01, parent=item)
    flat(kit.rounded(0.95, 0.82, round_), 0.04, (0.9, -0.09, -0.44), face(panel, 0.6), bevel=0.01, parent=item)
    column(0.12, 0.7, (0, 0.15, -1.35), "gold", parent=item)
    column(0.75, 0.09, (0, 0.1, -1.72), "gold", round=0.035, parent=item)


def theme_pixel():
    screen("cream", "#1b1030", "#35245a", "#ffd23f", "#4fe0bd", "#cbb8ff", 0.004, 0.8)


def theme_neon():
    screen("ink", "#08070f", "#1e1c33", "#2ce6ff", "#ff74c4", "#827cc0", 0.12, 1.3)


BADGES = {
    "LEARNER": "first-lesson ten-lessons first-homework perfect-quiz first-words word-collector good-listener brave-voice writer".split(),
    "EXPLORER": "always-here streak-week streak-month twenty-tasks all-sections review-week trio-ten".split(),
    "PLAYER": "first-win ten-wins flawless first-game ten-games first-typing fast-fingers contest-entry".split(),
}


def goods(scene, name):
    def run():
        scene()
        shoot(f"shop/{name}")

    return run


JOBS = {f"badge-{icon}": (lambda icon=icon, category=category: medal(icon, category)) for category, icons in BADGES.items() for icon in icons}
JOBS |= {name: goods(scene, name) for name, scene in {"sticker-pencil": sticker_pencil, "sticker-book": sticker_book, "sticker-lamp": sticker_lamp, "sticker-cap": sticker_cap, "streak-shield": shield, "theme-pixel": theme_pixel, "theme-neon": theme_neon}.items()}
