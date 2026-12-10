import { expect, test, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { randomBytes } from 'node:crypto';

type Account = { email: string; password: string };
const accounts = JSON.parse(readFileSync(process.env.BAQ_E2E_CREDENTIALS_FILE!, 'utf8')) as {
  admin: Account; analyst: Account; viewer: Account; citizen: Account;
};

async function login(page: Page, account: Account) {
  await page.goto('/acceso');
  await page.getByLabel('Correo electrónico').fill(account.email);
  await page.getByLabel('Contraseña', { exact: true }).fill(account.password);
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page.getByRole('link', { name: 'Mi perfil' })).toContainText(account.email);
}

test('administrador: login, Access Control, recuperación tras recarga y logout', async ({ page, context }) => {
  await login(page, accounts.admin);
  const cookies = await context.cookies();
  expect(cookies.find((cookie) => cookie.name === 'baq_session')?.httpOnly).toBe(true);

  await page.goto('/administracion');
  await expect(page.getByRole('heading', { name: 'BAQ Access Control' })).toBeVisible();
  await expect(page.getByText(accounts.analyst.email, { exact: true })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Registro de acciones' })).toBeVisible();

  await page.reload();
  await expect(page.getByRole('link', { name: 'Mi perfil' })).toContainText(accounts.admin.email);
  const storage = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }));
  expect(storage).not.toMatch(/password|credential|token|baq_session/i);
  expect(storage).not.toContain(accounts.admin.password);

  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  await expect(page).toHaveURL(/\/acceso$/);
  await page.goto('/administracion');
  await expect(page).toHaveURL(/\/acceso$/);
});

test('funcionario analista: módulos permitidos, simulación con CSRF y consulta QVAC autorizada', async ({ page }) => {
  await login(page, accounts.analyst);
  const allowedRoutes = [
    '/panorama', '/mapa-riesgos', '/inmuebles', '/planes-prevencion', '/simulador',
    '/optimizacion', '/monitoreo', '/analisis-historico', '/laboratorio-ml', '/copilot',
  ];
  for (const route of allowedRoutes) {
    await page.goto(route);
    await expect(page).toHaveURL(new RegExp(`${route.replaceAll('/', '\\/')}$`));
    await expect(page.locator('#main-content')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Mi perfil' })).toContainText(accounts.analyst.email);
    await expect(page.getByRole('heading', { name: 'Acceso denegado' })).toHaveCount(0);
  }

  await page.goto('/simulador');
  const simulation = page.waitForResponse((response) => response.url().endsWith('/api/v1/simular') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Simular escenario' }).click();
  const simulationResponse = await simulation;
  expect(simulationResponse.status()).toBe(200);
  expect(simulationResponse.request().headers()['x-csrf-token']).toBeTruthy();

  await page.goto('/copilot');
  await expect(page.getByText(/QVAC está configurado|QVAC respondió correctamente/i)).toBeVisible();
  await page.getByLabel('Tu consulta').fill('¿Qué muestran los indicadores de riesgo de ZI-01?');
  const copilot = page.waitForResponse((response) => response.url().endsWith('/api/v1/copilot/chat') && response.request().method() === 'POST');
  await page.getByRole('button', { name: 'Enviar consulta' }).click();
  const copilotResponse = await copilot;
  expect(copilotResponse.status()).toBe(200);
  expect(copilotResponse.request().headers()['x-csrf-token']).toBeTruthy();
  await expect(page.getByText(/La consulta autorizada de BAQ Fusion se completó/)).toBeVisible();
  await expect(page.getByRole('list', { name: 'Evidencias consultadas' })).toBeVisible();
});

test('funcionario visor: permisos limitados y ruta operativa denegada', async ({ page }) => {
  await login(page, accounts.viewer);
  await page.goto('/panorama');
  await expect(page.locator('#main-content')).toBeVisible();

  await page.goto('/simulador');
  await expect(page).toHaveURL(/\/acceso-denegado$/);
  await expect(page.getByRole('heading', { name: 'Acceso denegado' })).toBeVisible();
  const result = await page.evaluate(async () => {
    const response = await fetch('http://127.0.0.1:8002/api/v1/simular/catalogo', { credentials: 'include' });
    return response.status;
  });
  // Viewer can read the catalog (plans:read), while execution remains restricted.
  expect(result).toBe(200);
});

test('registro ciudadano: identidad ciudadana, acceso público agregado y bloqueo de datos individuales', async ({ page }) => {
  const email = `e2e-registered-${Date.now()}@example.test`;
  const password = randomBytes(24).toString('base64url');
  await page.goto('/acceso');
  await page.getByRole('button', { name: /¿Eres ciudadano\? Crear cuenta/ }).click();
  await expect(page.getByRole('heading', { name: 'Crear cuenta ciudadana' })).toBeVisible();
  await page.getByLabel('Correo electrónico').fill(email);
  await page.getByLabel('Contraseña', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Crear cuenta ciudadana' }).click();
  await expect(page).toHaveURL(/\/ciudadano$/);
  await expect(page.getByRole('heading', { name: 'Información preventiva para tu localidad' })).toBeVisible();

  await page.reload();
  await expect(page.getByText('SSE en vivo')).toBeVisible();
  const session = await page.request.get('http://127.0.0.1:8002/api/v1/auth/session');
  expect(await session.json()).toMatchObject({ user: { email, portal: 'citizen' }, roles: ['citizen'] });
  const publicStatus = await page.evaluate(async () => {
    const response = await fetch('http://127.0.0.1:8002/api/v1/public/indicadores', { credentials: 'include' });
    return response.status;
  });
  expect(publicStatus).toBe(200);
  const privateStatus = await page.evaluate(async () => {
    const response = await fetch('http://127.0.0.1:8002/api/v1/inmuebles', { credentials: 'include' });
    return response.status;
  });
  expect(privateStatus).toBe(403);

  await page.goto('/inmuebles');
  await expect(page).toHaveURL(/\/acceso-denegado$/);
  await expect(page.getByRole('heading', { name: 'Acceso denegado' })).toBeVisible();
  const storage = await page.evaluate(() => JSON.stringify({ local: { ...localStorage }, session: { ...sessionStorage } }));
  expect(storage).not.toMatch(/password|credential|token|baq_session/i);
  expect(storage).not.toContain(password);
});
