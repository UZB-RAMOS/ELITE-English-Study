/** Fails on keys that differ between locales, keys nobody uses, empty texts and non-canonical Uzbek apostrophes. */
import { globSync, readFileSync } from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
type Tree = { [key: string]: string | Tree };
const flatten = (tree: Tree, prefix = ''): [string, string][] =>
  Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string' ? [[prefix + key, value] as [string, string]] : flatten(value, `${prefix}${key}.`),
  );
const load = (locale: string) => new Map(flatten(JSON.parse(readFileSync(path.join(root, `messages/${locale}.json`), 'utf8')) as Tree));
/** Values and tags, for example {count} and <time></time>. */
const placeholders = (text: string) =>
  [...text.matchAll(/\{(\w+)\s*[,}]|<(\w+)>/g)]
    .map((m) => m[1] ?? m[2])
    .sort()
    .join();

const problems: string[] = [];
const uz = load('uz');
for (const locale of ['ru', 'en']) {
  const other = load(locale);
  for (const [key, text] of uz) {
    const translated = other.get(key);
    if (translated === undefined) problems.push(`${locale}: missing ${key}`);
    else if (placeholders(translated) !== placeholders(text)) problems.push(`${locale}: different placeholders in ${key}`);
  }
  for (const [key, text] of other) {
    if (!uz.has(key)) problems.push(`${locale}: extra ${key}`);
    if (!text.trim()) problems.push(`${locale}: empty ${key}`);
  }
}
for (const [key, text] of uz) {
  if (!text.trim()) problems.push(`uz: empty ${key}`);
  if (/['\u2018\u2019`\u00B4]/.test(text)) problems.push(`uz: use U+02BB or U+02BC in ${key}`);
}

// A key is used when its full path, or its tail after a namespace, is a string literal; `${}` templates use a whole branch.
const source = globSync('{app,components,lib}/**/*.{ts,tsx}', { cwd: root })
  .map((f) => readFileSync(path.join(root, f), 'utf8'))
  .join('\n');
const literals = new Set([...source.matchAll(/(['"`])([\w.-]+)\1/g)].map((m) => m[2]!));
/** `${x}Text` and `${x}.q` use every key with this ending; `steps(`${x}`)` uses the whole namespace it is named after. */
const endings = [...source.matchAll(/`\$\{\w+\}(\.?[A-Za-z][\w.]*)`/g)].map((m) => m[1]!);
/** The names of the badges come from the database. */
const whole = new Set(['achievements', ...[...source.matchAll(/(\w+)\(`\$\{[^`]*\}`\)/g)].map((m) => m[1]!)]);
const branches = [...source.matchAll(/`([\w.-]+)\.\$\{/g)].map((m) => m[1]!);
for (const key of uz.keys()) {
  const parts = key.split('.');
  const tails = parts.map((_, i) => [parts.slice(0, i).join('.'), parts.slice(i).join('.')] as const);
  const used =
    whole.has(parts[0]!) ||
    tails.some(
      ([namespace, tail]) =>
        (endings.some((ending) => tail.endsWith(ending) && !/[./]/.test(tail.slice(0, -ending.length)) && tail !== ending) && literals.has(namespace)) ||
        (literals.has(tail) && (!namespace || literals.has(namespace))) ||
        branches.some((branch) => tail.startsWith(`${branch}.`) && (!namespace || literals.has(namespace))),
    );
  if (!used) problems.push(`unused ${key}`);
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`i18n: ${uz.size} keys in 3 locales, all present and used`);
