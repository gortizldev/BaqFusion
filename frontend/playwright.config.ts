import { defineConfig } from '@playwright/test';
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const snapshotPath = process.env.BAQ_SNAPSHOT_ENV ?? '/tmp/baq-territorial-local/snapshot.env';
for (const line of readFileSync(snapshotPath, 'utf8').split(/\r?\n/)) {
  const match = line.match(/^\s*(?:export\s+)?([A-Za-z_][A-Za-z0-9_]*)=(.*)\s*$/);
  if (!match) continue;
  const value = match[2].replace(/^(['"])(.*)\1$/, '$2');
  if (!process.env[match[1]]) process.env[match[1]] = value;
}

const runId = `${process.pid}-${randomBytes(5).toString('hex')}`;
const dbPath = path.join(tmpdir(), `baq-fusion-sec-e2e-${runId}.sqlite`);
process.env.BAQ_E2E_DB_PATH = dbPath;
process.env.BAQ_E2E_CREDENTIALS_FILE = path.join(tmpdir(), `baq-fusion-sec-e2e-${runId}.json`);
process.env.BAQ_DATABASE_URL = `sqlite:///${dbPath}`;
process.env.BAQ_COOKIE_SECURE = 'false';
process.env.BAQ_CORS_ORIGINS = 'http://127.0.0.1:5175';
process.env.BAQ_LEGACY_TOKEN_DEV = 'false';
process.env.QVAC_ENABLED = 'true';
process.env.QVAC_BASE_URL = 'http://127.0.0.1:8010/v1';
process.env.QVAC_MODEL = 'baq-e2e-mock';
process.env.QVAC_API_TOKEN = '';
process.env.QVAC_TIMEOUT_SECONDS = '8';
process.env.VITE_API_BASE_URL = 'http://127.0.0.1:8002/api/v1';

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  retries: 0,
  workers: 1,
  timeout: 45_000,
  expect: { timeout: 10_000 },
  globalSetup: './e2e/global-setup.ts',
  globalTeardown: './e2e/global-teardown.ts',
  use: {
    baseURL: 'http://127.0.0.1:5175',
    browserName: 'chromium',
    trace: 'retain-on-failure',
  },
  webServer: [
    {
      command: 'node e2e/qvac-mock.mjs',
      url: 'http://127.0.0.1:8010/health',
      reuseExistingServer: false,
      timeout: 15_000,
    },
    {
      command: '.venv/bin/python -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8002',
      cwd: '..',
      url: 'http://127.0.0.1:8002/health',
      reuseExistingServer: false,
      timeout: 90_000,
    },
    {
      command: 'npm run dev',
      url: 'http://127.0.0.1:5175',
      reuseExistingServer: false,
      timeout: 30_000,
    },
  ],
});
