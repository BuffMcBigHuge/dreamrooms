import { defineConfig } from 'vite';
import { resolve } from 'path';

export default defineConfig({
  root: '.',
  build: {
    outDir: 'dist',
    rollupOptions: {
      input: {
        loading: resolve(__dirname, 'loading.html'),
        main: resolve(__dirname, 'index.html'),
        droom: resolve(__dirname, 'index-droom.html'),
      },
    },
  },
  server: {
    port: 8080,
    open: '/loading.html',
  },
});
