import { randomBytes } from 'node:crypto';
import { chmod, writeFile } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';

export default async function globalSetup() {
  const runId = `${process.pid}-${randomBytes(5).toString('hex')}`;
  const credentialsPath = process.env.BAQ_E2E_CREDENTIALS_FILE!;

  const credentials = {
    admin: { email: `e2e-admin-${runId}@example.test`, password: randomBytes(24).toString('base64url') },
    analyst: { email: `e2e-analyst-${runId}@example.test`, password: randomBytes(24).toString('base64url') },
    viewer: { email: `e2e-viewer-${runId}@example.test`, password: randomBytes(24).toString('base64url') },
    citizen: { email: `e2e-citizen-${runId}@example.test`, password: randomBytes(24).toString('base64url') },
  };
  await writeFile(credentialsPath, JSON.stringify(credentials), { mode: 0o600 });
  await chmod(credentialsPath, 0o600);

  const seeded = spawnSync('../.venv/bin/python', ['e2e/seed_e2e.py', credentialsPath], {
    cwd: process.cwd(),
    env: { ...process.env, BAQ_DATABASE_URL: process.env.BAQ_DATABASE_URL },
    encoding: 'utf8',
  });
  if (seeded.status !== 0) {
    throw new Error(`No fue posible preparar la base SQLite de Playwright: ${seeded.stderr || seeded.stdout}`);
  }
}
