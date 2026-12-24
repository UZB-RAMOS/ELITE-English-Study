import { audit, DomainError, type Db } from '@voyage/db';
import { canonicalUz, titleOf, type Locale } from '@voyage/shared';
import { notFound } from 'next/navigation';
import { ApiError } from '@/lib/api';
import { db } from '@/lib/db';
import { requireUser, type SessionUser } from '@/lib/session';
import { isResource, RESOURCES, resourceSchema, type Field, type Resource } from './resources';

export type Row = Record<string, unknown> & { id: string };
interface Delegate {
  findMany: (args: object) => Promise<Row[]>;
  findFirst: (args: object) => Promise<Row | null>;
  count: (args: object) => Promise<number>;
  create: (args: object) => Promise<Row>;
  update: (args: object) => Promise<Row>;
  delete: (args: object) => Promise<Row>;
}
/** Model names come only from the RESOURCES constant, never from a request. */
const table = (client: object, model: string): Delegate => (client as Record<string, Delegate>)[model]!;
export const PAGE_SIZE = 25;

export const openResource = async (key: string): Promise<{ user: SessionUser; resource: Resource }> => {
  if (!isResource(key)) notFound();
  const resource: Resource = RESOURCES[key];
  return { user: await requireUser(...resource.roles), resource };
};
export const resourceFor = (key: string, user: SessionUser): Resource => {
  if (!isResource(key)) throw new ApiError('NOT_FOUND');
  const resource: Resource = RESOURCES[key];
  if (!resource.roles.includes(user.role)) throw new ApiError('FORBIDDEN');
  return resource;
};

interface Source {
  model: string;
  where?: (user: SessionUser) => object;
  include?: object;
  label?: (row: Row, locale: Locale) => string;
}
const own = (user: SessionUser) => (user.role === 'SUPER_ADMIN' ? {} : { branchId: user.branchId ?? '-' });
const title = (row: unknown, locale: Locale) => titleOf(row as Parameters<typeof titleOf>[0], locale);
const part = (row: Row, name: string) => row[name] as Row;
const lessonLabel = (row: Row, locale: Locale) => `${title(part(part(row, 'module'), 'course'), locale)}: ${title(row, locale)}`;
const inCourse = { module: { include: { course: true } } };
/** Where the choices of a relation field come from. Models that are not listed show their own title. */
const SOURCES: Record<string, Source> = {
  teacher: {
    model: 'user',
    where: (user) => ({ role: 'TEACHER', active: true, ...own(user) }),
    label: (row) => `${String(row.surname)} ${String(row.name)}`,
  },
  branch: { model: 'branch', where: (user) => (user.role === 'SUPER_ADMIN' ? {} : { id: user.branchId ?? '-' }), label: (row) => String(row.name) },
  module: { model: 'module', include: { course: true }, label: (row, locale) => `${title(part(row, 'course'), locale)}: ${title(row, locale)}` },
  lesson: { model: 'lesson', include: inCourse, label: lessonLabel },
  quiz: { model: 'quiz', include: { lesson: { include: inCourse } }, label: (row, locale) => lessonLabel(part(row, 'lesson'), locale) },
};
/** Choices of every relation field, already limited to what this person may use. */
export const relationOptions = async (resource: Resource, user: SessionUser, locale: Locale): Promise<Record<string, { id: string; label: string }[]>> => {
  const relations = resource.fields.filter((field): field is Extract<Field, { type: 'relation' }> => field.type === 'relation');
  const lists = await Promise.all(
    relations.map(async ({ model }) => {
      const { model: name, where, include, label = title }: Source = SOURCES[model] ?? { model };
      const rows = await table(db(), name).findMany({ where: where?.(user) ?? {}, take: 2000, ...(include && { include }) });
      return rows.map((row) => ({ id: row.id, label: label(row, locale) })).sort((a, b) => a.label.localeCompare(b.label));
    }),
  );
  return Object.fromEntries(relations.map((field, index) => [field.name, lists[index]!]));
};

