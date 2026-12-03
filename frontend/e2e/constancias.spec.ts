// 03 §11 Emisión de constancias y §12 descarga y verificación (RF13; RN-61…65, K1, K6).
// Necesita `npm run functions:serve` (Edge Function generar_constancias); sin ella se omite.
// Herramientas: leer archivos, Playwright y ayudas del proyecto (borrar archivos y avisos, ids de prueba, iniciar sesión y SQL).
import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { ahoraBd, borrarArchivos, borrarAvisosDesde, funcionesActivas, ID, iniciarSesion, sql } from './ayudas';

// Atajo de SQL para referirse a la constancia de Pablo en el evento Ciclo de Cine.
const DE_PABLO = `evento_id = '${ID.cicloCine}' and perfil_id = '${ID.participante}'`;
// Aquí se guarda la hora de inicio, para borrar después los avisos que cree la prueba.
let desde = '';
// Limpieza: borra los archivos PDF de Pablo del almacenamiento y luego sus constancias de la base.
async function limpiar() {
  const rutas = sql(`select archivo_url from public.constancias where ${DE_PABLO} and archivo_url is not null`).split('\n').filter(Boolean);
  await borrarArchivos('constancias', rutas);
  sql(`delete from public.constancias where ${DE_PABLO};`);
}
// Antes de la prueba: si el servidor de funciones no está encendido, se omite; si lo está, limpia y anota la hora.
test.beforeAll(async () => {
  test.skip(!(await funcionesActivas()), 'Falta `npm run functions:serve`');
  await limpiar();
  desde = ahoraBd();
});
// Al terminar: limpia otra vez y borra los avisos creados (si la prueba ni empezó, no hace nada).
test.afterAll(async () => {
  if (!desde) return;
  await limpiar();
  borrarAvisosDesde(desde);
});

// Prueba: el organizador emite una constancia, el participante la descarga en PDF y cualquier persona verifica el folio.
test('emitir, descargar el PDF y verificar el folio', async ({ page, browser }) => {
  // Paso 1, emitir: el organizador abre la pantalla de emisión del evento.
  await iniciarSesion(page, 'organizador');
  await page.goto(`/organizar/${ID.cicloCine}/emision`);
  // Pablo debe aparecer ya seleccionado; se pulsa "Emitir 1 constancia" y se espera (hasta 20 segundos) a que diga "1 emitida".
  const destinatarios = page.getByRole('region', { name: 'Destinatarios' });
  await expect(destinatarios.getByRole('checkbox', { name: /Pablo Participante/ })).toBeChecked();
  await destinatarios.getByRole('button', { name: 'Emitir 1 constancia' }).click();
  await expect(destinatarios.getByRole('status').first()).toContainText(/0 por emitir\s*1 emitida/, { timeout: 20_000 });
  // En la base se lee el folio generado: debe tener el formato EVT-año-6 caracteres, y la constancia ya debe tener su archivo PDF.
  const folio = sql(`select folio from public.constancias where ${DE_PABLO}`);
  expect(folio).toMatch(/^EVT-\d{4}-[A-Z2-9]{6}$/);
  expect(sql(`select archivo_url is not null from public.constancias where ${DE_PABLO}`)).toBe('t');

  // El participante la ve y la descarga con URL firmada (K6).
  // Paso 2, descargar: se abre otra sesión como participante, que ve su constancia con el folio y descarga el PDF; se comprueba que el archivo sea de verdad un PDF.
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
  // Paso 3, verificar: se abre una sesión sin iniciar sesión y se entra a la página de verificación con el folio; debe mostrar el nombre de Pablo.
  const anonimo = await browser.newContext();
  const verificar = await anonimo.newPage();
  await verificar.goto(`/verificar/${folio}`);
  await expect(verificar.getByText('Pablo Participante')).toBeVisible();
  await anonimo.close();
});
