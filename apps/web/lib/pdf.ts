import { readFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

/** Writes a one-page PDF with the built-in Helvetica fonts. Receipts need no more than that. */
const CYRILLIC: Record<string, string> = {
  а: 'a',
  б: 'b',
  в: 'v',
  г: 'g',
  д: 'd',
  е: 'e',
  ё: 'yo',
  ж: 'j',
  з: 'z',
  и: 'i',
  й: 'y',
  к: 'k',
  л: 'l',
  м: 'm',
  н: 'n',
  о: 'o',
  п: 'p',
  р: 'r',
  с: 's',
  т: 't',
  у: 'u',
  ф: 'f',
  х: 'x',
  ц: 'ts',
  ч: 'ch',
  ш: 'sh',
  щ: 'sh',
  ъ: '’',
  ы: 'i',
  ь: '',
  э: 'e',
  ю: 'yu',
  я: 'ya',
  ў: 'o‘',
  қ: 'q',
  ғ: 'g‘',
  ҳ: 'h',
};
const WIN: Record<string, number> = { '‘': 0x91, '’': 0x92, ʻ: 0x91, ʼ: 0x92, '—': 0x97, '–': 0x96, '\u2212': 0x2d };
/** Helvetica has no Cyrillic letters, so names written in Cyrillic are transliterated. */
const encode = (text: string): string => {
  const latin = [...text]
    .map((char) => {
      const found = CYRILLIC[char.toLowerCase()];
      return found === undefined ? char : char === char.toLowerCase() ? found : found.charAt(0).toUpperCase() + found.slice(1);
    })
    .join('');
  return [...latin]
    .map((char) => {
      const code = WIN[char] ?? char.codePointAt(0)!;
      if (code > 0xff) return '?';
      return code > 0x7e || code < 0x20 ? `\\${code.toString(8).padStart(3, '0')}` : '\\()'.includes(char) ? `\\${char}` : char;
    })
    .join('');
};
export interface PdfLine {
  text: string;
  size?: number;
  bold?: boolean;
  gap?: number;
}
export const makePdf = (lines: PdfLine[]): Buffer => {
  let y = 780;
  const content = lines
    .map(({ text, size = 12, bold = false, gap = 10 }) => {
      y -= size + gap;
      return `BT /${bold ? 'B' : 'R'} ${size} Tf 60 ${y} Td (${encode(text)}) Tj ET`;
    })
    .join('\n');
  return writePdf(content, 595, 842);
};

const writePdf = (content: string, width: number, height: number, picture?: { data: Buffer; width: number; height: number }): Buffer => {
  const font = (name: string) => `<< /Type /Font /Subtype /Type1 /BaseFont /${name} /Encoding /WinAnsiEncoding >>`;
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /R 4 0 R /B 5 0 R >>${picture ? ' /XObject << /P 7 0 R >>' : ''} >> /Contents 6 0 R >>`,
    font('Helvetica'),
    font('Helvetica-Bold'),
    `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    ...(picture
      ? [
          `<< /Type /XObject /Subtype /Image /Width ${picture.width} /Height ${picture.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${picture.data.length} >>\nstream\n${picture.data.toString('latin1')}\nendstream`,
        ]
      : []),
  ];
  let file = '%PDF-1.4\n';
  const offsets = objects.map((object, index) => {
    const offset = file.length;
    file += `${index + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const start = file.length;
  file += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n${offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return Buffer.from(file, 'latin1');
};

interface Certificate {
  brand: string;
  title: string;
  name: string;
  lines: string[];
  footer: string[];
}
/** The drawn template of the school, as a JPEG that a PDF can hold as it is. */
const template = async () => {
  const { data, info } = await sharp(await readFile(path.join(process.cwd(), 'public/certificates/template.png')))
    .resize({ width: 2000 })
    .flatten({ background: '#ffffff' })
    .jpeg({ quality: 88 })
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width, height: info.height };
};
let picture: ReturnType<typeof template> | undefined;

/** A4 landscape: the template with centred text between its logo and its hills. */
export const makeCertificate = async ({ brand, title, name, lines, footer }: Certificate): Promise<Buffer> => {
  // The average Helvetica glyph width is close enough to centre short lines.
  const centred = (text: string, size: number, y: number, bold = false) =>
    `BT /${bold ? 'B' : 'R'} ${size} Tf ${Math.max(40, Math.round(421 - (text.length * size * (bold ? 0.56 : 0.5)) / 2))} ${y} Td (${encode(text)}) Tj ET`;
  const content = [
    'q 842 0 0 595 0 0 cm /P Do Q',
    '0.06 0.18 0.21 rg',
    centred(brand, 14, 446, true),
    centred(title, 38, 396, true),
    '0.05 0.42 0.45 rg',
    centred(name, name.length > 30 ? 26 : 34, 336, true),
    '0.06 0.18 0.21 rg',
    ...lines.map((line, index) => centred(line, 15, 292 - index * 24)),
    ...footer.map((line, index) => centred(line, 11, 196 - index * 17)),
  ].join('\n');
  return writePdf(content, 842, 595, await (picture ??= template()));
};
