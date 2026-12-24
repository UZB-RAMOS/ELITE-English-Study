import next from 'eslint-config-next/core-web-vitals';
import typescript from 'eslint-config-next/typescript';

const config = [
  ...next,
  ...typescript,
  { ignores: ['.next/**', 'test-results/**', 'public/pyodide/**', 'next-env.d.ts'] },
  {
    files: ['app/(app)/**/page.tsx'],
    rules: {
      'no-restricted-imports': [
        'error',
        { paths: [{ name: 'next/navigation', importNames: ['notFound'], message: 'Return <NotFoundTile /> here; the reason is written in that file.' }] },
      ],
    },
  },
];

export default config;
