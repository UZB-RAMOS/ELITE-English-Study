import { isStaff } from '@voyage/db';
import { z } from 'zod';
import { allRows, importRows, resourceFor, saveRow, toCsv } from '@/lib/admin/store';
import { api } from '@/lib/api';
import { currentUser } from '@/lib/session';

const body = z.union([z.object({ row: z.record(z.string(), z.unknown()) }), z.object({ rows: z.array(z.record(z.string(), z.unknown())).min(1).max(1000) })]);
export const POST = api({ body }, async ({ user, params, body: input }) => {
  const resource = resourceFor(params.resource!, user);
  return 'rows' in input ? { count: await importRows(resource, user, input.rows) } : { id: await saveRow(resource, user, null, input.row) };
});

/** Download as CSV or JSON. The JSON file can be imported again. */
export const GET = async (request: Request, { params }: { params: Promise<{ resource: string }> }) => {
  const [user, { resource: key }] = await Promise.all([currentUser(), params]);
  if (!user || !isStaff(user.role)) return new Response(null, { status: 404 });
  try {
    const resource = resourceFor(key, user);
    const names = resource.fields.map((field) => field.name);
    const rows = (await allRows(resource, user)).map((row) => Object.fromEntries(names.map((name) => [name, row[name]])));
    const json = new URL(request.url).searchParams.get('format') === 'json';
    return new Response(json ? JSON.stringify(rows, null, 2) : toCsv(names, rows), {
      headers: {
        'Content-Type': json ? 'application/json; charset=utf-8' : 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${key}.${json ? 'json' : 'csv'}"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch {
    return new Response(null, { status: 404 });
  }
};
