// 03 §7 Mostrar gafete QR, disponible sin conexión (RF09; 08 O2).
import { expect, test } from '@playwright/test';
import { esperarServiceWorker, iniciarSesion } from './ayudas';

test('el gafete se ve después de recargar sin conexión', async ({ page, context }) => {
  await iniciarSesion(page, 'participante');
  await esperarServiceWorker(page);
  await page.goto('/gafete');
  const qr = page.getByRole('img', { name: 'Código QR de acceso de Pablo Participante' });
  await expect(qr).toBeVisible();

  await context.setOffline(true);
  await page.reload();
  await expect(qr).toBeVisible();
  await context.setOffline(false);
});
