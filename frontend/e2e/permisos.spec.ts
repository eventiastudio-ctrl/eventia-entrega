// Permisos por rol en la interfaz (02; la BD los vuelve a revisar con RLS).
import { expect, test } from '@playwright/test';
import { ID, iniciarSesion } from './ayudas';

test('un participante no ve la bandeja del administrador', async ({ page }) => {
  await iniciarSesion(page, 'participante');
  // Intenta abrir a la fuerza una pantalla que es solo para administradores.
  await page.goto('/admin/solicitudes');
  // No debe aparecer el título de esa pantalla...
  await expect(page.getByRole('heading', { name: 'Solicitudes', level: 1 })).toHaveCount(0);
  // ...ni el enlace "Admin" en el menú principal.
  await expect(page.getByRole('navigation', { name: 'Principal' }).getByRole('link', { name: /Admin/ })).toHaveCount(0);
});

test('el personal de apoyo no ve los reportes del evento', async ({ page }) => {
  await iniciarSesion(page, 'staff');
  // El personal de apoyo escribe la dirección de los reportes directamente.
  await page.goto(`/organizar/${ID.semanaCultural}/reportes`);
  // La app debe negarle el acceso con un aviso de falta de permiso.
  await expect(page.getByText('No tienes permiso para esta acción.')).toBeVisible();
});
