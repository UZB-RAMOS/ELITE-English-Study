import { PerspectiveCamera, Scene, WebGLRenderer } from 'three';

/** Colours of a scene. They come from the poster the scene stands on, so a model always matches its tile. */
export interface Paint {
  ground: string;
  ink: string;
  deep: string;
  accent: string;
}
export interface SceneOptions {
  paint: Paint;
  /** Off for readers who asked for less motion: everything is in place at once and only turns when it is dragged. */
  motion: boolean;
  /** How much of the frame the model may fill; 1 fits all of it. */
  zoom?: number;
  /** Pixels of the screen for one CSS pixel. */
  density?: number;
  /** Called once when the device cannot keep up even with few pixels. */
  onSlow?: () => void;
  /** What the letters of the book spell, in capitals. */
  words?: string[];
  /** Keeps the drawing buffer. Needed only when a picture is taken. */
  still?: boolean;
  /** Hands the whole scene over. Needed only when the models go to Blender (scripts/blender). */
  inspect?: (scene: Scene, camera: PerspectiveCamera) => void;
}
export type Canvas = HTMLCanvasElement | OffscreenCanvas;
/** What the page can do with a running scene. */
export interface Stage {
  show: (index: number) => void;
  repaint: (paint: Paint) => void;
  resize: (width: number, height: number) => void;
  /** Off-screen scenes cost nothing. */
  run: (visible: boolean) => void;
  turn: (dx: number, dy: number) => void;
  /** Where the pointer is, -1 to 1 from the middle of the tile. */
  aim: (x: number, y: number) => void;
  /** Lets the letters of the book write another word. The other scenes have no letters to move. */
  spell: (word: string) => void;
  /** Something went well: one happy turn. */
  cheer: () => void;
  dispose: () => void;
}
interface Parts {
  fov: number;
  /** Radius around the target that has to stay in the frame. */
  reach: number;
  /** How much closer the camera may come in a wide frame. 1 for a scene that is as tall as it is wide. */
  wide?: number;
  /** Moves the scene by `step` seconds. Returns true while it needs more frames even without motion. */
  move: (step: number, clock: number) => boolean;
}
const MAX_RATIO = 1.75;
const MIN_RATIO = 0.8;
/** Average milliseconds of a frame: above the first the scene gets fewer pixels, above the second it gives up. */
const [HEAVY, HOPELESS] = [30, 45];
/** The first frames compile the shaders and say nothing about the device. */
const WARM_UP = 5;

/** Renderer, camera and the frame loop that all scenes share. */
export const openRuntime = (
  canvas: Canvas,
  { motion, zoom = 1, still = false, density = 1, onSlow, inspect }: SceneOptions,
  { fov, reach, wide = 1.16, move }: Parts,
) => {
  const renderer = new WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'low-power', preserveDrawingBuffer: still });
  renderer.setClearColor(0, 0);
  const scene = new Scene();
  const camera = new PerspectiveCamera(fov, 1, 1, 200);
  inspect?.(scene, camera);
  let [frame, last, clock, visible, distance] = [0, 0, 0, false, 40];
  let [ratio, slow, drawn, rested] = [still ? 2 : Math.min(density, MAX_RATIO), 16, 0, true];

  const tick = (now: number) => {
    frame = 0;
    // After a pause the time since the last frame means nothing.
    const real = rested ? 16 : now - last;
    rested = false;
    const step = Math.min(0.05, real / 1000);
    last = now;
    clock += step;
    // A weak graphics card gets fewer pixels, not fewer frames. When that is not enough, the page matters more than the model.
    if (++drawn > WARM_UP) slow = slow * 0.95 + Math.min(real, 250) * 0.05;
    if (slow > HEAVY && ratio > MIN_RATIO) {
      [ratio, slow] = [ratio * 0.75, 16];
      renderer.setPixelRatio(ratio);
    } else if (slow > HOPELESS && onSlow) return onSlow();
    const busy = move(step, clock);
    renderer.render(scene, camera);
    if (motion || busy) next();
  };
  const next = () => {
    if (!frame && visible) frame = requestAnimationFrame(tick);
  };
  const request = () => {
    if (!frame) rested = true;
    next();
  };
  return {
    renderer,
    scene,
    camera,
    request,
    distance: () => distance,
    /** One picture right now, outside of the loop. */
    draw: () => {
      move(0, clock);
      renderer.render(scene, camera);
    },
    resize: (width: number, height: number) => {
      renderer.setPixelRatio(ratio);
      renderer.setSize(width, height, false);
      camera.aspect = width / height;
      distance = reach / zoom / Math.tan((fov * Math.PI) / 360) / Math.min(wide, camera.aspect);
      camera.updateProjectionMatrix();
    },
    run: (seen: boolean) => {
      visible = seen;
      if (seen) return request();
      cancelAnimationFrame(frame);
      frame = 0;
    },
    dispose: () => {
      cancelAnimationFrame(frame);
      renderer.dispose();
    },
  };
};
