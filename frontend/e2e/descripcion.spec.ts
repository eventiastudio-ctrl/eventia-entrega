// D67: el responsable cambia la descripción de su actividad desde P22 (E11; 02 fila 15).
import { expect, test } from '@playwright/test';
import { ID, iniciarSesion, sql } from './ayudas';

const ORIGINAL = 'Fotografía con celular para principiantes.';

test.afterEach(() => {
  sql(`update public.eventos set descripcion = '${ORIGINAL}' where id = '${ID.tallerFotografia}';`);
});

test('el responsable edita la descripción de su actividad y queda guardada', async ({ page }) => {
  await iniciarSesion(page, 'responsable');
  await page.goto('/mis-actividades');
  await expect(page.getByRole('heading', { name: 'Mis actividades asignadas', level: 1 })).toBeVisible();
  await page.getByRole('link', { name: 'Editar descripción Taller de fotografía' }).click();

  await expect(page).toHaveURL(new RegExp(`/organizar/${ID.tallerFotografia}/descripcion$`));
  const campo = page.getByLabel('Descripción');
  await expect(campo).toHaveValue(ORIGINAL);
  await campo.fill('Trae tu celular con batería. Saldremos al jardín.');
  await page.getByRole('button', { name: 'Guardar descripción' }).click();
  await expect(page.getByText('Descripción guardada.')).toBeVisible();

  expect(sql(`select descripcion from public.eventos where id = '${ID.tallerFotografia}';`)).toBe(
    'Trae tu celular con batería. Saldremos al jardín.',
  );
});

test('el staff no ve la edición de descripción', async ({ page }) => {
  await iniciarSesion(page, 'staff');
  await page.goto('/organizar');
  await expect(page.getByRole('heading', { name: 'Mis eventos', level: 1 })).toBeVisible();
  await expect(page.getByRole('link', { name: /Editar descripción/ })).toHaveCount(0);
});
