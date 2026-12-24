"""The fox of the school and the other heroes: vinyl toys of one family, so clothes fit all of them."""

import math

import bpy
from mathutils import Vector

import kit
from kit import ball, box, capsule, column, flat, group, link, melt, paint, ring, star_points, tube

HEAD = 2.36  # height of the middle of the head
NECK = 1.5
sin, cos, pi = math.sin, math.cos, math.pi


def two_tone(item, first, second, inside, sharp=0.012):
    """Paints `second` where `inside(x, y, z)` is above zero. The border stays a clean line because it runs through the values."""
    bpy.context.view_layer.update()
    graph = bpy.context.evaluated_depsgraph_get()
    mesh = bpy.data.meshes.new_from_object(item.evaluated_get(graph))
    if item.type == "MESH":
        item.modifiers.clear()
        item.data = mesh
    else:  # a tube is a curve: a mesh takes its place
        solid = link(bpy.data.objects.new(item.name, mesh), item.parent)
        solid.matrix_basis = item.matrix_basis.copy()
        bpy.data.objects.remove(item)
        item = solid
    mesh.shade_smooth()
    values = mesh.attributes.new("tone", "FLOAT", "POINT")
    values.data.foreach_set("value", [inside(*v.co) for v in mesh.vertices])
    material = paint(first).copy()
    nodes, links = material.node_tree.nodes, material.node_tree.links
    shader = next(n for n in nodes if n.type == "BSDF_PRINCIPLED")
    tone, edge, mix = nodes.new("ShaderNodeAttribute"), nodes.new("ShaderNodeMapRange"), nodes.new("ShaderNodeMix")
    tone.attribute_name = "tone"
    edge.inputs["From Min"].default_value, edge.inputs["From Max"].default_value = -sharp, sharp
    mix.data_type = "RGBA"
    colors = [socket for socket in mix.inputs if socket.type == "RGBA"]
    colors[0].default_value, colors[1].default_value = (*kit.rgb(first), 1), (*kit.rgb(second), 1)
    links.new(tone.outputs["Fac"], edge.inputs["Value"])
    links.new(edge.outputs[0], mix.inputs[0])
    links.new(next(s for s in mix.outputs if s.type == "RGBA"), shader.inputs["Base Color"])
    mesh.materials.clear()
    mesh.materials.append(material)
    return item


def lying(x, z, reach=(1.04, 0.9, 0.92), out=0.0):
    """The point on the front of a head-shaped ball with these half axes."""
    a, b, c = reach
    rest = max(0.0, 1 - (x / a) ** 2 - (z / c) ** 2)
    return (x, -b * math.sqrt(rest) - out, z)


def eyes(head, mood="open", x=0.36, z=0.06, size=1.0, look=(0, 0), reach=(1.04, 0.9, 0.92), color="nose"):
    for side in (-1, 1):
        at = lying(side * x, z, reach)
        if mood in ("up", "down"):  # shut: a smile of joy or a line of sleep
            bow = 0.11 if mood == "up" else -0.09
            points = [lying(side * x + t * 0.15, z + bow * (1 - t * t) - bow / 2, reach, 0.015) for t in (-1, -0.6, -0.2, 0.2, 0.6, 1)]
            tube(points, 0.034, color, head)
            continue
        turn = (math.degrees(math.atan2(z, 0.9)) * -0.6, 0, side * 22)
        ball(0.15 * size, at, paint(color, rough=0.06, coat=1), (0.86, 0.5, 1.16), turn, head)
        shine = (at[0] + (0.045 + look[0]) * size, at[1] - 0.085 * size, at[2] + (0.065 + look[1]) * size)
        ball(0.042 * size, shine, paint("white", glow=0.6), (1, 0.5, 1), parent=head)
        ball(0.02 * size, (shine[0] - 0.09 * size, shine[1] + 0.004, shine[2] - 0.11 * size), paint("white", glow=0.4), (1, 0.5, 1), parent=head)


def smile(head, mood, y, z, width=0.13, color="nose"):
    if mood == "open":
        shape = [(cos(pi + pi * i / 24) * width * 1.15, sin(pi + pi * i / 24) * width * 1.35) for i in range(25)]
        flat(shape, 0.05, (0, y + 0.015, z), paint("mouth", "#5b1f1c", rough=0.5), bevel=0.02, parent=head)
        ball(0.075, (0, y - 0.012, z - width * 0.95), paint("tongue", "#e2776b"), (1.05, 0.35, 0.6), parent=head)
        return
    bow = {"smile": -0.07, "flat": -0.012, "sad": 0.075, "sleep": -0.035}[mood]
    points = [(t * width, y + 0.035 * t * t, z + bow * (1 - t * t)) for t in (-1, -0.6, -0.2, 0.2, 0.6, 1)]
    tube(points, 0.022, color, head)


