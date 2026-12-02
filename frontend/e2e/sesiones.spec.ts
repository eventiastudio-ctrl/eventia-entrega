// D77 (sesiones diarias): el ORG ve la pantalla de sesiones de una actividad, agrega una
// sesión con sus campos y la quita. La segunda prueba sí guarda (y deja la actividad sin sesiones):
// el 2026-11-30 «Guardar sesiones» fallaba desde la app con «Ocurrió un error» porque PostgREST usa
// pg_safeupdate y la RPC tenía un DELETE sin WHERE; en psql y pgTAP no se veía.
import { expect, test } from '@playwright/test';
import { ID, iniciarSesion } from './ayudas';

test('el organizador abre las sesiones de una actividad, agrega y quita una sesión', async ({ page }) => {
  await iniciarSesion(page, 'organizador');
  await page.goto(`/organizar/${ID.muestraCortos}/sesiones`);
  await expect(page.getByRole('heading', { name: 'Sesiones', exact: true })).toBeVisible();
  await expect(page.getByText('Sin sesiones.')).toBeVisible();
  await page.getByRole('button', { name: 'Agregar sesión' }).click();
  await expect(page.getByText('Sesión 1', { exact: true })).toBeVisible();
  await expect(page.getByLabel('Día')).toBeVisible();
  await page.getByRole('button', { name: /Quitar/ }).click();
  await expect(page.getByText('Sin sesiones.')).toBeVisible();
  await page.getByRole('link', { name: /← / }).first().click();
});

test('el personal de apoyo no puede guardar sesiones (la BD lo rechaza)', async ({ page }) => {
  await iniciarSesion(page, 'staff');
  await page.goto(`/organizar/${ID.muestraCortos}/sesiones`);
  await expect(page.getByRole('heading', { name: 'Sesiones', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Guardar sesiones' }).click();
  await expect(page.getByRole('alert')).toContainText(/permiso/i);
});

test('guardar sesiones por la app funciona y se pueden quitar (regresión pg_safeupdate)', async ({ page }) => {
  await iniciarSesion(page, 'organizador');
  await page.goto(`/organizar/${ID.tallerPython}/sesiones`);
  await expect(page.getByRole('heading', { name: 'Sesiones', exact: true })).toBeVisible();
  await expect(page.getByText('Sin sesiones.')).toBeVisible();
  // El taller es de 16:00 a 19:00 (Mérida): una sesión de 16:00 a 17:00.
  await page.locator('#ses-ini').fill('16:00');
  await page.locator('#ses-fin').fill('17:00');
  await page.getByRole('button', { name: 'Una sesión cada día con estas horas' }).click();
  await page.getByRole('button', { name: 'Guardar sesiones' }).click();
  await expect(page.getByText(/Sesiones guardadas \(1\)/)).toBeVisible();
  await page.getByRole('button', { name: /Quitar/ }).click();
  await page.getByRole('button', { name: 'Guardar sesiones' }).click();
  await expect(page.getByText('Sin sesiones: el evento es una sola ventana.')).toBeVisible();
});
