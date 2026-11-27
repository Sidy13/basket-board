import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';
import { serviceWorker } from './scripts/vite-pwa.ts';

export default defineConfig({
  // Chemins relatifs : l'application (et son service worker) fonctionne aussi dans un sous-dossier.
  base: './',
  plugins: [react(), serviceWorker('src/pwa/sw-template.js')],
  test: {
    include: ['tests/unit/**/*.test.ts'],
    environment: 'node',
  },
});
