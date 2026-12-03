// 03 §13 Reportes por actividad con CSV (RF14; R1–R4).
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { ID, iniciarSesion } from './ayudas';

test('el organizador ve los totales y descarga el CSV', async ({ page }) => {
  await iniciarSesion(page, 'organizador');
  await page.goto(`/organizar/${ID.semanaCultural}/reportes`);
  await expect(page.getByRole('heading', { name: 'Reportes', level: 1 })).toBeVisible();
  // Revisa que el resumen muestre los totales de inscritos y asistentes.
  const totales = page.getByLabel('Totales');
  await expect(totales.getByText('Inscritos', { exact: true })).toBeVisible();
  await expect(totales.getByText('Asistentes', { exact: true })).toBeVisible();

  // Prepara la prueba para "atrapar" la descarga justo antes de pulsar el botón;
  // si se hiciera después, el archivo podría llegar sin que la prueba lo notara.
  const descarga = page.waitForEvent('download');
  await page.getByRole('button', { name: /Exportar CSV/ }).click();
  const archivo = await descarga;
  // El archivo descargado debe ser un .csv.
  expect(archivo.suggestedFilename()).toMatch(/\.csv$/);
  // Lee el archivo y comprueba su contenido.
  const texto = readFileSync((await archivo.path())!, 'utf8');
  // El primer carácter es una marca invisible (BOM) que hace que Excel
  // muestre bien los acentos y la ñ al abrir el archivo.
  expect(texto.charCodeAt(0)).toBe(0xfeff); // BOM para Excel
  // Debe incluir los datos de una actividad conocida del evento.
  expect(texto).toContain('Muestra de cortometrajes');
});