def body(root, suit, trim, legs, skin, shoes="ink", arms=None, tummy=None):
    """Legs, coat and arms. `arms` are two lists of points from the shoulder to the hand."""
    parts = []
    for side in (-1, 1):
        capsule((side * 0.27, 0, 0.66), (side * 0.3, -0.02, 0.2), 0.215, 0.2, legs, root)
        shoe = ball(0.27, (side * 0.31, -0.1, 0.16), shoes, (0.92, 1.3, 0.62), parent=root)
        parts.append(shoe)
    torso = ball(0.66, (0, 0, 1.03), suit, (0.98, 0.84, 1.04), parent=root)
    if tummy:
        torso.scale = (1, 1, 1)
        torso.modifiers.new("Fine", "SUBSURF").render_levels = 2
        torso.modifiers["Fine"].levels = 2
        kit.place(torso, (0, 0, 1.03), (0, 0, 0), (0.98, 0.84, 1.04))
        bpy.context.view_layer.update()
        two_tone(torso, suit, tummy, lambda x, y, z: (0.34 - math.hypot(x, (z + 0.02) * 0.62)) if y < 0 else -1)
    if trim:
        ring(0.36, 0.11, (0, -0.02, NECK + 0.03), trim, (6, 0, 0), root, (1.1, 1, 0.9))
    for side, points in zip((-1, 1), arms or default_arms()):
        tube(points, 1, suit, root, radii=[0.17 + 0.03 * sin(pi * i / (len(points) - 1)) for i in range(len(points))])
        ball(0.19, points[-1], skin, parent=root)
    return torso


def arm(side, *points):
    return [(side * x, y, z) for x, y, z in points]


def default_arms():
    down = ((0.5, 0, 1.34), (0.7, -0.05, 1.12), (0.78, -0.16, 0.9))
    return [arm(-1, *down), arm(1, *down)]


ARMS = {
    "down": ((0.5, 0, 1.34), (0.7, -0.05, 1.12), (0.78, -0.16, 0.9)),
    "up": ((0.48, 0, 1.36), (0.95, -0.12, 1.5), (1.3, -0.25, 2.12)),
    "wave": ((0.48, 0, 1.36), (0.98, -0.12, 1.42), (1.36, -0.28, 2.0)),
    "chin": ((0.5, 0, 1.3), (0.78, -0.5, 1.02), (0.36, -0.98, 1.6)),
    "low": ((0.46, 0, 1.3), (0.56, -0.2, 1.05), (0.42, -0.52, 0.8)),
    "sleep": ((0.48, 0, 1.3), (0.6, -0.42, 1.04), (0.15, -0.74, 0.98)),
}


def chain(points, radii, count=26):
    """Balls along a smooth line, as (place, radius)."""
    result = []
    spans = len(points) - 1
    for index in range(count + 1):
        t = index / count * spans
        k = min(spans - 1, int(t))
        f = t - k
        p = [Vector(points[min(spans, max(0, k + d))]) for d in (-1, 0, 1, 2)]
        spot = 0.5 * (2 * p[1] + (p[2] - p[0]) * f + (2 * p[0] - 5 * p[1] + 4 * p[2] - p[3]) * f * f + (3 * p[1] - p[0] - 3 * p[2] + p[3]) * f**3)
        result.append((spot, radii[k] + (radii[k + 1] - radii[k]) * f))
    return result


def fox_tail(root, swing=0.0):
    points = [(0.1, 0.4, 0.62), (0.72, 0.72, 0.52), (1.2 + swing * 0.3, 0.72, 0.95), (1.28 + swing * 0.7, 0.6, 1.5), (1.02 + swing, 0.5, 1.98)]
    spots = chain(points, [0.14, 0.3, 0.42, 0.33, 0.06])
    tail = melt([ball(radius, spot) for spot, radius in spots], 0.035, 12)
    middle, tip = spots[17][0], (spots[-1][0] - spots[17][0]).normalized()
    two_tone(tail, "fur", "snow", lambda x, y, z: (Vector((x, y, z)) - middle).dot(tip) + 0.05 * sin(x * 22) * 0.6)
    tail.parent = root
    return tail


