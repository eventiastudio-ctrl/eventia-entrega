// 03 §8 Escaneo en línea (registro manual) y §10 sin conexión con sincronización (RF10–RF12; 08 O1, O12, O6).
import { expect, test, type Page } from '@playwright/test';
import { ID, iniciarSesion, sql } from './ayudas';

const limpiar = () =>
  sql(`delete from public.conflictos_asistencia where evento_id = '${ID.muestraCortos}' and perfil_id in ('${ID.diego}', '${ID.participante}');
       delete from public.asistencias where evento_id = '${ID.muestraCortos}' and perfil_id in ('${ID.diego}', '${ID.participante}');`);
test.beforeEach(limpiar);
test.afterAll(limpiar);

const asistencias = (perfil: string) =>
  Number(sql(`select count(*) from public.asistencias where evento_id = '${ID.muestraCortos}' and perfil_id = '${perfil}'`));

async function abrirRegistroManual(page: Page) {
  await page.goto(`/acceso/escaner?evento=${ID.muestraCortos}`);
  await expect(page.getByText(/^Precarga \d/)).toBeVisible();
  const aMano = page.getByRole('button', { name: /Registrar a mano|Registro manual/ }).first();
  await aMano.click();
  await expect(page.getByRole('heading', { name: 'Registro manual' })).toBeVisible();
}

async function registrar(page: Page, busqueda: string, nombre: string) {
  await page.getByLabel('Nombre o correo').fill(busqueda);
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await page.getByRole('button', { name: `Registrar entrada de ${nombre}` }).click();
  await page.getByRole('button', { name: 'Sí, registrar' }).click();
}

test('registro manual en línea y doble registro', async ({ page }) => {
  await iniciarSesion(page, 'staff');
  await abrirRegistroManual(page);
  await registrar(page, 'diego', 'Diego Estudiante');
  const resultado = page.getByRole('alertdialog');
  await expect(resultado.getByRole('heading', { name: 'Acceso registrado' })).toBeVisible();
  expect(asistencias(ID.diego)).toBe(1);
  await resultado.getByRole('button', { name: 'Siguiente escaneo' }).click();

  // Ya registrado: la búsqueda lo muestra con su hora de entrada y sin botón.
  await page.getByLabel('Nombre o correo').fill('diego');
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await expect(page.getByText(/Entró \d/)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Registrar entrada de Diego Estudiante' })).toHaveCount(0);
});

test('sin conexión queda pendiente y se sincroniza al volver la red', async ({ page, context }) => {
  await iniciarSesion(page, 'staff');
  await abrirRegistroManual(page);

  await context.setOffline(true);
  await expect(page.getByRole('status').filter({ hasText: 'Sin conexión' })).toBeVisible();
  await registrar(page, 'participante@eventia.test', 'Pablo Participante');
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await expect(page.getByRole('link', { name: '1 pendiente' })).toBeVisible();
  expect(asistencias(ID.participante)).toBe(0);
  await page.getByRole('alertdialog').getByRole('button', { name: 'Siguiente escaneo' }).click();

  await context.setOffline(false);
  await expect(page.getByRole('link', { name: '0 pendientes' })).toBeVisible({ timeout: 15_000 });
  expect(asistencias(ID.participante)).toBe(1);
});

// Informe de hallazgos 2026-11-28, 02a: por http://<IP> (teléfono en la red local) el navegador
// no ofrece crypto.randomUUID y «Sí, registrar» no respondía. Se simula quitándolo.
test('sin crypto.randomUUID (http por IP) el registro manual sin conexión responde', async ({ page, context }) => {
  await page.addInitScript(() => {
    delete (Crypto.prototype as { randomUUID?: unknown }).randomUUID;
  });
  await iniciarSesion(page, 'staff');
  await abrirRegistroManual(page);
  expect(await page.evaluate(() => typeof crypto.randomUUID)).toBe('undefined');

  await context.setOffline(true);
  await expect(page.getByRole('status').filter({ hasText: 'Sin conexión' })).toBeVisible();
  await registrar(page, 'participante@eventia.test', 'Pablo Participante');
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await expect(page.getByRole('link', { name: '1 pendiente' })).toBeVisible();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Siguiente escaneo' }).click();

  await context.setOffline(false);
  await expect(page.getByRole('link', { name: '0 pendientes' })).toBeVisible({ timeout: 15_000 });
  expect(asistencias(ID.participante)).toBe(1);
});

// RN-58b (D78): botón independiente «Registrar entrada excepcional»: busca por nombre a alguien sin inscripción.
const JASON = '00000000-0000-4000-a000-0000000000b1'; // cuenta del equipo: sin inscripciones
const limpiarJason = () => sql(`delete from public.asistencias where evento_id = '${ID.muestraCortos}' and perfil_id = '${JASON}';`);

test('entrada excepcional por nombre: buscar, elegir, motivo y registrar', async ({ page }) => {
  limpiarJason();
  try {
    await iniciarSesion(page, 'staff');
    await page.goto(`/acceso/escaner?evento=${ID.muestraCortos}`);
    await expect(page.getByText(/^Precarga \d/)).toBeVisible();
    await page.getByRole('button', { name: 'Registrar entrada excepcional' }).click();
    const hoja = page.getByRole('dialog', { name: 'Registrar entrada excepcional' });
    await hoja.getByLabel('Nombre de la persona').fill('ja');
    await hoja.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(hoja.getByText('Escribe al menos 3 letras del nombre.')).toBeVisible();
    await hoja.getByLabel('Nombre de la persona').fill('jason');
    await hoja.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(hoja.getByText('ja***@eventia.test')).toBeVisible(); // correo enmascarado
    await hoja.getByRole('button', { name: /Elegir a Jason Voorhees/ }).click();
    const formulario = page.getByRole('dialog', { name: 'Entrada excepcional' });
    await expect(formulario.getByText('Jason Voorhees')).toBeVisible();
    await formulario.getByRole('button', { name: 'Autorizar' }).click(); // sin motivo
    await expect(formulario.getByText('Escribe el motivo: es obligatorio.')).toBeVisible();
    await formulario.getByLabel('Motivo (obligatorio)').fill('Ponente invitado');
    await formulario.getByRole('button', { name: 'Autorizar' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    expect(sql(`select tipo_registro || '/' || metodo_registro from public.asistencias where evento_id = '${ID.muestraCortos}' and perfil_id = '${JASON}'`)).toBe('excepcional/manual');
  } finally {
    limpiarJason();
  }
});

test('el botón de entrada excepcional no aparece si el evento no la permite', async ({ page }) => {
  await iniciarSesion(page, 'organizador');
  await page.goto(`/acceso/escaner?evento=${ID.cicloCine}`); // no permite entradas excepcionales
  await expect(page.getByText(/^Precarga \d/)).toBeVisible();
  await page.waitForTimeout(1500);
  await expect(page.getByRole('button', { name: 'Registrar entrada excepcional' })).toHaveCount(0);
});
