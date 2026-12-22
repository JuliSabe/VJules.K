import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

export default defineConfig(({ mode }) => ({
  // Permite abrir dist/index.html directamente o servirlo desde un subdirectorio.
  base: './',
  plugins: ['single','lab'].includes(mode) ? [{
    name:'offline-fonts',
    transformIndexHtml:{order:'pre',handler:html=>html.replace(/<link [^>]*https:\/\/fonts\.(?:googleapis|gstatic)\.com[^>]*>/g,'')}
  },viteSingleFile()] : [],
  server: { port: 5173, open: true },
  preview: { port: 4173 },
  build: {
    outDir: mode==='lab'?'dist/lab':'dist',
    rollupOptions:{input:mode==='lab'?'lab.html':mode==='single'?'index.html':['index.html','lab.html']},
    target: 'es2022',
    sourcemap: false,
    // En el build de un solo archivo incrustamos también los modelos GLB.
    assetsInlineLimit: ['single','lab'].includes(mode) ? 100000000 : 4096
  }
}));
