import { defineConfig, devices } from '@playwright/test';

/** Tutoriel déjà vu : sans cela il s'ouvrirait au premier lancement de chaque test. */
const tutorialSeen = (origin: string) => ({
  origin,
  localStorage: [{ name: 'basket-board:tutorial', value: 'done' }],
});

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  reporter: 'list',
  use: {
    baseURL: 'http://localhost:5199',
    storageState: {
      cookies: [],
      origins: [tutorialSeen('http://localhost:5199'), tutorialSeen('http://localhost:5200')],
    },
  },
  webServer: [
    {
      command: 'npx vite --port 5199 --strictPort --bypass-lock',
      url: 'http://localhost:5199',
      reuseExistingServer: true,
    },
    {
      // Build de production (service worker, M7) servi à part pour les tests hors ligne.
      command:
        'npx vite build --outDir dist-e2e --emptyOutDir && npx vite preview --outDir dist-e2e --port 5200 --strictPort',
      url: 'http://localhost:5200',
      reuseExistingServer: true,
    },
  ],
  projects: [
    { name: 'desktop', use: { ...devices['Desktop Chrome'] } },
    {
      name: 'tablette',
      use: {
        ...devices['Desktop Chrome'],
        viewport: { width: 1024, height: 768 },
        hasTouch: true,
        isMobile: true,
      },
    },
  ],
});
