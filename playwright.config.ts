import { defineConfig } from '@playwright/test';

const baseURL = 'http://127.0.0.1:4620';

export default defineConfig({
  testDir: './tests',
  use: { baseURL, contextOptions: { reducedMotion: 'reduce' }, trace: 'retain-on-failure' },
  reporter: 'list',
  workers: 2,
  projects: [
    { name: 'chromium', use: { browserName: 'chromium' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
  webServer: {
    command: 'npm run build && npm run preview -- --host 127.0.0.1 --port 4620',
    url: baseURL,
    reuseExistingServer: false,
  },
});
