import { mkdtemp } from 'node:fs/promises';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { localStorage, s3Storage, type Storage } from '../lib/storage-drivers';

const files = new Map<string, { data: Buffer; type?: string }>();
let server: Server;
/** Speaks just enough of the S3 protocol to check what the driver sends. It does not check signatures. */
beforeAll(async () => {
  server = createServer(async (request, response) => {
    const chunks: Buffer[] = [];
    for await (const chunk of request) chunks.push(chunk as Buffer);
    const key = request.url!.split('?')[0]!;
    if (!request.headers.authorization?.startsWith('AWS4-HMAC-SHA256 Credential=test-id/')) return response.writeHead(403).end();
    if (request.method === 'PUT') files.set(key, { data: Buffer.concat(chunks), type: request.headers['content-type'] });
    if (request.method === 'DELETE') {
      files.delete(key);
      return response.writeHead(204).end();
    }
    const file = files.get(key);
    if (file) return response.writeHead(200).end(request.method === 'GET' ? file.data : undefined);
    return response
      .writeHead(404, { 'Content-Type': 'application/xml' })
      .end('<?xml version="1.0"?><Error><Code>NoSuchKey</Code><Message>none</Message></Error>');
  });
  await new Promise<void>((resolve) => {
    server.listen(0, '127.0.0.1', resolve);
  });
});
afterAll(() => {
  server.close();
});

const check = async (storage: Storage) => {
  const key = 'user1234567/0b0c5f4e-6f0a-4b8e-9f63-000000000000.webp';
  expect(await storage.get(key)).toBeNull();
  await storage.put(key, Buffer.from('picture'));
  expect((await storage.get(key))?.toString()).toBe('picture');
  await storage.remove(key);
  expect(await storage.get(key)).toBeNull();
};
test('files are written, read and removed on disk', async () => check(localStorage(await mkdtemp(path.join(tmpdir(), 'voyage-storage-')))));
test('files are written, read and removed through an S3 address', async () => {
  const { port } = server.address() as AddressInfo;
  const storage = s3Storage({ bucket: 'school', region: 'auto', endpoint: `http://127.0.0.1:${port}`, accessKeyId: 'test-id', secretAccessKey: 'test-secret' });
  await check(storage);
  await storage.put('user1234567/a.pdf', Buffer.from('%PDF-'));
  expect(files.get('/school/user1234567/a.pdf')?.type).toBe('application/pdf');
});
