import { defineConfig } from 'vite';

// Relative paths: CrazyGames serves the build from its own folder.
export default defineConfig({
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 0, reportCompressedSize: false },
});