def fox_head(root, turn=(0, 0, 0), eye="open", mouth="smile", look=(0, 0), brow=None, at=(0, 0, 0), ears=0.0):
    head = group("head", (at[0], at[1], HEAD + at[2]), turn, parent=root)
    skull = [
        ball(0.93, (0, 0, 0), stretch=(1.1, 0.93, 0.92)),
        ball(0.46, (0, -0.66, -0.26), stretch=(0.96, 0.88, 0.66)),
        ball(0.42, (-0.66, -0.12, -0.3), stretch=(1.05, 0.9, 0.72)),
        ball(0.42, (0.66, -0.12, -0.3), stretch=(1.05, 0.9, 0.72)),
        # Tufts at the cheeks.
        column(0.2, 0.42, (-1.02, 0, -0.34), top=0.02, turn=(0, -112, 0), round=0),
        column(0.2, 0.42, (1.02, 0, -0.34), top=0.02, turn=(0, 112, 0), round=0),
    ]
    face = melt(skull, 0.032, 14)
    two_tone(face, "fur", "snow", lambda x, y, z: min(0.1 - 0.4 * math.exp(-((x / 0.24) ** 2)) - 0.12 * x * x - z, 0.42 - y))
    face.parent = head
    for side in (-1, 1):
        tilt = side * (19 + ears)
        ear = group("ear", (side * 0.53, 0.06, 0.42), (-4, tilt, side * -12), parent=head)
        shell = tube([(0, 0, 0), (0, 0, 0.45), (0, 0, 0.85), (0, 0, 1.2)], 1, "fur", radii=[0.47, 0.4, 0.21, 0.05])
        for bead in list(shell.children):
            bpy.data.objects.remove(bead)
        shell = two_tone(shell, "fur", "nose", lambda x, y, z: z - 0.84 + 0.03 * sin(x * 26))
        shell.parent, shell.scale = ear, (1, 0.56, 1)
        ball(0.055, (0, 0, 1.17), "nose", (1, 0.56, 1), parent=ear)
        inner = tube([(0, 0, 0.1), (0, 0, 0.42), (0, 0, 0.72), (0, 0, 0.94)], 1, "umber", radii=[0.3, 0.27, 0.14, 0.03])
        for bead in list(inner.children):
            bpy.data.objects.remove(bead)
        kit.place(inner, (0, -0.13, 0.04), (2, 0, 0), (1, 0.46, 1))
        inner.parent = ear
    eyes(head, eye, look=look)
    nose = (0, -1.075, -0.13)
    ball(0.115, nose, paint("nose", rough=0.12, coat=1), (1.3, 0.8, 0.86), parent=head)
    smile(head, mouth, -1.02, -0.36)
    if brow:
        for side in (-1, 1):
            inner, outer = brow
            points = [lying(side * (0.36 + t * 0.15), 0.36 + (inner + outer) / 2 + (outer - inner) / 2 * t + 0.02 * (1 - t * t), out=0.03) for t in (-1, -0.3, 0.3, 1)]
            tube(points, 0.036, "umber", head)
    return head


def fox_scarf(root, sway=0.0):
    knot = group("scarf", (0, 0, NECK + 0.06), (5, 0, 0), parent=root)
    ring(0.46, 0.17, (0, 0, 0), paint("bronze", rough=0.7, coat=0), parent=knot, stretch=(1.1, 1, 0.82))
    end = group("end", (0.3, -0.5, -0.05), (-12, 12 + sway, 0), parent=knot)
    box((0.3, 0.1, 0.72), (0, 0, -0.32), paint("bronze", rough=0.7, coat=0), 0.05, parent=end)
    for z in (-0.42, -0.54):
        box((0.306, 0.106, 0.055), (0, 0, z), paint("gold", rough=0.4), 0.012, parent=end)
    ball(0.17, (0.3, -0.48, -0.02), paint("bronze", rough=0.7, coat=0), (1, 0.7, 0.9), parent=knot)


def fox(arms=("down", "down"), wave=0.0, sway=0.0, bob=0.0, size=1, at=(0, 0, 0), spin=0, coat=False, hands=None, lean=0, **face):
    root = group("fox", at, (0, lean, spin), size)
    lines = [arm(side, *ARMS[name]) for side, name in zip((-1, 1), arms)]
    if hands:
        lines = [given or line for given, line in zip(hands, lines)]
    if wave:  # the raised right hand swings around its elbow
        x, y, z = lines[1][1]
        reach = Vector(lines[1][2]) - Vector((x, y, z))
        angle = math.radians(wave)
        lines[1][2] = (x + reach.x * cos(angle) + reach.z * sin(angle), y + reach.y, z - reach.x * sin(angle) + reach.z * cos(angle))
    if coat:
        body(root, "bronze", "snow", "fur", "nose", arms=lines)
    else:
        body(root, "fur", None, "fur", "nose", arms=lines, tummy="snow", shoes="nose")
        fox_scarf(root, sway * 20)
    fox_tail(root, sway)
    face["at"] = (0, 0, bob)
    fox_head(root, **face)
    return root


def zed(at, size, turn=0):
    kit.word("z", size, 0.09, at, "gold", (0, turn, 0))


