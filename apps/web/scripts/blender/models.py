"""The live models of the site, photographed from the place of their own camera."""

import json

import kit

NAMES = [f"step-{n:02}" for n in range(1, 11)] + ["book", "book-oops", "stairs", "emblem"]
SIZES = {"book": 1400, "book-oops": 1400, "emblem": 1000}


def shoot(name):
    view = json.loads((kit.DATA / "models/cameras.json").read_text())[name]
    kit.reset(SIZES.get(name, 1200), SIZES.get(name, 1200), samples=96)
    kit.COLORS.update(accent=view["paint"]["accent"], deep=view["paint"]["deep"])
    kit.load(name)
    # The lamps of components/three/studio.ts, so that gold shines in the same places.
    kit.studio(1.15)
    # The camera looks down a little, so upright gold mirrors what stands low behind it: a wide, soft screen.
    kit.lamp((2, -17, -0.5), (16, 9), 520, "#fff3df", target=(0, 0, 0), shadow=False)
    if view["floor"] is not None:
        kit.floor(view["floor"])
    x, y, z = view["position"]
    kit.camera((x, -z, y), fov=view["fov"])
    kit.shoot(f"models/{name}")


JOBS = {name: (lambda name=name: shoot(name)) for name in NAMES}
