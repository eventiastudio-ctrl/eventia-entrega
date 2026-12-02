import { describe, expect, it } from 'vitest';
import { describirNavegador, limpiarMensaje, normalizarRuta, Repetidos } from './registroErrores';

describe('normalizarRuta (sin datos personales, RNF21)', () => {
  it('reemplaza identificadores y códigos', () => {
    expect(normalizarRuta('/organizar/2b1f7c1e-0000-4000-a000-000000000001/reportes')).toBe('/organizar/:id/reportes');
    expect(normalizarRuta('/verificar/EVT-2026-ABCD23')).toBe('/verificar/:folio');
    expect(normalizarRuta('/unirse/APYSEMANA2')).toBe('/unirse/:codigo');
  });
  it('quita la consulta y el ancla, y recorta', () => {
    expect(normalizarRuta('/eventos?q=ana&tipo=taller#x')).toBe('/eventos');
    expect(normalizarRuta('/' + 'a'.repeat(300))).toHaveLength(200);
  });
});

describe('limpiarMensaje', () => {
  it('quita correos, teléfonos, identificadores y tokens', () => {
    expect(
      limpiarMensaje(
        'Falló para ana.lopez@uady.mx tel 9991234567 en 2b1f7c1e-0000-4000-a000-000000000001 con eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxIn0.abc',
      ),
    ).toBe('Falló para [correo] tel [número] en :id con [token]');
  });
  it('vacío o enorme', () => {
    expect(limpiarMensaje('   ')).toBe('Error sin mensaje');
    expect(limpiarMensaje('x'.repeat(2000))).toHaveLength(1000);
  });
});

describe('describirNavegador', () => {
  it('nombre y versión mayor', () => {
    expect(describirNavegador('Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36')).toBe('Chrome 140');
    expect(describirNavegador('Mozilla/5.0 (Windows NT 10.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36 Edg/140.0.1')).toBe('Edge 140');
    expect(describirNavegador('Mozilla/5.0 (X11; Linux x86_64; rv:140.0) Gecko/20100101 Firefox/140.0')).toBe('Firefox 140');
    expect(describirNavegador('Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1')).toBe('Safari 18 (móvil)');
    expect(describirNavegador('algo raro')).toBe('Otro');
  });
});

describe('Repetidos', () => {
  it('deja pasar el mismo error una vez por minuto', () => {
    const r = new Repetidos(60_000);
    expect(r.nuevo('a', 0)).toBe(true);
    expect(r.nuevo('a', 30_000)).toBe(false);
    expect(r.nuevo('b', 30_000)).toBe(true);
    expect(r.nuevo('a', 61_000)).toBe(true);
  });
});
