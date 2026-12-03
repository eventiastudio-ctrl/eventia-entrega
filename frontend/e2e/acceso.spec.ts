// 03 §8 Escaneo en línea (registro manual) y §10 sin conexión con sincronización (RF10–RF12; 08 O1, O12, O6).
import { expect, test, type Page } from '@playwright/test';
import { ID, iniciarSesion, sql } from './ayudas';

// Borra los datos de prueba de Diego y Pablo para que cada prueba empiece limpia.
const limpiar = () =>
  sql(`delete from public.conflictos_asistencia where evento_id = '${ID.muestraCortos}' and perfil_id in ('${ID.diego}', '${ID.participante}');
       delete from public.asistencias where evento_id = '${ID.muestraCortos}' and perfil_id in ('${ID.diego}', '${ID.participante}');`);
// Limpia antes de cada prueba y una vez más al terminar todas.
test.beforeEach(limpiar);
test.afterAll(limpiar);

// Cuenta cuántas asistencias tiene una persona en la base de datos.
const asistencias = (perfil: string) =>
  Number(sql(`select count(*) from public.asistencias where evento_id = '${ID.muestraCortos}' and perfil_id = '${perfil}'`));

// Entra a la pantalla del escáner y abre el modo de registro manual.
async function abrirRegistroManual(page: Page) {
  await page.goto(`/acceso/escaner?evento=${ID.muestraCortos}`);
  await expect(page.getByText(/^Precarga \d/)).toBeVisible();
  const aMano = page.getByRole('button', { name: /Registrar a mano|Registro manual/ }).first();
  await aMano.click();
  await expect(page.getByRole('heading', { name: 'Registro manual' })).toBeVisible();
}

// Busca a una persona, pulsa su botón de entrada y confirma.
async function registrar(page: Page, busqueda: string, nombre: string) {
  await page.getByLabel('Nombre o correo').fill(busqueda);
  await page.getByRole('button', { name: 'Buscar', exact: true }).click();
  await page.getByRole('button', { name: `Registrar entrada de ${nombre}` }).click();
  await page.getByRole('button', { name: 'Sí, registrar' }).click();
}

