import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/browser',
  testMatch: '**/mvp-cross.spec.mjs',
  timeout: 45_000,
  reporter: [['list']],
  use: { baseURL: 'http://127.0.0.1:4188', trace: 'retain-on-failure', screenshot: 'only-on-failure' },
  webServer: {
    command: 'python -m http.server 4188 --bind 127.0.0.1 --directory dist-release',
    url: 'http://127.0.0.1:4188',
    reuseExistingServer: false,
    timeout: 30_000,
  },
  projects: [
    { name: 'firefox', use: { browserName: 'firefox' } },
    { name: 'webkit', use: { browserName: 'webkit' } },
  ],
});
