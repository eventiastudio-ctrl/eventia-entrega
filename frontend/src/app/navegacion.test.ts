import { describe, expect, it } from 'vitest';
import { RUTAS } from '../routes/rutas';
import { pestanaActiva, pestanas } from './navegacion';

// Atajo: devuelve solo los nombres de las pestañas que le tocan a cada tipo de persona.
const nombres = (r: { esAdmin: boolean; esMiembro: boolean }) => pestanas(r).map((p) => p.etiqueta);

describe('pestanas (D44)', () => {
  // Una persona sin ningún rol especial ve las 5 pestañas básicas.
  it('participante: las 5 del wireframe', () => {
    expect(nombres({ esAdmin: false, esMiembro: false })).toEqual(['Eventos', 'Inscrip.', 'Calendario', 'Gafete', 'Perfil']);
  });
  // Quien forma parte del equipo de un evento ve "Organizar" donde otros ven "Calendario".
  it('miembro de un evento: «Organizar» en lugar de «Calendario»', () => {
    expect(nombres({ esAdmin: false, esMiembro: true })).toEqual(['Eventos', 'Inscrip.', 'Organizar', 'Gafete', 'Perfil']);
  });
  // El administrador tiene una pestaña extra (Admin), justo antes de Perfil.
  it('administrador: agrega «Admin» antes de Perfil', () => {
    expect(nombres({ esAdmin: true, esMiembro: false })).toEqual([
      'Eventos', 'Inscrip.', 'Calendario', 'Gafete', 'Admin', 'Perfil',
    ]);
    // Si además es miembro de un evento, también ve "Organizar".
    expect(nombres({ esAdmin: true, esMiembro: true })).toContain('Organizar');
  });
  // Revisa que ninguna pestaña lleve a una dirección que no exista en la app.
  it('toda pestaña apunta a una ruta de RUTAS', () => {
    const rutas = new Set(RUTAS.map((r) => r.path));
    for (const p of pestanas({ esAdmin: true, esMiembro: true })) expect(rutas.has(p.a)).toBe(true);
  });
});

describe('pestanaActiva', () => {
  // Se usa el caso con todas las pestañas posibles para probar cada dirección.
  const todas = pestanas({ esAdmin: true, esMiembro: true });
  // Cada fila es: dirección en la que está la persona → pestaña que debe quedar marcada.
  // Las pantallas secundarias (solicitudes, notificaciones, constancias) cuelgan de Perfil.
  it.each([
    ['/', 'Eventos'],
    ['/eventos/abc', 'Eventos'],
    ['/mis-inscripciones', 'Inscrip.'],
    ['/organizar/123/inscritos', 'Organizar'],
    ['/admin/solicitudes/9', 'Admin'],
    ['/perfil', 'Perfil'],
    ['/mis-solicitudes', 'Perfil'],
    ['/solicitar-evento', 'Perfil'],
    ['/notificaciones', 'Perfil'],
    ['/constancias', 'Perfil'],
  ])('%s → %s', (ruta, esperada) => {
    expect(pestanaActiva(todas, ruta)?.etiqueta).toBe(esperada);
  });
  // Quien es miembro no tiene la pestaña "Calendario" (la reemplaza "Organizar"),
  // así que al abrir /calendario se resalta Perfil, donde está el enlace para llegar a él.
  it('/calendario sin la pestaña (miembro) → Perfil, donde está el enlace', () => {
    expect(pestanaActiva(todas, '/calendario')?.etiqueta).toBe('Perfil');
  });
});
