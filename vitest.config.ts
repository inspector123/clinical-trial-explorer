import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      '@shared': fileURLToPath(new URL('./shared', import.meta.url)),
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  test: {
    // Tests run in Node. A component test opts into a browser-like DOM with a
    // "// @vitest-environment jsdom" comment at the top of its file.
    environment: 'node',
    include: [
      'pipeline/**/*.test.ts',
      'src/**/*.test.{ts,tsx}',
      'scripts/**/*.test.ts',
      'infra/**/*.test.ts',
    ],
  },
});
