// 03 §16 Revisión de conflictos de sincronización (P31; RN-55, RN-57).
import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { ID, iniciarSesion, sql } from './ayudas';

const limpiar = () =>
  sql(`delete from public.conflictos_asistencia where evento_id = '${ID.muestraCortos}' and perfil_id = '${ID.diego}';
       delete from public.asistencias where evento_id = '${ID.muestraCortos}' and perfil_id = '${ID.diego}';`);
test.beforeAll(() => {
  limpiar();
  // Lo que deja una sincronización sin cupo: un escaneo excepcional de Diego (08 O5).
  sql(`insert into public.conflictos_asistencia (id_cliente, evento_id, perfil_id, registrado_por, tipo_registro, motivo_excepcion, escaneado_en, motivo)
       values ('${randomUUID()}', '${ID.muestraCortos}', '${ID.diego}', '${ID.staff}', 'excepcional', 'Ponente invitado', now() - interval '10 minutes', 'SIN_CAPACIDAD');`);
});
test.afterAll(limpiar);

test('el organizador acepta un conflicto y queda la asistencia', async ({ page }) => {
  await iniciarSesion(page, 'organizador');
  await page.goto(`/organizar/${ID.semanaCultural}/conflictos`);
  const tarjeta = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Diego Estudiante' }) });
  await expect(tarjeta.getByText('Pendiente')).toBeVisible();
  await expect(tarjeta.getByText('Motivo de la excepcional: Ponente invitado')).toBeVisible();

  await tarjeta.getByRole('button', { name: 'Decidir sobre Diego Estudiante' }).click();
  await tarjeta.getByLabel('Nota (opcional)').fill('Autorizado por la dirección');
  await tarjeta.getByRole('button', { name: 'Aceptar asistencia' }).click();
  await expect(page.getByRole('status').filter({ hasText: 'Aceptado: Diego Estudiante queda con asistencia.' })).toBeVisible();
  await expect(page.getByText('No hay conflictos pendientes.')).toBeVisible();
  expect(sql(`select estado from public.conflictos_asistencia where evento_id = '${ID.muestraCortos}' and perfil_id = '${ID.diego}'`)).toBe('aceptado');
  expect(sql(`select count(*) from public.asistencias where evento_id = '${ID.muestraCortos}' and perfil_id = '${ID.diego}'`)).toBe('1');
});
