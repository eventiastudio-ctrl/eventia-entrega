import { describe, expect, it } from 'vitest';
import { RUTAS } from '../routes/rutas';
import { pestanaActiva, pestanas } from './navegacion';

const nombres = (r: { esAdmin: boolean; esMiembro: boolean }) => pestanas(r).map((p) => p.etiqueta);

describe('pestanas (D44)', () => {
  it('participante: las 5 del wireframe', () => {
    expect(nombres({ esAdmin: false, esMiembro: false })).toEqual(['Eventos', 'Inscrip.', 'Calendario', 'Gafete', 'Perfil']);
  });
  it('miembro de un evento: «Organizar» en lugar de «Calendario»', () => {
    expect(nombres({ esAdmin: false, esMiembro: true })).toEqual(['Eventos', 'Inscrip.', 'Organizar', 'Gafete', 'Perfil']);
  });
  it('administrador: agrega «Admin» antes de Perfil', () => {
    expect(nombres({ esAdmin: true, esMiembro: false })).toEqual([
      'Eventos', 'Inscrip.', 'Calendario', 'Gafete', 'Admin', 'Perfil',
    ]);
    expect(nombres({ esAdmin: true, esMiembro: true })).toContain('Organizar');
  });
  it('toda pestaña apunta a una ruta de RUTAS', () => {
    const rutas = new Set(RUTAS.map((r) => r.path));
    for (const p of pestanas({ esAdmin: true, esMiembro: true })) expect(rutas.has(p.a)).toBe(true);
  });
});

describe('pestanaActiva', () => {
  const todas = pestanas({ esAdmin: true, esMiembro: true });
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
  it('/calendario sin la pestaña (miembro) → Perfil, donde está el enlace', () => {
    expect(pestanaActiva(todas, '/calendario')?.etiqueta).toBe('Perfil');
  });
});
