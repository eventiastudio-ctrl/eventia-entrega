// 03 §4 Invitación y canje de código (RF06; RN-20…23).
import { expect, test } from '@playwright/test';
import { ahoraBd, borrarAvisosDesde, ID, iniciarSesion, sql } from './ayudas';

let desde = '';
const limpiar = () => sql(`delete from public.membresias_evento where usuario_id = '${ID.maria}' and evento_id = '${ID.semanaCultural}';`);
test.beforeAll(() => {
  limpiar();
  desde = ahoraBd();
});
test.afterAll(() => {
  limpiar();
  borrarAvisosDesde(desde);
});

test('canjear un código por enlace da el rol y la pestaña Organizar', async ({ page }) => {
  await iniciarSesion(page, 'maria');
  const nav = page.getByRole('navigation', { name: 'Principal' });
  await expect(nav.getByRole('link', { name: 'Organizar' })).toHaveCount(0);

  await page.goto('/unirse/APYSEMANA2');
  await expect(page.getByLabel('Código')).toHaveValue('APYSEMANA2');
  await page.getByRole('button', { name: /Unirme|Unirse|Confirmar/ }).click();
  await expect(page.getByRole('status')).toContainText('de «Semana Cultural 2026»');
  await expect(nav.getByRole('link', { name: 'Organizar' })).toBeVisible();
  expect(sql(`select rol from public.membresias_evento where usuario_id = '${ID.maria}' and evento_id = '${ID.semanaCultural}'`)).toBe('personal_apoyo');
  // El organizador recibe el aviso (colaborador_unido).
  expect(Number(sql(`select count(*) from public.notificaciones where perfil_id = '${ID.organizador}' and tipo = 'colaborador_unido' and creado_en >= '${desde}'`))).toBe(1);
});

test('un código revocado no se canjea', async ({ page }) => {
  await iniciarSesion(page, 'diego');
  await page.goto('/unirse');
  await page.getByLabel('Código').fill('REVCDA2345');
  await page.getByRole('button', { name: /Unirme|Unirse|Confirmar/ }).click();
  await expect(page.getByRole('alert')).toContainText('fue revocado');
});

// RN-27a: no se canjea un código si hay traslape con una inscripción o colaboración en otro evento.
test('un código no se canjea si hay conflicto de horario con otro evento', async ({ page }) => {
  const CONCURSO = '00000000-0000-4000-c000-000000000030'; // Concurso de Programación: cae dentro de la Semana Cultural
  limpiar(); // la prueba de arriba dejó a María como apoyo y el canje repetido es idempotente (RN-22)
  sql(`insert into public.inscripciones (evento_id, perfil_id) values ('${CONCURSO}', '${ID.maria}') on conflict do nothing;`);
  try {
    await iniciarSesion(page, 'maria');
    await page.goto('/unirse/APYSEMANA2');
    await page.getByRole('button', { name: /Unirme|Unirse|Confirmar/ }).click();
    await expect(page.getByRole('alert')).toContainText('conflicto de horario');
    expect(sql(`select count(*) from public.membresias_evento where usuario_id = '${ID.maria}' and evento_id = '${ID.semanaCultural}'`)).toBe('0');
  } finally {
    sql(`delete from public.inscripciones where evento_id = '${CONCURSO}' and perfil_id = '${ID.maria}';`);
  }
});
