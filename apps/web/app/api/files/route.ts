import { api, ApiError } from '@/lib/api';
import { scanner } from '@/lib/providers/scan';
import { fileUrl, LIMITS, newFileKey, prepareUpload, PURPOSES, storage } from '@/lib/storage';

/** Stops reading as soon as the limit is passed, whatever Content-Length claims. */
const readLimited = async (request: Request, limit: number): Promise<Buffer> => {
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of (request.body ?? []) as AsyncIterable<Uint8Array>) {
    size += chunk.byteLength;
    if (size > limit) throw new ApiError('FILE_TOO_LARGE');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
};

export const POST = api({ perMinute: 20 }, async ({ user, request }) => {
  const asked = new URL(request.url).searchParams.get('purpose');
  const purpose = PURPOSES.find((item) => item === asked);
  if (!purpose) throw new ApiError('BAD_REQUEST');
  const raw = await readLimited(request, LIMITS[purpose]);
  if (!(await scanner().isClean(raw))) throw new ApiError('FILE_INFECTED');
  const file = await prepareUpload(raw, purpose);
  if (!file) throw new ApiError('FILE_REJECTED');
  const key = newFileKey(user.id, file.extension);
  await storage().put(key, file.data);
  return { key, url: fileUrl(key) };
});
