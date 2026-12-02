// Permisos por rol en la interfaz (02; la BD los vuelve a revisar con RLS).
import { expect, test } from '@playwright/test';
import { ID, iniciarSesion } from './ayudas';

test('un participante no ve la bandeja del administrador', async ({ page }) => {
  await iniciarSesion(page, 'participante');
  await page.goto('/admin/solicitudes');
  await expect(page.getByRole('heading', { name: 'Solicitudes', level: 1 })).toHaveCount(0);
  await expect(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: /Admin/ })).toHaveCount(0);
});

test('el personal de apoyo no ve los reportes del evento', async ({ page }) => {
  await iniciarSesion(page, 'staff');
  await page.goto(`/organizar/${ID.semanaCultural}/reportes`);
  await expect(page.getByText('No tienes permiso para esta acción.')).toBeVisible();
});
