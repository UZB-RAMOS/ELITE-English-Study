import { canReadFile } from '@voyage/db';
import { db } from '@/lib/db';
import { currentUser } from '@/lib/session';
import { checkFileUrl, fileExtension, isFileKey, MIME, storage } from '@/lib/storage';

/** A signed link proves that the page checked the access. Without one the file is checked here, for the owner and the staff. */
const mayRead = async (request: Request, key: string): Promise<boolean> => {
  const link = checkFileUrl(key, new URL(request.url).searchParams);
  if (link === 'open') return true;
  const user = await currentUser();
  return Boolean(user) && (link === 'private' || (await canReadFile(db(), user!, key)));
};
const INLINE = /^(image|audio|video)\//;

export const GET = async (request: Request, { params }: { params: Promise<{ key: string[] }> }) => {
  const key = (await params).key.join('/');
  const missing = () => new Response(null, { status: 404 });
  if (!isFileKey(key) || !(await mayRead(request, key))) return missing();
  const data = await storage().get(key);
  if (!data) return missing();
  const type = MIME[fileExtension(key)]!;
  const headers: Record<string, string> = {
    'Content-Type': type,
    'Cache-Control': 'private, max-age=1800',
    'X-Content-Type-Options': 'nosniff',
    'Accept-Ranges': 'bytes',
    // Documents are always downloaded, never opened inside the site's origin.
    ...(!INLINE.test(type) && { 'Content-Disposition': 'attachment' }),
  };
  // Players ask for a part of the file, for example after a jump to the middle of a recording.
  const range = /^bytes=(\d*)-(\d*)$/.exec(request.headers.get('range') ?? '');
  if (range && (range[1] || range[2])) {
    const from = range[1] ? Number(range[1]) : Math.max(0, data.length - Number(range[2]));
    const to = range[1] && range[2] ? Math.min(Number(range[2]), data.length - 1) : data.length - 1;
    if (from > to) return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${data.length}` } });
    return new Response(new Uint8Array(data.subarray(from, to + 1)), {
      status: 206,
      headers: { ...headers, 'Content-Range': `bytes ${from}-${to}/${data.length}` },
    });
  }
  return new Response(new Uint8Array(data), { headers });
};
