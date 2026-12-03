// 03 §8 Escaneo con la cámara (RF10; RN-40, RN-50): Chromium usa como cámara un video `.y4m` con
// el QR de Diego. El código sale de la BD (cambia con cada `db:reset`). Sin `ffmpeg` se omite.
// Herramientas que se necesitan: ejecutar programas externos, manejar rutas y la carpeta temporal, Playwright y las ayudas del proyecto.
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { ID, iniciarSesion, sql } from './ayudas';

// Define dónde se guardará el video de la cámara falsa y comprueba si ffmpeg (el programa que crea el video) está instalado.
const VIDEO = join(tmpdir(), 'eventia-e2e-qr-diego.y4m');
const hayFfmpeg = (() => {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();

// Si hay ffmpeg, prepara la cámara falsa: toma de la base el código de Diego, crea con él la imagen de un QR y la convierte en un video corto.
if (hayFfmpeg) {
  // El QR lleva solo `credenciales.codigo` (regla 5), igual que el gafete.
  const codigo = sql(`select codigo from public.credenciales where perfil_id = '${ID.diego}' and estado = 'activa'`);
  const png = join(tmpdir(), 'eventia-e2e-qr-diego.png');
  execFileSync('node', ['-e', `require('qrcode').toFile(${JSON.stringify(png)}, ${JSON.stringify(codigo)}, { width: 400, margin: 4 })`]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-i', png, '-vf', 'scale=400:400,pad=640:480:120:40:white,format=yuv420p', '-t', '4', '-r', '15', VIDEO]);
}

// Configuración: si no hay ffmpeg la prueba se omite, y el navegador se abre con permiso de cámara usando ese video como si fuera la cámara real.
test.skip(!hayFfmpeg, 'Falta ffmpeg para el video de la cámara falsa');
test.use({
  permissions: ['camera'],
  launchOptions: {
    executablePath: process.env.CHROME_PATH ?? '/usr/bin/chromium',
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${VIDEO}`],
  },
});

// Limpieza: borra la asistencia de Diego antes y después de la prueba, para empezar siempre desde cero.
const limpiar = () => sql(`delete from public.asistencias where evento_id = '${ID.muestraCortos}' and perfil_id = '${ID.diego}';`);
test.beforeAll(limpiar);
test.afterAll(limpiar);

// Prueba: el staff entra al escáner, la cámara "ve" el QR de Diego y el acceso se registra una sola vez.
test('leer el QR con la cámara registra el acceso una sola vez', async ({ page }) => {
  await iniciarSesion(page, 'staff');
  await page.goto(`/acceso/escaner?evento=${ID.muestraCortos}`);
  // Primera lectura: debe aparecer "Acceso registrado" con el nombre de Diego, y en la base queda una asistencia con método qr.
  const resultado = page.getByRole('alertdialog');
  await expect(resultado.getByRole('heading', { name: 'Acceso registrado' })).toBeVisible({ timeout: 15_000 });
  await expect(resultado.getByText('Diego Estudiante')).toBeVisible();
  expect(sql(`select metodo_registro from public.asistencias where evento_id = '${ID.muestraCortos}' and perfil_id = '${ID.diego}'`)).toBe('qr');

  // Segunda lectura del mismo QR: debe decir "Ya registrado" y en la base debe seguir habiendo una sola asistencia.
  // El video se repite: la siguiente lectura del mismo QR ya no crea otra asistencia (RN-50).
  await resultado.getByRole('button', { name: 'Siguiente escaneo' }).click();
  await expect(page.getByRole('alertdialog').getByRole('heading', { name: 'Ya registrado' })).toBeVisible({ timeout: 15_000 });
  expect(sql(`select count(*) from public.asistencias where evento_id = '${ID.muestraCortos}' and perfil_id = '${ID.diego}'`)).toBe('1');
});
