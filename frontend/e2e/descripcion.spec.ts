// D67: el responsable cambia la descripción de su actividad desde P22 (E11; 02 fila 15).
// Herramientas de Playwright y ayudas del proyecto (ids de prueba, iniciar sesión y SQL).
import { expect, test } from '@playwright/test';
import { ID, iniciarSesion, sql } from './ayudas';

// Descripción original del Taller de fotografía, para poder restaurarla.
const ORIGINAL = 'Fotografía con celular para principiantes.';

// Después de cada prueba: devuelve la descripción del taller a su texto original, para no dejar datos cambiados.
test.afterEach(() => {
  sql(`update public.eventos set descripcion = '${ORIGINAL}' where id = '${ID.tallerFotografia}';`);
});

// Prueba: el responsable cambia la descripción de su actividad y el cambio queda guardado.
test('el responsable edita la descripción de su actividad y queda guardada', async ({ page }) => {
  // Entra como responsable, abre "Mis actividades asignadas" y pulsa editar la descripción del Taller de fotografía.
  await iniciarSesion(page, 'responsable');
  await page.goto('/mis-actividades');
  await expect(page.getByRole('heading', { name: 'Mis actividades asignadas', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Editar descripción Taller de fotografía' }).click();

  // Ya en la pantalla de edición: el campo muestra la descripción original, se reemplaza por una nueva y se pulsa Guardar; debe aparecer el mensaje "Descripción guardada".
  await expect(page).toHaveURL(new RegExp(`/organizar/${ID.tallerFotografia}/descripcion$`));
  const campo = page.getByLabel('Descripción');
  await expect(campo).toHaveValue(ORIGINAL);
  await campo.fill('Trae tu celular con batería. Saldremos al jardín.');
  await page.getByRole('button', { name: 'Guardar descripción' }).click();
  await expect(page.getByText('Descripción guardada.')).toBeVisible();

  // En la base se comprueba que la descripción realmente quedó con el texto nuevo.
  expect(sql(`select descripcion from public.eventos where id = '${ID.tallerFotografia}';`)).toBe(
    'Trae tu celular con batería. Saldremos al jardín.',
  );
});
