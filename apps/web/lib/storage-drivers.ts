import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import path from 'node:path';

/** Where uploaded bytes live. Keys look like `<userId>/<uuid>.<ext>`, so the owner is part of the key. */
export interface Storage {
  put: (key: string, data: Buffer) => Promise<void>;
  get: (key: string) => Promise<Buffer | null>;
  remove: (key: string) => Promise<void>;
}
export const MIME: Record<string, string> = {
  webp: 'image/webp',
  pdf: 'application/pdf',
  zip: 'application/zip',
  docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  weba: 'audio/webm',
  webm: 'video/webm',
  ogg: 'audio/ogg',
  wav: 'audio/wav',
  mp3: 'audio/mpeg',
  m4a: 'audio/mp4',
  mp4: 'video/mp4',
};
export const EXTENSIONS = Object.keys(MIME);
export const fileExtension = (key: string): string => key.slice(key.lastIndexOf('.') + 1);

export const localStorage = (folder: string): Storage => ({
  put: async (key, data) => {
    const file = path.join(folder, key);
    await mkdir(path.dirname(file), { recursive: true });
    await writeFile(file, data, { flag: 'wx' });
  },
  get: (key) =>
    readFile(path.join(folder, key)).catch((error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return null;
      throw error;
    }),
  remove: (key) => rm(path.join(folder, key), { force: true }),
});

export interface S3Config {
  bucket: string;
  region: string;
  endpoint?: string;
  accessKeyId: string;
  secretAccessKey: string;
}
/** Any S3-compatible service. The bucket stays private: files always pass through our access-checked route. */
export const s3Storage = ({ bucket, region, endpoint, accessKeyId, secretAccessKey }: S3Config): Storage => {
  const ready = import('@aws-sdk/client-s3').then((sdk) => ({
    sdk,
    // Path style and checksums only where required: many compatible services support nothing else.
    client: new sdk.S3Client({
      region,
      ...(endpoint && { endpoint, forcePathStyle: true }),
      credentials: { accessKeyId, secretAccessKey },
      requestChecksumCalculation: 'WHEN_REQUIRED',
      responseChecksumValidation: 'WHEN_REQUIRED',
    }),
  }));
  return {
    put: async (key, data) => {
      const { sdk, client } = await ready;
      await client.send(new sdk.PutObjectCommand({ Bucket: bucket, Key: key, Body: data, ContentType: MIME[fileExtension(key)] }));
    },
    get: async (key) => {
      const { sdk, client } = await ready;
      try {
        const { Body } = await client.send(new sdk.GetObjectCommand({ Bucket: bucket, Key: key }));
        return Body ? Buffer.from(await Body.transformToByteArray()) : null;
      } catch (error) {
        if (error instanceof sdk.NoSuchKey) return null;
        throw error;
      }
    },
    remove: async (key) => {
      const { sdk, client } = await ready;
      await client.send(new sdk.DeleteObjectCommand({ Bucket: bucket, Key: key }));
    },
  };
};
