import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig, devices } from '@playwright/test';

const configDir = path.dirname(fileURLToPath(import.meta.url));
const backendDir = path.resolve(configDir, '../backend');
const venvPython = path.join(backendDir, '.venv/bin/python');
const pythonBin = existsSync(venvPython) ? venvPython : 'python';

const apiBaseUrl = 'http://127.0.0.1:8000';
const webBaseUrl = 'http://127.0.0.1:3000';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: [['list']],
  use: {
    baseURL: webBaseUrl,
    trace: 'on-first-retry',
    headless: true,
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: `${pythonBin} -m uvicorn app.main:app --host 127.0.0.1 --port 8000`,
      cwd: backendDir,
      url: `${apiBaseUrl}/health`,
      reuseExistingServer: !process.env.CI,
      timeout: 60_000,
      env: {
        ENV: 'test',
        ALLOWED_ORIGINS: `${webBaseUrl},http://localhost:3000`,
      },
    },
    {
      command: 'npm run build && npm run start -- -H 127.0.0.1 -p 3000',
      cwd: configDir,
      url: webBaseUrl,
      reuseExistingServer: !process.env.CI,
      timeout: 180_000,
      env: {
        NEXT_PUBLIC_API_BASE_URL: apiBaseUrl,
        NEXT_PUBLIC_ALLOW_INSECURE_LOCAL_API: 'true',
      },
    },
  ],
});
