/** Draws a 1080 × 1920 picture and hands it to the system share sheet, or downloads it where sharing is missing. */
export interface ShareCard {
  kicker: string;
  title: string;
  text: string;
  footer: string;
}
const WIDTH = 1080;
const HEIGHT = 1920;
const wrap = (context: CanvasRenderingContext2D, text: string, limit: number, lines: number): string[] => {
  const result: string[] = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    const next = line ? `${line} ${word}` : word;
    if (context.measureText(next).width <= limit) {
      line = next;
      continue;
    }
    result.push(line);
    line = word;
    if (result.length === lines) return [...result.slice(0, -1), `${result.at(-1)}…`];
  }
  return [...result, line];
};
export const shareCard = async (card: ShareCard): Promise<void> => {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [WIDTH, HEIGHT];
  const context = canvas.getContext('2d')!;
  // A postcard in the colours of the theme that is on now.
  const probe = document.createElement('span');
  document.body.append(probe);
  const colour = (name: string) => {
    probe.style.color = `var(--${name})`;
    return getComputedStyle(probe).color;
  };
  const [paper, ink, frame, seal] = [colour('surface'), colour('text'), colour('primary'), colour('stamp')];
  probe.remove();
  context.fillStyle = frame;
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.fillStyle = paper;
  context.fillRect(44, 44, WIDTH - 88, HEIGHT - 88);
  context.strokeStyle = seal;
  context.lineWidth = 8;
  context.setLineDash([34, 22]);
  context.beginPath();
  context.moveTo(44, HEIGHT - 330);
  context.bezierCurveTo(360, HEIGHT - 520, 700, HEIGHT - 160, WIDTH - 190, HEIGHT - 420);
  context.stroke();
  context.setLineDash([]);
  context.beginPath();
  context.arc(WIDTH - 190, HEIGHT - 420, 34, 0, Math.PI * 2);
  context.stroke();
  context.fillStyle = ink;
  const family = getComputedStyle(document.body).fontFamily;
  context.font = `600 44px ${family}`;
  context.fillText(card.kicker, 90, 260);
  context.font = `800 92px ${family}`;
  let y = 400;
  for (const line of wrap(context, card.title, WIDTH - 180, 4)) {
    context.fillText(line, 90, y);
    y += 108;
  }
  context.font = `500 52px ${family}`;
  y += 24;
  for (const line of wrap(context, card.text, WIDTH - 180, 9)) {
    context.fillText(line, 90, y);
    y += 74;
  }
  context.font = `700 48px ${family}`;
  context.fillText(card.footer, 90, HEIGHT - 120);
  const blob = await new Promise<Blob>((done, fail) => {
    canvas.toBlob((value) => (value ? done(value) : fail(new Error('canvas'))), 'image/png');
  });
  const file = new File([blob], 'story.png', { type: 'image/png' });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] }).catch((error: Error) => {
      if (error.name !== 'AbortError') throw error;
    });
    return;
  }
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = file.name;
  link.click();
  URL.revokeObjectURL(link.href);
};