def sparkle(at, size, material="gold", turn=0):
    flat(star_points(size), size * 0.4, at, material, (0, turn, 0), bevel=size * 0.1)


POSES = {
    "happy": lambda t=0: fox(bob=0.03 * sin(2 * pi * t), sway=0.1 * sin(2 * pi * t)),
    "wave": lambda t=0: fox(("down", "wave"), wave=16 * sin(4 * pi * t), sway=0.12 * sin(2 * pi * t), bob=0.02 * sin(2 * pi * t), turn=(0, 5 + 3 * sin(2 * pi * t), 0), mouth="open"),
    "cheer": lambda t=0: cheer(t),
    "thinking": lambda t=0: thinking(t),
    "sad": lambda t=0: sad(t),
    "sleep": lambda t=0: sleep(t),
}


def cheer(t):
    hop = abs(sin(2 * pi * t))
    lift = arm(1, *ARMS["up"])
    lift[2] = (1.3 - 0.12 * hop, -0.25, 2.12 + 0.12 * hop)
    left = [(-x, y, z) for x, y, z in lift]
    fox(("up", "up"), hands=(left, lift), at=(0, 0, 0.32 * hop), eye="up", mouth="open", sway=0.12 * sin(4 * pi * t), ears=-4 * hop)
    for index, (x, z, size) in enumerate(((-1.72, 2.95, 0.2), (1.78, 3.05, 0.17), (-1.5, 1.35, 0.11), (1.75, 1.7, 0.1), (0.1, 3.85, 0.12))):
        sparkle((x, 0.1, z + 0.08 * sin(2 * pi * (t + index / 5))), size, "gold" if index % 2 == 0 else "cream", 20 * sin(2 * pi * (t + index / 5)))


def thinking(t):
    fox(("down", "chin"), turn=(-4, -8 - 2 * sin(2 * pi * t), 6), look=(0.03, 0.03), mouth="flat", brow=(0.02, 0.07), sway=0.08 * sin(2 * pi * t))
    for index, (x, z, size) in enumerate(((1.28, 2.95, 0.09), (1.56, 3.24, 0.14), (1.86, 3.66, 0.26))):
        ball(size * (1 + 0.12 * sin(2 * pi * (t - index / 4))), (x, 0, z), "cream")


def sad(t):
    fox(("low", "low"), turn=(9, 0, 0), bob=-0.05 + 0.015 * sin(2 * pi * t), mouth="sad", brow=(0.1, -0.06), ears=26, sway=-0.05)
    drop = (t * 1.0) % 1
    ball(0.075, (-0.44, -1.02, 2.1 - 0.42 * drop), paint("tear", "#bfe4ef", rough=0.05, coat=1), (0.8, 0.8, 1.25))


def sleep(t):
    breath = sin(2 * pi * t)
    fox(("sleep", "sleep"), turn=(8, 9 + breath, 0), bob=-0.04 + 0.03 * breath, eye="down", mouth="sleep", ears=10)
    for index in range(3):
        way = (t + index / 3) % 1
        size = 0.2 + 0.32 * way
        if 0.04 < way < 0.96:
            zed((1.35 + 0.45 * way, 0, 2.55 + 1.2 * way), size * min(1, (1 - way) * 5, way * 8), 12)


def portrait(width, height, samples=64, high=2.06, tall=4.3, fov=16, spin=0):
    """A standing hero in the frame: `tall` units fit from the lower to the upper edge around the height `high`."""
    kit.reset(width, height, samples)
    kit.studio(1.15, 0.86, (0, 0, high))
    far = tall / 2 / math.tan(math.radians(fov / 2)) if height >= width else tall / 2 / math.tan(math.radians(fov / 2)) * width / height
    kit.camera((far * sin(math.radians(spin)), -far * cos(math.radians(spin)), high + 0.5), (0, 0, high), fov)


def mascot(pose, t=0, size=720, name=None, samples=80, ground=True):
    # The jumping fox needs more room above its ears.
    high, tall = (2.12, 4.8) if pose == "cheer" else (1.95, 4.35)
    portrait(size, size, samples, high=high, tall=tall)
    POSES[pose](t)
    if ground:
        kit.floor(0)
    kit.shoot(name or f"mascot/fox-{pose}")


FRAMES = 32


def loop(pose):
    """Two seconds that end where they began. finish.ts turns the pictures into one animated file."""
    for frame in range(FRAMES):
        mascot(pose, frame / FRAMES, 400, f"loops/{pose}/{frame:02}", 40)


JOBS = {f"fox-{pose}": (lambda pose=pose: mascot(pose, 0.12)) for pose in POSES}
JOBS |= {f"loop-{pose}": (lambda pose=pose: loop(pose)) for pose in POSES}
