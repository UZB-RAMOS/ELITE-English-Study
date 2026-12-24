/** How a model answers the reader: it sways, follows the pointer a little, spins when it is dragged and turns once when something went well. */
export const openPose = (motion: boolean) => {
  let [spin, speed, pitch, joy] = [0, 0, 0, 1];
  // The swaying begins at the angle of the picture that the model takes over from.
  const [wish, aim] = [
    { x: 0, y: 0 },
    { x: 0, y: 0 },
  ];
  return {
    /** `step` seconds later: angles around y and x, and how high the model jumps. */
    move: (step: number, clock: number) => {
      spin += speed * step;
      speed *= Math.exp(-step * 1.8);
      aim.x += (wish.x - aim.x) * Math.min(1, step * 5);
      aim.y += (wish.y - aim.y) * Math.min(1, step * 5);
      // Comes back to its face by itself.
      if (motion) {
        spin -= Math.sin(spin) * step * 0.9;
        pitch *= Math.exp(-step * 0.5);
      }
      joy = Math.min(1, joy + step / 1.1);
      const turn = 1 - (1 - joy) ** 3;
      return {
        yaw: (motion ? Math.sin(clock * 0.55 - 1.01) * 0.26 : -0.22) + spin + aim.x * 0.32 + (joy < 1 ? turn * Math.PI * 2 : 0),
        pitch: pitch + aim.y * 0.16,
        hop: joy < 1 ? Math.sin(joy * Math.PI) * 0.7 : 0,
        busy: Math.abs(speed) > 0.01 || joy < 1,
      };
    },
    turn: (dx: number, dy: number) => {
      spin += dx * 0.008;
      speed = dx * 0.3;
      pitch = Math.min(0.55, Math.max(-0.4, pitch + dy * 0.004));
    },
    aim: (x: number, y: number) => {
      wish.x = x;
      wish.y = y;
    },
    cheer: () => {
      if (motion) joy = 0;
    },
  };
};
/** Overshoots a little and settles, like something that was put down. */
export const settle = (share: number) => {
  const t = Math.min(1, Math.max(0, share)) - 1;
  return 1 + 2.1 * t ** 3 + 1.1 * t ** 2;
};
