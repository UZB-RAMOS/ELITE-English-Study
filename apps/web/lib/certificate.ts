import type { CertificateBody } from '@voyage/db';
import { z } from 'zod';
import { db } from './db';

const titles = z.object({ titleUz: z.string(), titleRu: z.string(), titleEn: z.string() });
const schema = z.object({ team: z.string().nullable(), place: z.number(), contest: titles, topic: titles.nullable() });
export const certificateBody = (body: string): CertificateBody => schema.parse(JSON.parse(body));
export const readCertificate = async (code: string) => {
  const row = /^[2-9A-HJ-NP-Z]{12}$/.test(code)
    ? await db().certificate.findUnique({ where: { code }, include: { user: { select: { surname: true, name: true, publicName: true } } } })
    : null;
  return row && { ...row, ...certificateBody(row.body) };
};
