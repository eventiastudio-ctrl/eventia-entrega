// Genera las capturas del manual de usuario (Documentacion academica/capturas). No es una prueba
// de regresión: solo corre con CAPTURAS=1 (`CAPTURAS=1 npx playwright test e2e/capturas.spec.ts`).
// Usa únicamente cuentas de demostración del seed; no escribe datos.
import { test } from '@playwright/test';
import { ID, iniciarSesion } from './ayudas';

test.skip(!process.env.CAPTURAS, 'solo para regenerar las capturas del manual');
const DIR = 'Documentacion academica/capturas';

async function foto(page: import('@playwright/test').Page, ruta: string, nombre: string) {
  await page.goto(ruta);
  await page.waitForLoadState('networkidle');
  await page.screenshot({ path: `${DIR}/${nombre}.png`, fullPage: true });
}

test('capturas sin sesión', async ({ page }) => {
  await foto(page, '/login', '01-inicio-de-sesion');
  await foto(page, '/', '02-catalogo');
  await foto(page, `/eventos/${ID.semanaCultural}`, '03-detalle-evento');
});

test('capturas del participante', async ({ page }) => {
  await iniciarSesion(page, 'participante');
  await foto(page, '/mis-inscripciones', '04-mis-inscripciones');
  await foto(page, '/gafete', '05-gafete-qr');
  await foto(page, '/constancias', '06-mis-constancias');
  await foto(page, '/calendario', '07-calendario');
  await foto(page, '/perfil', '08-perfil');
  await foto(page, '/notificaciones', '09-notificaciones');
});

test('capturas del organizador', async ({ page }) => {
  await iniciarSesion(page, 'organizador');
  await foto(page, '/organizar', '10-mis-eventos');
  await foto(page, `/organizar/${ID.semanaCultural}/actividades`, '11-actividades');
  await foto(page, `/organizar/${ID.tallerFotografia}/sesiones`, '12-sesiones');
  await foto(page, `/organizar/${ID.semanaCultural}/inscritos`, '13-inscritos');
  await foto(page, `/organizar/${ID.semanaCultural}/reportes`, '14-reportes');
  await foto(page, `/organizar/${ID.semanaCultural}/plantillas`, '15-plantillas');
});

test('capturas del personal de apoyo y el administrador', async ({ page }) => {
  await iniciarSesion(page, 'staff');
  await foto(page, '/acceso', '16-control-de-acceso');
  await foto(page, '/acceso/cola', '17-cola-sin-conexion');
  await page.context().clearCookies();
  await page.evaluate(() => localStorage.clear());
  await iniciarSesion(page, 'admin');
  await foto(page, '/admin/solicitudes', '18-solicitudes');
  await foto(page, '/admin/supervision', '19-supervision');
  await foto(page, '/admin/bitacora', '20-bitacora');
});
