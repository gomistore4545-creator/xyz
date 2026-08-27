import { defineConfig } from 'vite';

export default defineConfig({
  // Project root stays at the repo root — index.html lives here
  root: '.',
  build: {
    outDir: 'dist',
    emptyOutDir: true
  },
  server: {
    port: 3000,
    open: true
  },
  preview: {
    port: 4173
  }
});
