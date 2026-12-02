// 03 §13 Reportes por actividad con CSV (RF14; R1–R4).
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { ID, iniciarSesion } from './ayudas';

test('el organizador ve los totales y descarga el CSV', async ({ page }) => {
  await iniciarSesion(page, 'organizador');
  await page.goto(`/organizar/${ID.semanaCultural}/reportes`);
  await expect(page.getByRole('heading', { name: 'Reportes', level: 1 })).toBeVisible();
  const totales = page.getByLabel('Totales');
  await expect(totales.getByText('Inscritos', { exact: true })).toBeVisible();
  await expect(totales.getByText('Asistentes', { exact: true })).toBeVisible();

  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  const archivo = await descarga;
  expect(archivo.suggestedFilename()).toMatch(/\.csv$/);
  const texto = readFileSync((await archivo.path())!, 'utf8');
  expect(texto.charCodeAt(0)).toBe(0xfeff); // BOM para Excel
  expect(texto).toContain('Muestra de cortometrajes');
});