const listWhere = (resource: Resource, user: SessionUser, query: string) => ({
  AND: [
    resource.scope?.(user) ?? {},
    query && resource.search ? { OR: resource.search.map((field) => ({ [field]: { contains: query, mode: 'insensitive' } })) } : {},
  ],
});
export const listRows = async (resource: Resource, user: SessionUser, query: string, page: number, sort?: { field: string; direction: 'asc' | 'desc' }) => {
  const where = listWhere(resource, user, query);
  const sortable = sort && resource.fields.some((field) => field.name === sort.field && field.list && field.type !== 'json');
  const [rows, total] = await Promise.all([
    table(db(), resource.model).findMany({
      where,
      orderBy: sortable ? [{ [sort.field]: sort.direction }] : resource.order,
      skip: page * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
    table(db(), resource.model).count({ where }),
  ]);
  return { rows, total };
};
export const allRows = (resource: Resource, user: SessionUser) =>
  table(db(), resource.model).findMany({ where: listWhere(resource, user, ''), orderBy: resource.order, take: 20_000 });
export const findRow = (resource: Resource, user: SessionUser, id: string) =>
  table(db(), resource.model).findFirst({ where: { AND: [{ id }, resource.scope?.(user) ?? {}] } });

const known = (error: unknown): never => {
  const code = (error as { code?: string }).code;
  if (code === 'P2002') throw new DomainError('ALREADY_DONE');
  if (code === 'P2003') throw new DomainError('INVALID_STATE');
  throw error;
};
const parse = (resource: Resource, input: unknown) => {
  const parsed = resourceSchema(resource).safeParse(input);
  if (!parsed.success) throw new ApiError('BAD_REQUEST', Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), [issue.message]])));
  const wrong = resource.check?.(parsed.data);
  if (wrong) throw new ApiError('BAD_REQUEST', { [wrong]: ['Invalid value'] });
  // Uzbek letters are stored in one spelling, so search and comparison see the same text.
  return Object.fromEntries(
    Object.entries(parsed.data).map(([name, value]) => [name, typeof value === 'string' && name.endsWith('Uz') ? canonicalUz(value) : value]),
  );
};
type Tx = Parameters<Parameters<Db['$transaction']>[0]>[0];
/** After the write the row must still be inside the editor's scope, so nobody can move data into another branch. */
const assertInScope = async (tx: Tx, resource: Resource, user: SessionUser, id: string) => {
  if (!(await table(tx, resource.model).count({ where: { AND: [{ id }, resource.scope?.(user) ?? {}] } }))) throw new DomainError('NOT_ALLOWED');
};
const plain = (value: unknown) => JSON.parse(JSON.stringify(value)) as unknown;

export const saveRow = (resource: Resource, user: SessionUser, id: string | null, input: unknown): Promise<string> => {
  const data = parse(resource, input);
  return db()
    .$transaction(async (tx) => {
      const rows = table(tx, resource.model);
      const before = id ? await rows.findFirst({ where: { AND: [{ id }, resource.scope?.(user) ?? {}] } }) : null;
      if (id && !before) throw new DomainError('NOT_FOUND');
      const row = id ? await rows.update({ where: { id }, data }) : await rows.create({ data });
      await assertInScope(tx, resource, user, row.id);
      await audit(tx, {
        actorId: user.id,
        action: id ? 'UPDATE' : 'CREATE',
        targetType: resource.model,
        targetId: row.id,
        before: before ? plain(before) : undefined,
        after: plain(data),
      });
      return row.id;
    })
    .catch(known);
};
export const deleteRow = (resource: Resource, user: SessionUser, id: string): Promise<void> => {
  if (!resource.canDelete) throw new ApiError('FORBIDDEN');
  return db()
    .$transaction(async (tx) => {
      const rows = table(tx, resource.model);
      const before = await rows.findFirst({ where: { AND: [{ id }, resource.scope?.(user) ?? {}] } });
      if (!before) throw new DomainError('NOT_FOUND');
      await rows.delete({ where: { id } });
      await audit(tx, { actorId: user.id, action: 'DELETE', targetType: resource.model, targetId: id, before: plain(before) });
    })
    .catch(known);
};
/** All rows are checked first; one bad row stops the whole import. */
export const importRows = (resource: Resource, user: SessionUser, input: unknown[]): Promise<number> => {
  if (!resource.importable) throw new ApiError('FORBIDDEN');
  const rows = input.map((row) => parse(resource, row));
  return db()
    .$transaction(
      async (tx) => {
        for (const data of rows) await assertInScope(tx, resource, user, (await table(tx, resource.model).create({ data })).id);
        await audit(tx, { actorId: user.id, action: 'IMPORT', targetType: resource.model, targetId: 'many', after: { rows: rows.length } });
        return rows.length;
      },
      { timeout: 60_000 },
    )
    .catch(known);
};

/** Spreadsheet programs run cells that start with these characters, so they are neutralised. */
const cell = (value: unknown) => {
  const raw =
    value === null || value === undefined
      ? ''
      : value instanceof Date
        ? value.toISOString()
        : typeof value === 'object'
          ? JSON.stringify(value)
          : String(value);
  const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",\n\r]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
};
export const toCsv = (names: string[], rows: Record<string, unknown>[]): string =>
  `\uFEFF${[names.join(','), ...rows.map((row) => names.map((name) => cell(row[name])).join(','))].join('\r\n')}\r\n`;
