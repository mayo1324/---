import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { fileURLToPath } from 'node:url';

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// Two builds of the same site: the server one talks to the worker, "page" is a
// private page on claude.ai that keeps its data there and needs no server.
export default defineConfig(({ mode }) => ({
  plugins: [preact()],
  resolve: {
    alias: {
      '#backend': at(mode === 'page' ? './src/backend.page.ts' : './src/backend.remote.ts'),
    },
  },
  build: mode === 'page'
    ? { outDir: 'dist-page', assetsInlineLimit: 10_000_000, cssCodeSplit: false, modulePreload: false }
    : { outDir: 'dist' },
}));
