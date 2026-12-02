// 03 §14 Notificaciones (RF15): contador y marcar leída.
import { expect, test } from '@playwright/test';
import { ID, iniciarSesion, sql } from './ayudas';

const restaurar = () => sql(`update public.notificaciones set leida = false where perfil_id = '${ID.participante}' and tipo = 'evento_cancelado';`);
test.beforeAll(restaurar);
test.afterAll(restaurar);

test('el contador baja al marcar un aviso como leído', async ({ page }) => {
  await iniciarSesion(page, 'participante');
  const nav = page.getByRole('navigation', { name: 'Principal' });
  await expect(nav.getByRole('link', { name: /1 notificación sin leer/ })).toBeVisible();
  await page.goto('/notificaciones');
  await page.getByRole('button', { name: /Marcar leída\s*: Evento cancelado/ }).click();
  await expect(page.getByRole('button', { name: /Marcar leída/ })).toHaveCount(0);
  await expect(nav.getByRole('link', { name: 'Perfil', exact: true })).toBeVisible();
});
