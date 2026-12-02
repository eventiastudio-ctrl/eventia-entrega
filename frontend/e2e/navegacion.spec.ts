// Informe de hallazgos 2026-11-28, §04: regreso en vistas secundarias y aviso de privacidad.
import { expect, test } from '@playwright/test';
import { iniciarSesion } from './ayudas';

test('el aviso de privacidad regresa a la pantalla de origen', async ({ page }) => {
  await iniciarSesion(page, 'staff');
  await page.goto('/perfil');
  await page.getByRole('link', { name: 'Aviso de privacidad' }).click();
  await expect(page.getByRole('heading', { name: 'Aviso de privacidad' })).toBeVisible();
  await page.getByRole('link', { name: '← Mi perfil' }).first().click();
  await expect(page).toHaveURL(/\/perfil$/);

  // Enlace directo (sin origen): vuelve al catálogo.
  await page.goto('/privacidad');
  await expect(page.getByRole('link', { name: '← Volver al catálogo' }).first()).toBeVisible();
});

test('control de acceso, calendario y unirse tienen regreso', async ({ page }) => {
  await iniciarSesion(page, 'staff');
  await page.goto('/acceso');
  await page.getByRole('link', { name: '← Mis eventos' }).click();
  await expect(page).toHaveURL(/\/organizar$/);

  await page.goto('/perfil');
  await page.getByRole('link', { name: 'Mi calendario' }).click();
  await page.getByRole('link', { name: '← Mi perfil' }).click();
  await expect(page).toHaveURL(/\/perfil$/);

  await page.getByRole('link', { name: 'Tengo un código de colaborador' }).click();
  await expect(page.getByRole('heading', { name: 'Unirse a un evento' })).toBeVisible();
  await page.getByRole('link', { name: '← Mi perfil' }).click();
  await expect(page).toHaveURL(/\/perfil$/);
});

test('Mis solicitudes tiene regreso al perfil', async ({ page }) => {
  await iniciarSesion(page, 'participante');
  await page.goto('/perfil');
  await page.getByRole('link', { name: 'Mis solicitudes de evento' }).click();
  await expect(page.getByRole('heading', { name: 'Mis solicitudes' })).toBeVisible();
  await page.getByRole('link', { name: '← Mi perfil' }).click();
  await expect(page).toHaveURL(/\/perfil$/);
});
