// 03 §11 Emisión de constancias y §12 descarga y verificación (RF13; RN-61…65, K1, K6).
// Necesita `npm run functions:serve` (Edge Function generar_constancias); sin ella se omite.
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { ahoraBd, borrarArchivos, borrarAvisosDesde, funcionesActivas, ID, iniciarSesion, sql } from './ayudas';

const DE_PABLO = `evento_id = '${ID.cicloCine}' and perfil_id = '${ID.participante}'`;
let desde = '';
async function limpiar() {
  const rutas = sql(`select archivo_url from public.constancias where ${DE_PABLO} and archivo_url is not null`).split('\n').filter(Boolean);
  await borrarArchivos('constancias', rutas);
  sql(`delete from public.constancias where ${DE_PABLO};`);
}
test.beforeAll(async () => {
  test.skip(!(await funcionesActivas()), 'Falta `npm run functions:serve`');
  await limpiar();
  desde = ahoraBd();
});
test.afterAll(async () => {
  if (!desde) return;
  await limpiar();
  borrarAvisosDesde(desde);
});

test('emitir, descargar el PDF y verificar el folio', async ({ page, browser }) => {
  await iniciarSesion(page, 'organizador');
  await page.goto(`/organizar/${ID.cicloCine}/emision`);
  const destinatarios = page.getByRole('region', { name: 'Destinatarios' });
  await expect(destinatarios.getByRole('checkbox', { name: /Pablo Participante/ })).toBeChecked();
  await destinatarios.getByRole('button', { name: 'Emitir 1 constancia' }).click();
  await expect(destinatarios.getByRole('status').first()).toContainText(/0 por emitir\s*1 emitida/, { timeout: 20_000 });
  const folio = sql(`select folio from public.constancias where ${DE_PABLO}`);
  expect(folio).toMatch(/^EVT-\d{4}-[A-Z2-9]{6}$/);
  expect(sql(`select archivo_url is not null from public.constancias where ${DE_PABLO}`)).toBe('t');

  // El participante la ve y la descarga con URL firmada (K6).
  const ctx = await browser.newContext();
  const suya = await ctx.newPage();
  await iniciarSesion(suya, 'participante');
  await suya.goto('/constancias');
  await expect(suya.getByText(folio).first()).toBeVisible();
  const descarga = suya.waitForEvent('download');
  await suya.getByRole('button', { name: /Descargar/ }).first().click();
  const pdf = readFileSync((await (await descarga).path())!);
  expect(pdf.subarray(0, 5).toString()).toBe('%PDF-');
  await ctx.close();

  // Cualquiera la verifica sin sesión.
  const anonimo = await browser.newContext();
  const verificar = await anonimo.newPage();
  await verificar.goto(`/verificar/${folio}`);
  await expect(verificar.getByText('Pablo Participante')).toBeVisible();
  await anonimo.close();
});
