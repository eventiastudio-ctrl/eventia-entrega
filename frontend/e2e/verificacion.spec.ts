// 03 §12 Verificación pública de folio (RF13, RN-65).
import { expect, test } from '@playwright/test';
import { ID, sql } from './ayudas';

const FOLIO = 'EVT-2026-PRUEBA'; // RN-62: 6 caracteres sin 0, 1, I ni O
const limpiar = () => sql(`delete from public.constancias where folio = '${FOLIO}';`);
test.beforeAll(() => {
  limpiar();
  sql(`insert into public.constancias (evento_id, perfil_id, emitida_por, concepto, folio)
       values ('${ID.cicloCine}', '${ID.participante}', '${ID.organizador}', 'participante', '${FOLIO}');`);
});
test.afterAll(limpiar);

test('un folio válido muestra a quién y de qué evento, sin sesión', async ({ page }) => {
  // RN-65: sin espacios ni distinción de mayúsculas.
  await page.goto(`/verificar/${FOLIO.toLowerCase()}`);
  await expect(page.getByText('Pablo Participante')).toBeVisible();
  await expect(page.getByText('Ciclo de Cine Mexicano')).toBeVisible();
});

test('un folio que no existe lo dice', async ({ page }) => {
  await page.goto('/verificar/EVT-2026-NOEXISTE');
  await expect(page.getByText('No encontramos ese folio')).toBeVisible();
});
