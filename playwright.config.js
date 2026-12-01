import {defineConfig} from '@playwright/test';

const prefix = '/Item-Enchantment-Odds-End-City/';
const baseURL = `http://127.0.0.1:4173${prefix}`;

export default defineConfig({
  testDir: './tests/browser',
  use: {
    baseURL,
    launchOptions: {executablePath: process.env.LOOT_CHROMIUM_PATH},
    screenshot: 'only-on-failure',
  },
  webServer: {
    command: `npm run build && node scripts/serve.js 4173 ${prefix}`,
    url: baseURL,
    reuseExistingServer: false,
  },
});
