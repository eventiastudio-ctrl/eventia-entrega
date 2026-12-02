// 03 §2 Resolución de solicitudes, §18 suspender y reactivar, §19 bitácora (RF02, RF03, RF32, RF33).
// La bitácora es inmutable: las acciones de estas pruebas quedan registradas en ella.
import { expect, test } from '@playwright/test';
import { ahoraBd, borrarAvisosDesde, ID, iniciarSesion, sql } from './ayudas';

let desde = '';
const SOLICITUD = `(select id from public.solicitudes_evento where nombre_evento = 'Feria de Ciencias')`;
test.beforeAll(() => {
  desde = ahoraBd();
});
test.afterAll(() => {
  sql(`delete from public.revisiones_solicitud where solicitud_id = ${SOLICITUD} and revisado_en >= '${desde}';
       update public.solicitudes_evento set estado = 'pendiente', revisado_por = null, revisado_en = null, observaciones = null where id = ${SOLICITUD};
       update public.perfiles set suspendido_en = null, suspendido_por = null, motivo_suspension = null where id = '${ID.diego}';`);
  borrarAvisosDesde(desde);
});

test('rechazar una solicitud exige observaciones y avisa al solicitante', async ({ page }) => {
  await iniciarSesion(page, 'admin');
  await page.goto('/admin/solicitudes');
  await page.getByRole('link', { name: /Feria de Ciencias/ }).click();
  const resolver = page.getByRole('region', { name: 'Resolver solicitud' });
  await resolver.getByRole('button', { name: 'Rechazar' }).click();
  await expect(resolver.getByText('Escribe las observaciones para rechazar.')).toBeVisible();
  expect(sql(`select estado from public.solicitudes_evento where id = ${SOLICITUD}`)).toBe('pendiente');

  await resolver.getByLabel('Observaciones').fill('Falta la carta de la facultad.');
  await resolver.getByRole('button', { name: 'Rechazar' }).click();
  await expect(page.getByRole('region', { name: 'Resolver solicitud' })).toHaveCount(0);
  expect(sql(`select estado from public.solicitudes_evento where id = ${SOLICITUD}`)).toBe('rechazada');
  expect(Number(sql(`select count(*) from public.notificaciones where perfil_id = '${ID.participante}' and creado_en >= '${desde}'`))).toBeGreaterThan(0);
});

test('suspender y reactivar a un usuario, y verlo en la bitácora', async ({ page }) => {
  await iniciarSesion(page, 'admin');
  await page.goto('/admin/supervision');
  await page.getByRole('group', { name: 'Qué supervisar' }).getByRole('button', { name: 'Usuarios' }).click();
  await page.getByRole('search').getByLabel('Buscar').fill('diego');
  await page.getByRole('search').getByRole('button', { name: 'Buscar' }).click();
  const fila = page.getByRole('listitem').filter({ hasText: 'Diego Estudiante' });

  await fila.getByRole('button', { name: 'Suspender… Diego Estudiante' }).click();
  await fila.getByRole('button', { name: 'Suspender', exact: true }).click();
  await expect(fila.getByText('Escribe el motivo: es obligatorio.')).toBeVisible(); // sin motivo no se suspende
  await fila.getByLabel('Motivo').fill('Prueba E2E');
  await fila.getByRole('button', { name: 'Suspender', exact: true }).click();
  await expect(fila.getByText('Motivo: Prueba E2E')).toBeVisible();
  expect(sql(`select suspendido_en is not null from public.perfiles where id = '${ID.diego}'`)).toBe('t');

  await fila.getByRole('button', { name: 'Reactivar Diego Estudiante' }).click();
  await expect(fila.getByRole('button', { name: 'Suspender… Diego Estudiante' })).toBeVisible();
  expect(sql(`select suspendido_en is null from public.perfiles where id = '${ID.diego}'`)).toBe('t');

  await page.goto('/admin/bitacora');
  await expect(page.getByRole('heading', { name: 'Bitácora', level: 1 })).toBeVisible();
  await expect(page.getByText('Prueba E2E').first()).toBeVisible();
});
