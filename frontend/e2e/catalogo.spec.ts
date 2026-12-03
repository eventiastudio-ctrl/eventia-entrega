// P5 · Catálogo como boletos (D71): fichas de tipo y paleta guardada en el dispositivo.
// Plan de pruebas: 08 §E2E en el repositorio (catalogo.spec.ts).
// Herramientas de Playwright y ayudas del proyecto (ids de prueba y ejecutar SQL).
import { expect, test } from '@playwright/test';
import { ID, sql } from './ayudas';

// Prueba 1: las fichas de tipo filtran el catálogo y la ficha elegida queda marcada.
test('las fichas de tipo filtran el catálogo y la elegida queda marcada', async ({ page }) => {
  await page.goto('/');
  // Cuenta cuántos boletos (eventos) se ven al principio, para comparar después de filtrar.
  const boletos = page.locator('.catalogo__lista > li');
  await expect(boletos.first()).toBeVisible();
  const total = await boletos.count();

  // Pulsa la ficha "Feria": queda marcada como activa, la dirección web incluye tipo=feria y la lista cambia.
  const feria = page.getByRole('button', { name: 'Feria', exact: true });
  await feria.click();
  await expect(feria).toHaveAttribute('aria-pressed', 'true');
  await expect(page).toHaveURL(/tipo=feria/);
  await expect(boletos).not.toHaveCount(total);
  // Todos los boletos que quedan deben ser de tipo feria.
  for (const b of await boletos.all()) await expect(b).toHaveAttribute('data-tipo', 'feria');

  // Pulsa "Todos": se quita el filtro y vuelve a verse el total original.
  await page.getByRole('button', { name: 'Todos', exact: true }).click();
  await expect(boletos).toHaveCount(total);
});

// Prueba 2: la paleta de colores elegida se aplica, cambia la forma del boleto y se recuerda al recargar la página.
test('la paleta elegida se aplica, cambia la forma del boleto y sigue tras recargar', async ({ page }) => {
  await page.goto('/');
  // Al inicio no hay ninguna paleta elegida (es la de origen) y los boletos tienen su forma normal con talón.
  const html = page.locator('html');
  await expect(html).not.toHaveAttribute('data-paleta', /.+/);
  await expect(page.locator('.boleto__talon-tipo').first()).toBeVisible();

  // Elige "Océano y menta": la página cambia de paleta y los boletos pasan a mostrar barras.
  await page.getByLabel('Paleta de colores').selectOption({ label: 'Océano y menta' });
  await expect(html).toHaveAttribute('data-paleta', 'oceano');
  await expect(html).toHaveAttribute('data-forma', 'barras');
  await expect(page.locator('.boleto__barras').first()).toBeVisible();

  // Recarga la página: la paleta sigue aplicada porque quedó guardada en el dispositivo.
  await page.reload();
  await expect(html).toHaveAttribute('data-paleta', 'oceano');
  await expect(page.getByLabel('Paleta de colores')).toHaveValue('oceano');

  // Elige "Jacaranda" (la paleta original): se quitan los ajustes y todo vuelve a la forma normal.
  await page.getByLabel('Paleta de colores').selectOption({ label: 'Jacaranda' });
  await expect(html).not.toHaveAttribute('data-paleta', /.+/);
  await expect(html).not.toHaveAttribute('data-forma', /.+/);
});

// Prueba 3: un evento con sesiones muestra sus días de forma resumida: si son seguidos, "Del … al …"; si están separados, "a, b y c".
test('un evento con sesiones muestra sus días: seguidos «Del … al …», separados «a, b y c» (RN-110a)', async ({ page }) => {
  // Prepara datos temporales: crea un evento de prueba con tres sesiones (10, 12 y 15 de marzo), copiando la organización de otro evento.
  const ID_TMP = '00000000-0000-4000-c000-0000000000fe';
  sql(`insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en, requiere_inscripcion, estado)
       select '${ID_TMP}', organizacion_id, creado_por, 'taller', 'Prueba fechas tmp', 'Aula', '2027-03-10 16:00+00', '2027-03-16 20:00+00', true, 'publicado'
         from public.eventos where id = '${ID.cicloCine}';
       insert into public.sesiones (evento_id, inicia_en, termina_en) values
         ('${ID_TMP}', '2027-03-10 16:00+00', '2027-03-10 19:00+00'),
         ('${ID_TMP}', '2027-03-12 16:00+00', '2027-03-12 19:00+00'),
         ('${ID_TMP}', '2027-03-15 16:00+00', '2027-03-15 19:00+00');`);
  // Dentro de un bloque protegido, para poder limpiar aunque la prueba falle.
  try {
    // Abre el catálogo y busca el boleto del evento temporal; con días separados debe mostrar "10, 12 y 15 mar 2027" con su horario.
    await page.goto('/');
    const boleto = page.getByRole('listitem').filter({ hasText: 'Prueba fechas tmp' });
    await expect(boleto).toContainText('10, 12 y 15 mar 2027, 10:00–13:00');
    // Mueve las sesiones para que queden en días seguidos (10, 11 y 12).
    sql(`update public.sesiones set inicia_en = '2027-03-11 16:00+00', termina_en = '2027-03-11 19:00+00' where evento_id = '${ID_TMP}' and inicia_en = '2027-03-12 16:00+00';
         update public.sesiones set inicia_en = '2027-03-12 16:00+00', termina_en = '2027-03-12 19:00+00' where evento_id = '${ID_TMP}' and inicia_en = '2027-03-15 16:00+00';`);
    // Recarga: ahora, al ser días seguidos, debe mostrar "Del 10 al 12 mar 2027".
    await page.reload();
    await expect(boleto).toContainText('Del 10 al 12 mar 2027, 10:00–13:00');
  // Pase lo que pase, borra el evento temporal para no dejar datos de prueba.
  } finally {
    sql(`delete from public.eventos where id = '${ID_TMP}';`);
  }
});
