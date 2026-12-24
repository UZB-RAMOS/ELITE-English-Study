/** Creates .env from .env.example with random secrets for this computer. Never overwrites an existing file. */
import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';

const secret = () => randomBytes(32).toString('hex');
const text = readFileSync('.env.example', 'utf8').replace(/^(SESSION_SECRET|POSTGRES_PASSWORD|MINIO_PASSWORD)=$/gm, (line) => line + secret());
try {
  writeFileSync('.env', text, { flag: 'wx' });
  console.log('.env created');
} catch (error) {
  if (error.code !== 'EEXIST') throw error;
  console.log('.env already exists, nothing changed');
}
