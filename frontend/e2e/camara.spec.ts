// 03 §8 Escaneo con la cámara (RF10; RN-40, RN-50): Chromium usa como cámara un video `.y4m` con
// el QR de Diego. El código sale de la BD (cambia con cada `db:reset`). Sin `ffmpeg` se omite.
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { ID, iniciarSesion, sql } from './ayudas';

const VIDEO = join(tmpdir(), 'eventia-e2e-qr-diego.y4m');
const hayFfmpeg = (() => {
  try {
    execFileSync('ffmpeg', ['-version'], { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
})();

if (hayFfmpeg) {
  // El QR lleva solo `credenciales.codigo` (regla 5), igual que el gafete.
  const codigo = sql(`select codigo from public.credenciales where perfil_id = '${ID.diego}' and estado = 'activa'`);
  const png = join(tmpdir(), 'eventia-e2e-qr-diego.png');
  execFileSync('node', ['-e', `require('qrcode').toFile(${JSON.stringify(png)}, ${JSON.stringify(codigo)}, { width: 400, margin: 4 })`]);
  execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-loop', '1', '-i', png, '-vf', 'scale=400:400,pad=640:480:120:40:white,format=yuv420p', '-t', '4', '-r', '15', VIDEO]);
}

test.skip(!hayFfmpeg, 'Falta ffmpeg para el video de la cámara falsa');
test.use({
  permissions: ['camera'],
  launchOptions: {
    executablePath: process.env.CHROME_PATH ?? '/usr/bin/chromium',
    args: ['--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${VIDEO}`],
  },
});

const limpiar = () => sql(`delete from public.asistencias where evento_id = '${ID.muestraCortos}' and perfil_id = '${ID.diego}';`);
test.beforeAll(limpiar);
test.afterAll(limpiar);

test('leer el QR con la cámara registra el acceso una sola vez', async ({ page }) => {
  await iniciarSesion(page, 'staff');
  await page.goto(`/acceso/escaner?evento=${ID.muestraCortos}`);
  const resultado = page.getByRole('alertdialog');
  await expect(resultado.getByRole('heading', { name: 'Acceso registrado' })).toBeVisible({ timeout: 15_000 });
  await expect(resultado.getByText('Diego Estudiante')).toBeVisible();
  expect(sql(`select metodo_registro from public.asistencias where evento_id = '${ID.muestraCortos}' and perfil_id = '${ID.diego}'`)).toBe('qr');

  // El video se repite: la siguiente lectura del mismo QR ya no crea otra asistencia (RN-50).
  await resultado.getByRole('button', { name: 'Siguiente escaneo' }).click();
  await expect(page.getByRole('alertdialog').getByRole('heading', { name: 'Ya registrado' })).toBeVisible({ timeout: 15_000 });
  expect(sql(`select count(*) from public.asistencias where evento_id = '${ID.muestraCortos}' and perfil_id = '${ID.diego}'`)).toBe('1');
});
