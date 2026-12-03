// 03 §4 Invitación y canje de código (RF06; RN-20…23).
// Herramientas de Playwright y ayudas del proyecto (hora de la base, borrar avisos, ids de prueba, iniciar sesión y SQL).
import { expect, test } from '@playwright/test';
import { ahoraBd, borrarAvisosDesde, ID, iniciarSesion, sql } from './ayudas';

// Aquí se guarda la hora de inicio, para borrar después los avisos que cree la prueba.
let desde = '';
// Limpieza: quita a María del equipo de la Semana Cultural, para empezar sin pertenecer a él.
const limpiar = () => sql(`delete from public.membresias_evento where usuario_id = '${ID.maria}' and evento_id = '${ID.semanaCultural}';`);
// Antes de todo: limpia y anota la hora.
test.beforeAll(() => {
  limpiar();
  desde = ahoraBd();
});
// Al terminar: limpia otra vez y borra los avisos creados.
test.afterAll(() => {
  limpiar();
  borrarAvisosDesde(desde);
});

// Prueba 1: María canjea un código de invitación desde un enlace y recibe el rol de apoyo; con eso le aparece la pestaña Organizar.
test('canjear un código por enlace da el rol y la pestaña Organizar', async ({ page }) => {
  // Entra como María. Al principio no debe tener la pestaña Organizar en el menú.
  await iniciarSesion(page, 'maria');
  const nav = page.getByRole('navigation', { name: 'Principal' });
  await expect(nav.getByRole('link', { name: 'Organizar' })).toHaveCount(0);

  // Abre el enlace de invitación: el código ya viene escrito en el campo. Pulsa el botón para unirse (se aceptan varios textos posibles del botón), aparece el mensaje de que se unió a la Semana Cultural y ahora sí se ve la pestaña Organizar.
  await page.goto('/unirse/APYSEMANA2');
  await expect(page.getByLabel('Código')).toHaveValue('APYSEMANA2');
  await page.getByRole('button', { name: /Unirme|Unirse|Confirmar/ }).click();
  await expect(page.getByRole('status')).toContainText('de «Semana Cultural 2026»');
  await expect(nav.getByRole('link', { name: 'Organizar' })).toBeVisible();
  // En la base, María queda con el rol de personal de apoyo en ese evento.
  expect(sql(`select rol from public.membresias_evento where usuario_id = '${ID.maria}' and evento_id = '${ID.semanaCultural}'`)).toBe('personal_apoyo');
  // El organizador recibe el aviso (colaborador_unido).
  // Y el organizador recibe exactamente un aviso de que alguien se unió.
  expect(Number(sql(`select count(*) from public.notificaciones where perfil_id = '${ID.organizador}' and tipo = 'colaborador_unido' and creado_en >= '${desde}'`))).toBe(1);
});

// Prueba 2: un código que ya fue revocado no se puede canjear.
test('un código revocado no se canjea', async ({ page }) => {
  // Diego entra, escribe a mano un código revocado y pulsa Unirme: debe aparecer un error que dice que fue revocado.
  await iniciarSesion(page, 'diego');
  await page.goto('/unirse');
  await page.getByLabel('Código').fill('REVCDA2345');
  await page.getByRole('button', { name: /Unirme|Unirse|Confirmar/ }).click();
  await expect(page.getByRole('alert')).toContainText('fue revocado');
});

// Prueba 3: no se puede canjear un código si el horario del evento choca con otro evento en el que la persona ya está inscrita.
// RN-27a: no se canjea un código si hay traslape con una inscripción o colaboración en otro evento.
test('un código no se canjea si hay conflicto de horario con otro evento', async ({ page }) => {
  // Prepara el choque de horario: el Concurso de Programación ocurre dentro de la Semana Cultural.
  const CONCURSO = '00000000-0000-4000-c000-000000000030'; // Concurso de Programación: cae dentro de la Semana Cultural
  // Se limpia de nuevo porque la prueba anterior dejó a María dentro del equipo, y canjear otra vez un código ya canjeado no hace nada (así no saldría el error de horario).
  limpiar(); // la prueba de arriba dejó a María como apoyo y el canje repetido es idempotente (RN-22)
  // Inscribe a María en ese otro evento (si ya estuviera inscrita, no pasa nada).
  sql(`insert into public.inscripciones (evento_id, perfil_id) values ('${CONCURSO}', '${ID.maria}') on conflict do nothing;`);
  // Dentro de un bloque protegido, para limpiar aunque la prueba falle.
  try {
    // María intenta canjear el código de la Semana Cultural: debe salir un error de conflicto de horario y en la base no queda como miembro del equipo.
    await iniciarSesion(page, 'maria');
    await page.goto('/unirse/APYSEMANA2');
    await page.getByRole('button', { name: /Unirme|Unirse|Confirmar/ }).click();
    await expect(page.getByRole('alert')).toContainText('conflicto de horario');
    expect(sql(`select count(*) from public.membresias_evento where usuario_id = '${ID.maria}' and evento_id = '${ID.semanaCultural}'`)).toBe('0');
  // Pase lo que pase, borra la inscripción de prueba de María.
  } finally {
    sql(`delete from public.inscripciones where evento_id = '${CONCURSO}' and perfil_id = '${ID.maria}';`);
  }
});
