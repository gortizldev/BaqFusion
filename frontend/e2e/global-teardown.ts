import { rm } from 'node:fs/promises';

export default async function globalTeardown() {
  const dbPath = process.env.BAQ_E2E_DB_PATH;
  const credentialsPath = process.env.BAQ_E2E_CREDENTIALS_FILE;
  if (dbPath) {
    await Promise.all([
      rm(dbPath, { force: true }),
      rm(`${dbPath}-wal`, { force: true }),
      rm(`${dbPath}-shm`, { force: true }),
    ]);
  }
  if (credentialsPath) await rm(credentialsPath, { force: true });
}