// Prueba 1: con internet, el registro se guarda al momento y no se puede repetir.
test('registro manual en línea y doble registro', async ({ page }) => {
  await iniciarSesion(page, 'staff');
  await abrirRegistroManual(page);
  await registrar(page, 'diego', 'Diego Estudiante');
  // Debe salir el aviso de acceso registrado y quedar 1 asistencia en la base.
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

// Prueba 2: sin internet el registro queda pendiente y se envía cuando vuelve la red.
test('sin conexión queda pendiente y se sincroniza al volver la red', async ({ page, context }) => {
  await iniciarSesion(page, 'staff');
  await abrirRegistroManual(page);

  // Se corta el internet: avisa "Sin conexión" y el registro queda pendiente, sin llegar aún a la base.
  await context.setOffline(true);
  await expect(page.getByRole('status').filter({ hasText: 'Sin conexión' })).toBeVisible();
  await registrar(page, 'participante@eventia.test', 'Pablo Participante');
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await expect(page.getByRole('link', { name: '1 pendiente' })).toBeVisible();
  expect(asistencias(ID.participante)).toBe(0);
  await page.getByRole('alertdialog').getByRole('button', { name: 'Siguiente escaneo' }).click();

  // Vuelve el internet: los pendientes se envían y ahora sí aparece en la base.
  await context.setOffline(false);
  await expect(page.getByRole('link', { name: '0 pendientes' })).toBeVisible({ timeout: 15_000 });
  expect(asistencias(ID.participante)).toBe(1);
});

// Informe de hallazgos 2026-11-28, 02a: por http://<IP> (teléfono en la red local) el navegador
// no ofrece crypto.randomUUID y «Sí, registrar» no respondía. Se simula quitándolo.
// Prueba 3: igual que la anterior, pero en un navegador sin crypto.randomUUID.
test('sin crypto.randomUUID (http por IP) el registro manual sin conexión responde', async ({ page, context }) => {
  // Antes de cargar la página, le quitamos randomUUID al navegador para simular el problema.
  await page.addInitScript(() => {
    delete (Crypto.prototype as { randomUUID?: unknown }).randomUUID;
  });
  await iniciarSesion(page, 'staff');
  await abrirRegistroManual(page);
  // Confirma que randomUUID de verdad ya no existe.
  expect(await page.evaluate(() => typeof crypto.randomUUID)).toBe('undefined');

  // Sin internet, el registro debe seguir funcionando y quedar pendiente.
  await context.setOffline(true);
  await expect(page.getByRole('status').filter({ hasText: 'Sin conexión' })).toBeVisible();
  await registrar(page, 'participante@eventia.test', 'Pablo Participante');
  await expect(page.getByRole('alertdialog')).toBeVisible();
  await expect(page.getByRole('link', { name: '1 pendiente' })).toBeVisible();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Siguiente escaneo' }).click();

  // Al volver la red, se sincroniza igual.
  await context.setOffline(false);
  await expect(page.getByRole('link', { name: '0 pendientes' })).toBeVisible({ timeout: 15_000 });
  expect(asistencias(ID.participante)).toBe(1);
});

// RN-58b (D78): botón independiente «Registrar entrada excepcional»: busca por nombre a alguien sin inscripción.
// Jason es una cuenta sin inscripción, ideal para probar la entrada excepcional.
const JASON = '00000000-0000-4000-a000-0000000000b1'; // cuenta del equipo: sin inscripciones
// Borra la asistencia de Jason.
const limpiarJason = () => sql(`delete from public.asistencias where evento_id = '${ID.muestraCortos}' and perfil_id = '${JASON}';`);

// Prueba 4: autorizar la entrada de alguien sin inscripción, buscándolo por nombre y dando un motivo.
test('entrada excepcional por nombre: buscar, elegir, motivo y registrar', async ({ page }) => {
  limpiarJason();
  try {
    await iniciarSesion(page, 'staff');
    await page.goto(`/acceso/escaner?evento=${ID.muestraCortos}`);
    await expect(page.getByText(/^Precarga \d/)).toBeVisible();
    // Abre la ventana para buscar a la persona.
    await page.getByRole('button', { name: 'Registrar entrada excepcional' }).click();
    const hoja = page.getByRole('dialog', { name: 'Registrar entrada excepcional' });
    // Con solo 2 letras no deja buscar: pide mínimo 3.
    await hoja.getByLabel('Nombre de la persona').fill('ja');
    await hoja.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(hoja.getByText('Escribe al menos 3 letras del nombre.')).toBeVisible();
    // Con una búsqueda válida aparece Jason, con su correo oculto en parte por privacidad.
    await hoja.getByLabel('Nombre de la persona').fill('jason');
    await hoja.getByRole('button', { name: 'Buscar', exact: true }).click();
    await expect(hoja.getByText('ja***@eventia.test')).toBeVisible(); // correo enmascarado
    // Elige a Jason y se abre el formulario de autorización.
    await hoja.getByRole('button', { name: /Elegir a Jason Voorhees/ }).click();
    const formulario = page.getByRole('dialog', { name: 'Entrada excepcional' });
    await expect(formulario.getByText('Jason Voorhees')).toBeVisible();
    // Si intenta autorizar sin motivo, avisa que es obligatorio.
    await formulario.getByRole('button', { name: 'Autorizar' }).click(); // sin motivo
    await expect(formulario.getByText('Escribe el motivo: es obligatorio.')).toBeVisible();
    // Con el motivo escrito sí autoriza, y en la base queda como excepcional y manual.
    await formulario.getByLabel('Motivo (obligatorio)').fill('Ponente invitado');
    await formulario.getByRole('button', { name: 'Autorizar' }).click();
    await expect(page.getByRole('alertdialog')).toBeVisible();
    expect(sql(`select tipo_registro || '/' || metodo_registro from public.asistencias where evento_id = '${ID.muestraCortos}' and perfil_id = '${JASON}'`)).toBe('excepcional/manual');
  // Pase lo que pase en la prueba, al final se limpia lo de Jason.
  } finally {
    limpiarJason();
  }
});

// Prueba 5: en un evento que no permite entradas excepcionales, el botón no debe aparecer.
test('el botón de entrada excepcional no aparece si el evento no la permite', async ({ page }) => {
  await iniciarSesion(page, 'organizador');
  await page.goto(`/acceso/escaner?evento=${ID.cicloCine}`); // no permite entradas excepcionales
  await expect(page.getByText(/^Precarga \d/)).toBeVisible();
  // Espera un momento y comprueba que el botón realmente no está.
  await page.waitForTimeout(1500);
  await expect(page.getByRole('button', { name: 'Registrar entrada excepcional' })).toHaveCount(0);
});
