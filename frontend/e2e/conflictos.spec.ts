// 03 §16 Revisión de conflictos de sincronización (P31; RN-55, RN-57).
// Herramientas: generador de ids únicos, Playwright y ayudas del proyecto (ids de prueba, iniciar sesión y SQL).
import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { ID, iniciarSesion, sql } from './ayudas';

// Limpieza: borra de la base los conflictos y asistencias de Diego en este evento.
const limpiar = () =>
  sql(`delete from public.conflictos_asistencia where evento_id = '${ID.muestraCortos}' and perfil_id = '${ID.diego}';
       delete from public.asistencias where evento_id = '${ID.muestraCortos}' and perfil_id = '${ID.diego}';`);
// Antes de la prueba: limpia y deja listo un conflicto de sincronización pendiente de Diego.
test.beforeAll(() => {
  limpiar();
  // Lo que deja una sincronización sin cupo: un escaneo excepcional de Diego (08 O5).
  // Se inserta el conflicto: no había cupo (SIN_CAPACIDAD) y el motivo de la entrada excepcional es "Ponente invitado".
  sql(`insert into public.conflictos_asistencia (id_cliente, evento_id, perfil_id, registrado_por, tipo_registro, motivo_excepcion, escaneado_en, motivo)
       values ('${randomUUID()}', '${ID.muestraCortos}', '${ID.diego}', '${ID.staff}', 'excepcional', 'Ponente invitado', now() - interval '10 minutes', 'SIN_CAPACIDAD');`);
});
// Al terminar, vuelve a limpiar.
test.afterAll(limpiar);

// Prueba: el organizador acepta un conflicto de sincronización y Diego queda con su asistencia.
test('el organizador acepta un conflicto y queda la asistencia', async ({ page }) => {
  // Entra como organizador y abre la pantalla de conflictos del evento.
  await iniciarSesion(page, 'organizador');
  await page.goto(`/organizar/${ID.semanaCultural}/conflictos`);
  // Busca la tarjeta de Diego: debe aparecer como "Pendiente" y mostrar el motivo de la entrada excepcional.
  const tarjeta = page.getByRole('listitem').filter({ has: page.getByRole('heading', { name: 'Diego Estudiante' }) });
  await expect(tarjeta.getByText('Pendiente')).toBeVisible();
  await expect(tarjeta.getByText('Motivo de la excepcional: Ponente invitado')).toBeVisible();

  // Decide sobre el conflicto: escribe una nota y pulsa "Aceptar asistencia".
  await tarjeta.getByRole('button', { name: 'Decidir sobre Diego Estudiante' }).click();
  await tarjeta.getByLabel('Nota (opcional)').fill('Autorizado por la dirección');
  await tarjeta.getByRole('button', { name: 'Aceptar asistencia' }).click();
  // Debe aparecer el mensaje de aceptado y ya no quedar conflictos pendientes.
  await expect(page.getByRole('status').filter({ hasText: 'Aceptado: Diego Estudiante queda con asistencia.' })).toBeVisible();
  await expect(page.getByText('No hay conflictos pendientes.')).toBeVisible();
  // En la base, el conflicto queda "aceptado" y Diego tiene exactamente una asistencia.
  expect(sql(`select estado from public.conflictos_asistencia where evento_id = '${ID.muestraCortos}' and perfil_id = '${ID.diego}'`)).toBe('aceptado');
  expect(sql(`select count(*) from public.asistencias where evento_id = '${ID.muestraCortos}' and perfil_id = '${ID.diego}'`)).toBe('1');
});
