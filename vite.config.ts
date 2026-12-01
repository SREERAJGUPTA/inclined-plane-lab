import { defineConfig } from 'vite';

export default defineConfig({
  base: process.env.LAB_BASE || './',
  build: { target: 'es2022', chunkSizeWarningLimit: 750 },
  server: { host: '0.0.0.0' },
  preview: { host: '0.0.0.0' }
});
