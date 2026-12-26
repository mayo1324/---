import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import { fileURLToPath } from 'node:url';

const at = (p: string) => fileURLToPath(new URL(p, import.meta.url));

// Two builds of the same site: the real one talks to the worker, "demo" runs on
// a snapshot with no server so the design can be tried from a single file.
export default defineConfig(({ mode }) => ({
  plugins: [preact()],
  resolve: {
    alias: {
      '#backend': at(mode === 'demo' ? './src/backend.demo.ts' : './src/backend.remote.ts'),
      '#demo-data': at('./demo/data.json'),
    },
  },
  build: mode === 'demo'
    ? { outDir: 'dist-demo', assetsInlineLimit: 10_000_000, cssCodeSplit: false, modulePreload: false }
    : { outDir: 'dist' },
}));
