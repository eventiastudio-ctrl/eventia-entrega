// 03 §2 Resolución de solicitudes, §18 suspender y reactivar, §19 bitácora (RF02, RF03, RF32, RF33).
// La bitácora es inmutable: las acciones de estas pruebas quedan registradas en ella.
// Herramientas de Playwright para escribir pruebas y comprobar resultados.
import { expect, test } from '@playwright/test';
// Ayudas del proyecto: hora de la base, borrar avisos, ids de prueba, iniciar sesión y ejecutar SQL.
import { ahoraBd, borrarAvisosDesde, ID, iniciarSesion, sql } from './ayudas';

// Aquí se guarda la hora en que empieza la prueba, para borrar después solo lo que ella creó.
let desde = '';
// Atajo de SQL que encuentra la solicitud "Feria de Ciencias"; se reutiliza en varias consultas.
const SOLICITUD = `(select id from public.solicitudes_evento where nombre_evento = 'Feria de Ciencias')`;
// Antes de todas las pruebas:
test.beforeAll(() => {
  // Anota la hora actual de la base de datos.
  desde = ahoraBd();
});
// Después de todas las pruebas: deja los datos como estaban.
test.afterAll(() => {
  // Una sola instrucción SQL con tres limpiezas: borra las revisiones creadas, devuelve la solicitud a "pendiente" y reactiva a Diego.
  sql(`delete from public.revisiones_solicitud where solicitud_id = ${SOLICITUD} and revisado_en >= '${desde}';
       update public.solicitudes_evento set estado = 'pendiente', revisado_por = null, revisado_en = null, observaciones = null where id = ${SOLICITUD};
       update public.perfiles set suspendido_en = null, suspendido_por = null, motivo_suspension = null where id = '${ID.diego}';`);
  // Borra los avisos que se generaron durante la prueba.
  borrarAvisosDesde(desde);
});

// Prueba 1: rechazar exige escribir observaciones, y al rechazar se avisa a quien hizo la solicitud.
test('rechazar una solicitud exige observaciones y avisa al solicitante', async ({ page }) => {
  // Entra con la cuenta de administrador.
  await iniciarSesion(page, 'admin');
  // Va a la lista de solicitudes.
  await page.goto('/admin/solicitudes');
  // Abre la solicitud "Feria de Ciencias".
  await page.getByRole('link', { name: /Feria de Ciencias/ }).click();
  // Es el panel donde se resuelve la solicitud.
  const resolver = page.getByRole('region', { name: 'Resolver solicitud' });
  // Pulsa Rechazar sin haber escrito observaciones.
  await resolver.getByRole('button', { name: 'Rechazar' }).click();
  // Debe aparecer el aviso que pide las observaciones.
  await expect(resolver.getByText('Escribe las observaciones para rechazar.')).toBeVisible();
  // En la base, la solicitud sigue "pendiente" porque no se rechazó.
  expect(sql(`select estado from public.solicitudes_evento where id = ${SOLICITUD}`)).toBe('pendiente');

  // Escribe las observaciones.
  await resolver.getByLabel('Observaciones').fill('Falta la carta de la facultad.');
  // Vuelve a pulsar Rechazar, ahora con observaciones.
  await resolver.getByRole('button', { name: 'Rechazar' }).click();
  // El panel desaparece: la solicitud ya se resolvió.
  await expect(page.getByRole('region', { name: 'Resolver solicitud' })).toHaveCount(0);
  // En la base, la solicitud ahora está "rechazada".
  expect(sql(`select estado from public.solicitudes_evento where id = ${SOLICITUD}`)).toBe('rechazada');
  // Debe haber al menos un aviso nuevo para el participante.
  expect(Number(sql(`select count(*) from public.notificaciones where perfil_id = '${ID.participante}' and creado_en >= '${desde}'`))).toBeGreaterThan(0);
});

// Prueba 2: suspender y reactivar a un usuario, y comprobar que queda en la bitácora.
test('suspender y reactivar a un usuario, y verlo en la bitácora', async ({ page }) => {
  // Entra como administrador.
  await iniciarSesion(page, 'admin');
  // Va a la pantalla de supervisión.
  await page.goto('/admin/supervision');
  // Elige supervisar la lista de Usuarios.
  await page.getByRole('group', { name: 'Qué supervisar' }).getByRole('button', { name: 'Usuarios' }).click();
  // Escribe "diego" en el buscador.
  await page.getByRole('search').getByLabel('Buscar').fill('diego');
  // Pulsa Buscar.
  await page.getByRole('search').getByRole('button', { name: 'Buscar' }).click();
  // Es la fila de Diego en la lista; con ella se hacen todas las acciones siguientes.
  const fila = page.getByRole('listitem').filter({ hasText: 'Diego Estudiante' });

  // Abre el formulario para suspender a Diego.
  await fila.getByRole('button', { name: 'Suspender… Diego Estudiante' }).click();
  // Intenta confirmar sin escribir motivo.
  await fila.getByRole('button', { name: 'Suspender', exact: true }).click();
  // Debe pedir el motivo.
  await expect(fila.getByText('Escribe el motivo: es obligatorio.')).toBeVisible(); // sin motivo no se suspende
  // Escribe el motivo "Prueba E2E".
  await fila.getByLabel('Motivo').fill('Prueba E2E');
  // Confirma la suspensión, ya con motivo.
  await fila.getByRole('button', { name: 'Suspender', exact: true }).click();
  // El motivo aparece en pantalla.
  await expect(fila.getByText('Motivo: Prueba E2E')).toBeVisible();
  // En la base, Diego figura como suspendido ("t" significa verdadero).
  expect(sql(`select suspendido_en is not null from public.perfiles where id = '${ID.diego}'`)).toBe('t');

  // Pulsa Reactivar para quitarle la suspensión.
  await fila.getByRole('button', { name: 'Reactivar Diego Estudiante' }).click();
  // Vuelve a aparecer el botón de Suspender: Diego ya está activo.
  await expect(fila.getByRole('button', { name: 'Suspender… Diego Estudiante' })).toBeVisible();
  // En la base, Diego ya no está suspendido.
  expect(sql(`select suspendido_en is null from public.perfiles where id = '${ID.diego}'`)).toBe('t');

  // Va a la bitácora (el historial de acciones).
  await page.goto('/admin/bitacora');
  // Confirma que se abrió la pantalla Bitácora.
  await expect(page.getByRole('heading', { name: 'Bitácora', level: 1 })).toBeVisible();
  // Debe aparecer el motivo "Prueba E2E" en el historial: la acción quedó registrada.
  await expect(page.getByText('Prueba E2E').first()).toBeVisible();
});
