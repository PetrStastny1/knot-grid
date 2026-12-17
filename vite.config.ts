import { resolve } from 'node:path';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'proto',
  base: './',
  build: {
    outDir: '../proto-dist',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        index: resolve(__dirname, 'proto/index.html'),
        torchlight: resolve(__dirname, 'proto/torchlight/index.html'),
        span: resolve(__dirname, 'proto/span/index.html'),
        tether: resolve(__dirname, 'proto/tether/index.html'),
      },
    },
  },
});
