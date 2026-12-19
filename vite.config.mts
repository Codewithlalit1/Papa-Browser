import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'vite';

export default defineConfig({
  root: 'src/renderer',
  base: './',
  esbuild: { jsx: 'automatic' },
  plugins: [tailwindcss()],
  build: { outDir: '../../dist/renderer', emptyOutDir: true },
});
