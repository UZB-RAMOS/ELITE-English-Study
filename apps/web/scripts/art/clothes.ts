/**
 * Turns the photographs of the heroes into layers. For every garment Blender took two pictures: the garment alone, cut where the hero
 * hides it, and both together. What is darker in the second one than on the bare hero is the shadow of the garment.
 */
import sharp from 'sharp';

const [WIDTH, HEIGHT] = [600, 720];
/** Differences below this share are noise of the renderer. */
const NOISE = 0.035;
const pixels = async (file: string) => (await sharp(file).ensureAlpha().raw().toBuffer({ resolveWithObject: true })).data;
const soften = async (map: Float32Array, radius: number) => {
  const bytes = Buffer.from(Uint8Array.from(map, (value) => Math.round(value * 255)));
  const { data } = await sharp(bytes, { raw: { width: WIDTH, height: HEIGHT, channels: 1 } })
    .blur(radius)
    .extractChannel(0)
    .raw()
    .toBuffer({ resolveWithObject: true });
  return Float32Array.from(data, (value) => value / 255);
};

/** One garment with its shadow, as a picture that lies exactly over the bare hero. */
export const garment = async (bareFile: string, bothFile: string, onlyFile: string): Promise<Buffer> => {
  const [bare, both, only] = await Promise.all([bareFile, bothFile, onlyFile].map(pixels));
  const count = WIDTH * HEIGHT;
  const [shadow, known] = [new Float32Array(count), new Float32Array(count)];
  for (let i = 0; i < count; i++) {
    const at = i * 4;
    if (only![at + 3]! > 4 || bare![at + 3]! < 250 || both![at + 3]! < 250) continue;
    const light = bare![at]! + bare![at + 1]! + bare![at + 2]!;
    known[i] = 1;
    if (light > 12) shadow[i] = Math.min(0.9, Math.max(0, 1 - (both![at]! + both![at + 1]! + both![at + 2]!) / light));
  }
  // Under the soft edge of the garment nothing was measured, so the shadow is continued from its neighbours.
  const [near, weight] = await Promise.all([soften(shadow, 3), soften(known, 3)]);
  const result = Buffer.alloc(count * 4);
  for (let i = 0; i < count; i++) {
    const at = i * 4;
    const dark = known[i] ? shadow[i]! : weight[i]! > 0.04 ? near[i]! / weight[i]! : 0;
    const under = bare![at + 3]! < 250 ? 0 : Math.max(0, (dark - NOISE) / (1 - NOISE));
    const cover = only![at + 3]! / 255;
    const alpha = cover + under * (1 - cover);
    if (!alpha) continue;
    // The shadow is a very dark brown: black looks dirty on warm colours.
    const share = cover / alpha;
    for (const [channel, tone] of [20, 11, 5].entries()) result[at + channel] = Math.round(only![at + channel]! * share + tone * (1 - share));
    result[at + 3] = Math.round(alpha * 255);
  }
  return sharp(result, { raw: { width: WIDTH, height: HEIGHT, channels: 4 } })
    .png()
    .toBuffer();
};
