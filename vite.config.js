import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Our website has TWO pages, so we tell Vite about both of them
export default defineConfig({
  build: {
    rollupOptions: {
      input: {
        home: resolve(import.meta.dirname, 'index.html'),      // the front page
        tickets: resolve(import.meta.dirname, 'tickets.html'), // the 3D seat picker
      },
    },
  },
});