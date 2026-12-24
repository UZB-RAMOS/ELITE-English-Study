import { BRAND, pick, titleOf } from '@voyage/shared';
import { getLocale } from 'next-intl/server';
import { db } from '@/lib/db';
import { env } from '@/lib/env';

const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, '');
const escape = (text: string) => text.replace(/[\\;,]/g, '\\$&').replace(/\r?\n/g, '\\n');
/** Lines of a calendar file may hold 75 bytes; longer ones continue after a line break and a space. */
const fold = (line: string) => {
  let result = '';
  let size = 0;
  for (const char of line) {
    const bytes = Buffer.byteLength(char);
    if (size + bytes > 74) {
      result += '\r\n ';
      size = 1;
    }
    result += char;
    size += bytes;
  }
  return result;
};
/** Events are public information of the school, so the file needs no account. */
export const GET = async (_request: Request, { params }: { params: Promise<{ eventId: string }> }) => {
  const [event, locale] = [await db().event.findUnique({ where: { id: (await params).eventId }, include: { branch: true } }), await getLocale()];
  if (!event) return new Response(null, { status: 404 });
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    `PRODID:-//${BRAND.name}//Events//UZ`,
    'BEGIN:VEVENT',
    `UID:${event.id}@${new URL(env().APP_URL).hostname}`,
    `DTSTAMP:${stamp(event.updatedAt)}`,
    `DTSTART:${stamp(event.startsAt)}`,
    'DURATION:PT2H',
    `SUMMARY:${escape(titleOf(event, locale))}`,
    `DESCRIPTION:${escape(pick(event, 'description', locale))}`,
    ...(event.branch ? [`LOCATION:${escape([event.branch.name, event.branch.address].filter(Boolean).join(', '))}`] : []),
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return new Response(`${lines.map(fold).join('\r\n')}\r\n`, {
    headers: { 'Content-Type': 'text/calendar; charset=utf-8', 'Content-Disposition': 'attachment; filename="event.ics"' },
  });
};
