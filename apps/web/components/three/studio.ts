import {
  ACESFilmicToneMapping,
  BackSide,
  BoxGeometry,
  Color,
  DirectionalLight,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  PCFShadowMap,
  PlaneGeometry,
  PMREMGenerator,
  Scene,
  ShadowMaterial,
  type Texture,
  type WebGLRenderer,
} from 'three';
import type { Ink } from './kit';
import type { Paint } from './runtime';

/** A dark room with a few long lamps: gold is only as good as what it mirrors. */
const room = () => {
  const scene = new Scene();
  scene.add(new Mesh(new BoxGeometry(30, 30, 30), new MeshBasicMaterial({ color: '#6b4a2a', side: BackSide })));
  const lamp = (x: number, y: number, z: number, width: number, height: number, power: number, color = '#fff1d8') => {
    const panel = new Mesh(new PlaneGeometry(width, height), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) }));
    panel.position.set(x, y, z);
    panel.lookAt(0, 0, 0);
    scene.add(panel);
  };
  lamp(-7, 5, 11, 5, 12, 5);
  lamp(8, -2, 11, 3, 14, 3.4);
  lamp(0, 13, 3, 16, 5, 6);
  lamp(0, -12, 6, 14, 3, 2.4, '#ffd7a0');
  lamp(3, 2, 14, 4, 4, 1.6);
  lamp(13, 4, -4, 5, 12, 5);
  lamp(-13, -3, -4, 5, 12, 5);
  return scene;
};
/** What the gold mirrors, as one small texture. */
export const studioLight = (renderer: WebGLRenderer): Texture => {
  // Keeps the bright lamps golden instead of burning out to yellow.
  renderer.toneMapping = ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.25;
  const scene = room();
  const mirror = new PMREMGenerator(renderer);
  const { texture } = mirror.fromScene(scene, 0.02);
  mirror.dispose();
  scene.traverse((item) => {
    if (!(item instanceof Mesh)) return;
    item.geometry.dispose();
    (item.material as MeshBasicMaterial).dispose();
  });
  return texture;
};

/** Paper, lacquer and gold: the same few materials for every model. Two of them follow the poster of the tile. */
export const openPaints = (light: Texture) => {
  const solid = (color: string, roughness: number, metalness = 0, power = 0.55) =>
    new MeshStandardMaterial({ color, roughness, metalness, envMap: light, envMapIntensity: power });
  const materials: Record<Ink, MeshStandardMaterial> = {
    ivory: solid('#f7ead0', 0.6),
    shade: solid('#d9c19a', 0.65),
    gold: solid('#ebbd7a', 0.27, 1, 1.5),
    dark: solid('#1d1617', 0.34, 0.1, 0.8),
    accent: solid('#dfb06c', 0.42, 0.15, 0.8),
    deep: solid('#573d2a', 0.5, 0.05, 0.7),
  };
  for (const [name, material] of Object.entries(materials)) material.name = name;
  /** Colours glide to the next poster together with the tile. */
  const wishes = { accent: new Color('#dfb06c'), deep: new Color('#573d2a') };
  return {
    materials,
    repaint: (paint: Paint, at_once: boolean) => {
      wishes.accent.set(paint.accent);
      wishes.deep.set(paint.deep);
      if (!at_once) return;
      materials.accent.color.copy(wishes.accent);
      materials.deep.color.copy(wishes.deep);
    },
    glide: (step: number) => {
      const share = Math.min(1, step * 6);
      materials.accent.color.lerp(wishes.accent, share);
      materials.deep.color.lerp(wishes.deep, share);
    },
    dispose: () => {
      for (const material of Object.values(materials)) material.dispose();
      light.dispose();
    },
  };
};

/** One lamp with a soft shadow on an invisible floor. */
export const openFloor = (renderer: WebGLRenderer, scene: Scene, y: number) => {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFShadowMap;
  const sun = new DirectionalLight('#ffeccb', 1.9);
  sun.position.set(-4, 9, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1024, 1024);
  Object.assign(sun.shadow.camera, { left: -6, right: 6, top: 6, bottom: -6, near: 1, far: 26 });
  sun.shadow.normalBias = 0.03;
  sun.shadow.bias = -0.0005;
  sun.shadow.radius = 4;
  const material = new ShadowMaterial({ color: '#000000', opacity: 0.3 });
  const floor = new Mesh(new PlaneGeometry(40, 40).rotateX(-Math.PI / 2), material);
  floor.position.y = y;
  floor.receiveShadow = true;
  scene.add(sun, floor);
  return () => {
    floor.geometry.dispose();
    material.dispose();
    sun.dispose();
  };
};
