import { describe, expect, it } from 'vitest';
import { origenVolver } from './volver';

const CATALOGO = { a: '/', etiqueta: 'Volver al catálogo' };

describe('origenVolver (navegación de regreso, informe 2026-11-28 §04)', () => {
  it('desde Perfil regresa a Perfil', () => {
    expect(origenVolver({ desde: '/perfil' }, CATALOGO)).toEqual({ a: '/perfil', etiqueta: 'Mi perfil' });
  });

  it('desde el registro regresa al registro', () => {
    expect(origenVolver({ desde: '/registro' }, CATALOGO)).toEqual({ a: '/registro', etiqueta: 'Volver al registro' });
  });

  it('sin origen (enlace directo o recarga) usa el destino por omisión', () => {
    expect(origenVolver(null, CATALOGO)).toBe(CATALOGO);
    expect(origenVolver(undefined, CATALOGO)).toBe(CATALOGO);
    expect(origenVolver({}, CATALOGO)).toBe(CATALOGO);
  });

  it('un origen desconocido o externo no se respeta', () => {
    expect(origenVolver({ desde: 'https://malo.example' }, CATALOGO)).toBe(CATALOGO);
    expect(origenVolver({ desde: '/admin/usuarios' }, CATALOGO)).toBe(CATALOGO);
    expect(origenVolver('/perfil', CATALOGO)).toBe(CATALOGO);
  });
});
