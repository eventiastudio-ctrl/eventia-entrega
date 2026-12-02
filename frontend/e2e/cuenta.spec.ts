// 03 §1 Registro e inicio de sesión; rutas protegidas (A4) y 404.
import { expect, test } from '@playwright/test';
import { iniciarSesion } from './ayudas';

test('contraseña equivocada muestra error y no entra', async ({ page }) => {
  await page.goto('/login');
  await page.getByLabel('Correo').fill('participante@eventia.test');
  await page.getByLabel('Contraseña').fill('equivocada-123');
  await page.getByRole('button', { name: 'Iniciar sesión' }).click();
  await expect(page.getByRole('alert')).toBeVisible();
  await expect(page).toHaveURL(/\/login/);
});

test('sin sesión, una ruta protegida lleva a iniciar sesión', async ({ page }) => {
  await page.goto('/gafete');
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByRole('heading', { name: 'Iniciar sesión' })).toBeVisible();
});

test('el catálogo se ve sin sesión', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Eventos', level: 1 })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Semana Cultural 2026' })).toBeVisible();
});

test('iniciar y cerrar sesión', async ({ page }) => {
  await iniciarSesion(page, 'participante');
  await expect(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: 'Gafete' })).toBeVisible();
  await page.goto('/perfil');
  await page.getByRole('button', { name: 'Cerrar sesión' }).click();
  // Al salir vuelve al catálogo, ya sin la pestaña Gafete.
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole('link', { name: 'Iniciar sesión' }).first()).toBeVisible();
  await page.goto('/gafete');
  await expect(page).toHaveURL(/\/login/);
});

test('una ruta que no existe muestra 404', async ({ page }) => {
  await page.goto('/no-existe');
  await expect(page.getByRole('heading', { level: 1 })).toContainText(/no (existe|encontr)/i);
});
