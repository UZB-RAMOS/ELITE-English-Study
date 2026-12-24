import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';
import path from 'node:path';
import { economyConfig } from '@voyage/shared';
import sharp from 'sharp';
import { env } from './env';
import { EXTENSIONS, localStorage, s3Storage, type Storage } from './storage-drivers';

export { fileExtension, MIME } from './storage-drivers';
const KEY = new RegExp(`^[a-z0-9]{10,40}/[0-9a-f-]{36}\\.(${EXTENSIONS.join('|')})$`);
const open = (): Storage => {
  const { STORAGE_DRIVER, STORAGE_DIR, S3_BUCKET, S3_REGION, S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY } = env();
  if (STORAGE_DRIVER === 'local') return localStorage(path.resolve(/* turbopackIgnore: true */ STORAGE_DIR));
  return s3Storage({ bucket: S3_BUCKET!, region: S3_REGION, endpoint: S3_ENDPOINT, accessKeyId: S3_ACCESS_KEY_ID!, secretAccessKey: S3_SECRET_ACCESS_KEY! });
};
let instance: Storage | undefined;
export const storage = (): Storage => (instance ??= open());

export const isFileKey = (key: string): boolean => KEY.test(key);
export const ownsFile = (userId: string, key: string): boolean => isFileKey(key) && key.startsWith(`${userId}/`);

/** `image`: covers and photos. `audio`: voices. `work`: everything a student may hand in. */
export const PURPOSES = ['image', 'audio', 'work'] as const;
export type UploadPurpose = (typeof PURPOSES)[number];
export const LIMITS: Record<UploadPurpose, number> = {
  image: 8 * 1024 * 1024,
  audio: economyConfig.recordings.maxBytes,
  work: economyConfig.uploads.maxBytes,
};

const startsWith = (data: Buffer, ...bytes: number[]) => bytes.every((byte, index) => data[index] === byte);
const text = (data: Buffer, from: number, to: number) => data.toString('latin1', from, to);
/** The type comes from the bytes, never from the name that the browser sent. */
export const sniff = (data: Buffer): string | null => {
  if (startsWith(data, 0x89, 0x50, 0x4e, 0x47)) return 'png';
  if (startsWith(data, 0xff, 0xd8, 0xff)) return 'jpg';
  if (text(data, 0, 4) === 'RIFF') return { WEBP: 'webp', WAVE: 'wav' }[text(data, 8, 12)] ?? null;
  if (text(data, 0, 5) === '%PDF-') return 'pdf';
  if (text(data, 0, 4) === 'OggS') return 'ogg';
  if (text(data, 0, 3) === 'ID3' || (data[0] === 0xff && (data[1]! & 0xe6) === 0xe2)) return 'mp3';
  if (startsWith(data, 0x1a, 0x45, 0xdf, 0xa3)) return 'webm';
  if (text(data, 4, 8) === 'ftyp') return text(data, 8, 11) === 'M4A' ? 'm4a' : 'mp4';
  if (startsWith(data, 0x50, 0x4b, 0x03, 0x04)) {
    const names = text(data, 0, Math.min(data.length, 200_000));
    if (!names.includes('[Content_Types].xml')) return 'zip';
    return names.includes('word/') ? 'docx' : names.includes('ppt/') ? 'pptx' : 'zip';
  }
  return null;
};
const PICTURES = ['png', 'jpg', 'webp'];
const VOICES = ['webm', 'ogg', 'wav', 'mp3', 'm4a', 'mp4'];

/** Images are decoded and written again, which drops EXIF data and hidden payloads. Returns null for anything not on the list. */
export const prepareUpload = async (data: Buffer, purpose: UploadPurpose): Promise<{ extension: string; data: Buffer } | null> => {
  const type = sniff(data);
  if (!type) return null;
  if (PICTURES.includes(type)) {
    if (purpose === 'audio') return null;
    try {
      const picture = sharp(data, { limitInputPixels: 40_000_000 }).rotate().resize(1600, 1600, { fit: 'inside', withoutEnlargement: true });
      return { extension: 'webp', data: await picture.webp({ quality: 82 }).toBuffer() };
    } catch {
      return null;
    }
  }
  if (purpose === 'image') return null;
  if (purpose === 'audio') {
    if (!VOICES.includes(type)) return null;
    // A recorder of the browser writes voices into the same containers as videos.
    return { extension: type === 'webm' ? 'weba' : type === 'mp4' ? 'm4a' : type, data };
  }
  return { extension: type, data };
};
export const newFileKey = (userId: string, extension: string): string => `${userId}/${randomUUID()}.${extension}`;

const WINDOW = 900;
const signature = (key: string, until: number, open: boolean) =>
  createHmac('sha256', env().SESSION_SECRET)
    .update(`file:${key}:${until}:${open ? 'open' : 'private'}`)
    .digest('base64url')
    .slice(0, 32);
/**
 * A link that works for 15 to 30 minutes. Make one only after the access check of the record it belongs to.
 * `open` links also work without an account: pictures and voices of the public contest gallery.
 */
export const fileUrl = (key: string, { open = false } = {}): string => {
  const until = (Math.floor(Date.now() / 1000 / WINDOW) + 2) * WINDOW;
  return `/api/files/${key}?until=${until}${open ? '&open=1' : ''}&sign=${signature(key, until, open)}`;
};
export const checkFileUrl = (key: string, query: URLSearchParams): 'open' | 'private' | null => {
  const [until, open] = [Number(query.get('until')), query.get('open') === '1'];
  const [given, real] = [Buffer.from(query.get('sign') ?? ''), Buffer.from(signature(key, until, open))];
  if (!(until > Date.now() / 1000) || given.length !== real.length || !timingSafeEqual(given, real)) return null;
  return open ? 'open' : 'private';
};
