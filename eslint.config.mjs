import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';
import jsxA11y from 'eslint-plugin-jsx-a11y';

export default defineConfig([
  ...nextVitals,
  ...nextTypescript,
  // eslint-config-next already registers the jsx-a11y plugin but turns on only
  // a few of its rules; this enables its full recommended set.
  {
    files: ['**/*.{jsx,tsx}'],
    rules: {
      ...jsxA11y.flatConfigs.recommended.rules,
      // Safari drops list semantics from a list styled with list-style: none,
      // so unstyled lists keep an explicit role="list".
      'jsx-a11y/no-redundant-roles': ['error', { nav: ['navigation'], ul: ['list'], ol: ['list'] }],
    },
  },
  globalIgnores([
    '.next/**',
    'out/**',
    'build/**',
    'next-env.d.ts',
    '.tools/**',
    '.cache/**',
    'data/**',
    'public/data/**',
    'test-results/**',
    'playwright-report/**',
  ]),
]);
