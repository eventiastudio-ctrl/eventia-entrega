// E2E (paso 13; 08 §Niveles): flujos de 03 contra la compilación de producción (`vite preview`,
// con Service Worker) y el Supabase local recién reiniciado (`npm run db:reset`).
//   npm run e2e
// Usa el Chromium del sistema (CHROME_PATH, por omisión /usr/bin/chromium): no descarga navegadores.
import { defineConfig } from '@playwright/test';

const PUERTO = 4173;

export default defineConfig({
  testDir: 'e2e',
  // Las pruebas comparten la BD del seed: una a la vez, en orden.
  workers: 1,
  fullyParallel: false,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 8_000 },
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${PUERTO}`,
    viewport: { width: 390, height: 844 },
    locale: 'es-MX',
    timezoneId: 'America/Merida',
    trace: 'retain-on-failure',
    launchOptions: { executablePath: process.env.CHROME_PATH ?? '/usr/bin/chromium' },
  },
  webServer: {
    command: `npm run build && npx vite preview --port ${PUERTO} --strictPort`,
    url: `http://localhost:${PUERTO}`,
    reuseExistingServer: true,
    timeout: 120_000,
  },
});
