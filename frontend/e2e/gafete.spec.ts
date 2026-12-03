// 03 §7 Mostrar gafete QR, disponible sin conexión (RF09; 08 O2).
// Herramientas de Playwright y ayudas del proyecto (esperar al Service Worker e iniciar sesión).
import { expect, test } from '@playwright/test';
import { esperarServiceWorker, iniciarSesion } from './ayudas';

// Prueba: el gafete con el QR sigue viéndose aunque se recargue la página sin internet.
test('el gafete se ve después de recargar sin conexión', async ({ page, context }) => {
  // Entra como participante y espera a que la app deje listo lo necesario para funcionar sin red (el Service Worker).
  await iniciarSesion(page, 'participante');
  await esperarServiceWorker(page);
  // Abre el gafete y comprueba que se ve el código QR de Pablo.
  await page.goto('/gafete');
  const qr = page.getByRole('img', { name: 'Código QR de acceso de Pablo Participante' });
  await expect(qr).toBeVisible();

  // Corta el internet y recarga la página: el QR debe seguir apareciendo, porque quedó guardado en el dispositivo. Al final se vuelve a conectar.
  await context.setOffline(true);
  await page.reload();
  await expect(qr).toBeVisible();
  await context.setOffline(false);
});
