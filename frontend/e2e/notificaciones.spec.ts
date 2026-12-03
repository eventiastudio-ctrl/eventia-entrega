// Notificaciones (RF15): contador y marcar leída.
import { expect, test } from '@playwright/test';
import { ID, iniciarSesion, sql } from './ayudas';

// Deja la notificación de "evento cancelado" como no leída, para que la prueba
// siempre arranque igual. Se ejecuta antes y después, así no deja el dato alterado.
const restaurar = () => sql(`update public.notificaciones set leida = false where perfil_id = '${ID.participante}' and tipo = 'evento_cancelado';`);
test.beforeAll(restaurar);
test.afterAll(restaurar);

test('el contador baja al marcar un aviso como leído', async ({ page }) => {
  await iniciarSesion(page, 'participante');
  const nav = page.getByRole('navigation', { name: 'Principal' });
  // Al entrar, el menú muestra que hay 1 notificación sin leer.
  await expect(nav.getByRole('link', { name: /1 notificación sin leer/ })).toBeVisible();
  await page.goto('/notificaciones');
  await page.getByRole('button', { name: /Marcar leída\s*: Evento cancelado/ }).click();
  // Ya no queda ningún aviso pendiente de marcar...
  await expect(page.getByRole('button', { name: /Marcar leída/ })).toHaveCount(0);
  // ...y el enlace del menú vuelve a llamarse solo "Perfil", sin el contador.
  await expect(nav.getByRole('link', { name: 'Perfil', exact: true })).toBeVisible();
});
