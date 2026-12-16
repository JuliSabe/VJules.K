import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => ({
  // Permite abrir dist/index.html directamente o servirlo desde un subdirectorio.
  base: './',
  plugins: mode === 'single' ? [viteSingleFile()] : [],
  server: { port: 5173, open: true },
  preview: { port: 4173 },
  build: {
    target: 'es2022',
    sourcemap: false,
    // En el build de un solo archivo incrustamos también los modelos GLB.
    assetsInlineLimit: mode === 'single' ? 100000000 : 4096
  }
}));
