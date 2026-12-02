import { describe, expect, it } from 'vitest';
import { abreA, codigoValido, estadoVentana, filtrarPorEvento, ordenarParaAcceso, presentarResultado, vibracion } from './acceso';

const AHORA = Date.parse('2026-11-22T18:00:00Z'); // 12:00 en Mérida

describe('codigoValido (RN-41): el QR trae solo el código de 43 caracteres', () => {
  it('acepta base64url de 43 y quita espacios', () => {
    const c = 'A'.repeat(20) + '-_' + 'b'.repeat(21);
    expect(codigoValido(c)).toBe(c);
    expect(codigoValido(`  ${c}\n`)).toBe(c);
  });
  it('rechaza lo demás sin llamar al servidor', () => {
    expect(codigoValido('https://eventia.test/x')).toBeNull();
    expect(codigoValido('A'.repeat(42))).toBeNull();
    expect(codigoValido('A'.repeat(42) + '=')).toBeNull();
  });
});

describe('estadoVentana (RN-53): desde 2 h antes hasta el final', () => {
  const ev = (i: string, t: string, estado = 'publicado') => ({ estado, inicia_en: i, termina_en: t, es_agrupador: false });
  it('abierta, pronto o terminada', () => {
    expect(estadoVentana(ev('2026-11-22T19:30:00Z', '2026-11-22T21:00:00Z'), AHORA)).toBe('abierta');
    expect(estadoVentana(ev('2026-11-22T20:00:00Z', '2026-11-22T21:00:00Z'), AHORA)).toBe('abierta');
    expect(estadoVentana(ev('2026-11-22T20:01:00Z', '2026-11-22T21:00:00Z'), AHORA)).toBe('pronto');
    expect(estadoVentana(ev('2026-11-22T15:00:00Z', '2026-11-22T17:59:00Z'), AHORA)).toBe('terminada');
  });
  it('cerrado admite; borrador, cancelado y agrupador no', () => {
    expect(estadoVentana(ev('2026-11-22T17:00:00Z', '2026-11-22T19:00:00Z', 'cerrado'), AHORA)).toBe('abierta');
    expect(estadoVentana(ev('2026-11-22T17:00:00Z', '2026-11-22T19:00:00Z', 'borrador'), AHORA)).toBe('no-disponible');
    expect(estadoVentana(ev('2026-11-22T17:00:00Z', '2026-11-22T19:00:00Z', 'cancelado'), AHORA)).toBe('no-disponible');
    expect(
      estadoVentana({ ...ev('2026-11-22T17:00:00Z', '2026-11-22T19:00:00Z'), es_agrupador: true }, AHORA),
    ).toBe('no-disponible');
  });
});

describe('ordenarParaAcceso (P23): primero las abiertas, luego las próximas', () => {
  it('ordena y deja las terminadas al final', () => {
    const l = [
      { id: 't', estado: 'publicado', es_agrupador: false, inicia_en: '2026-11-22T14:00:00Z', termina_en: '2026-11-22T15:00:00Z' },
      { id: 'p', estado: 'publicado', es_agrupador: false, inicia_en: '2026-11-23T14:00:00Z', termina_en: '2026-11-23T15:00:00Z' },
      { id: 'a', estado: 'publicado', es_agrupador: false, inicia_en: '2026-11-22T17:00:00Z', termina_en: '2026-11-22T19:00:00Z' },
    ];
    expect(ordenarParaAcceso(l, AHORA).map((x) => x.id)).toEqual(['a', 'p', 't']);
  });
});

describe('presentarResultado (P25, RF10, RNF10, D55)', () => {
  it('OK verde, se cierra solo', () => {
    const r = presentarResultado({ resultado: 'OK', perfil_nombre: 'Ana R.' });
    expect(r).toMatchObject({ tono: 'exito', icono: '✓', titulo: 'Acceso registrado', persona: 'Ana R.', autoCierre: true });
  });
  it('excepcional registrada lo dice', () => {
    expect(presentarResultado({ resultado: 'OK', tipo_registro: 'excepcional' }).titulo).toBe('Entrada excepcional registrada');
  });
  it('YA_REGISTRADO gris con la hora del primero, se cierra solo', () => {
    const r = presentarResultado({ resultado: 'YA_REGISTRADO', registrado_en: '2026-11-22T16:32:00Z' });
    expect(r).toMatchObject({ tono: 'neutro', titulo: 'Ya registrado', autoCierre: true });
    expect(r.detalle).toBe('Entró a las 10:32.');
  });
  it('SIN_INSCRIPCION amarillo, espera el botón y ofrece excepcional solo si se puede', () => {
    expect(presentarResultado({ resultado: 'SIN_INSCRIPCION', puede_excepcional: true })).toMatchObject({
      tono: 'aviso',
      icono: '!',
      autoCierre: false,
      excepcional: true,
    });
    expect(presentarResultado({ resultado: 'SIN_INSCRIPCION', puede_excepcional: false }).excepcional).toBe(false);
  });
  it('el resto rojo con texto propio, espera el botón', () => {
    for (const [codigo, titulo] of [
      ['QR_INVALIDO', 'QR inválido'],
      ['CREDENCIAL_REVOCADA', 'Credencial revocada'],
      ['EVENTO_NO_ACTIVO', 'Fuera de horario'],
      ['SIN_CAPACIDAD', 'Sin capacidad'],
      ['NO_AUTORIZADO', 'Sin autorización'],
      ['DEMASIADOS_INTENTOS', 'Demasiados intentos'],
    ] as const) {
      expect(presentarResultado({ resultado: codigo })).toMatchObject({ tono: 'error', icono: '✕', titulo, autoCierre: false });
    }
  });
});

describe('presentarResultado sin conexión (06, D56)', () => {
  it('lo guardado en el dispositivo lo dice', () => {
    const r = presentarResultado({ resultado: 'OK', perfil_nombre: 'Ana' }, { local: true });
    expect(r).toMatchObject({ tono: 'exito', titulo: 'Acceso registrado', autoCierre: true });
    expect(r.detalle).toBe('Guardado sin conexión: se enviará al volver la señal.');
  });
  it('provisional: verde «sin verificar» y amarillo «no está en la precarga»', () => {
    expect(presentarResultado({ resultado: 'OK' }, { local: true, provisional: true }).titulo).toBe('Registrado sin verificar');
    const a = presentarResultado({ resultado: 'SIN_INSCRIPCION', puede_excepcional: true }, { local: true, provisional: true });
    expect(a).toMatchObject({ tono: 'aviso', titulo: 'No está en la precarga', excepcional: true });
  });
});

describe('vibracion (RNF10, D55): corta en verde, doble en rojo', () => {
  it('patrones', () => {
    expect(vibracion('exito')).toEqual([80]);
    expect(vibracion('error')).toEqual([80, 60, 80]);
    expect(vibracion('neutro')).toEqual([]);
  });
});

describe('estadoVentana con sesiones (D77)', () => {
  const ev = {
    estado: 'publicado',
    es_agrupador: false,
    inicia_en: '2026-11-20T15:00:00Z',
    termina_en: '2026-11-24T23:00:00Z',
    sesiones: [
      { inicia_en: '2026-11-20T15:00:00Z', termina_en: '2026-11-20T19:00:00Z' },
      { inicia_en: '2026-11-22T20:00:00Z', termina_en: '2026-11-22T23:00:00Z' },
    ],
  };
  it('abierta en su sesión, «pronto» entre sesiones aunque el evento siga, terminada después de la última', () => {
    expect(estadoVentana(ev, Date.parse('2026-11-22T21:00:00Z'))).toBe('abierta');
    expect(estadoVentana(ev, Date.parse('2026-11-21T10:00:00Z'))).toBe('pronto');
    expect(estadoVentana(ev, Date.parse('2026-11-23T10:00:00Z'))).toBe('terminada');
  });
  it('abreA da la siguiente apertura', () => {
    expect(abreA(ev, Date.parse('2026-11-21T10:00:00Z')).toISOString()).toBe('2026-11-22T18:00:00.000Z');
  });
  it('sin sesiones manda el rango del evento', () => {
    expect(estadoVentana({ ...ev, sesiones: [] }, Date.parse('2026-11-21T10:00:00Z'))).toBe('abierta');
  });
});

describe('autorregistro (RN-51a, D72)', () => {
  it('NO_AUTORIZADO con motivo AUTORREGISTRO dice que lo registra otra persona', () => {
    expect(presentarResultado({ resultado: 'NO_AUTORIZADO', motivo: 'AUTORREGISTRO' })).toMatchObject({
      tono: 'error',
      titulo: 'No puedes registrarte tú',
      autoCierre: false,
    });
  });
  it('NO_AUTORIZADO sin motivo conserva su texto', () => {
    expect(presentarResultado({ resultado: 'NO_AUTORIZADO' }).titulo).toBe('Sin autorización');
  });
});

describe('filtrarPorEvento (hallazgo 09): el acceso de un evento muestra solo lo suyo', () => {
  const u = [
    { id: 'a1', evento_padre_id: 'feria' },
    { id: 'a2', evento_padre_id: 'feria' },
    { id: 'solo', evento_padre_id: null },
    { id: 'b1', evento_padre_id: 'otra' },
  ];
  it('sin filtro devuelve todo', () => {
    expect(filtrarPorEvento(u, null)).toHaveLength(4);
  });
  it('por un raíz devuelve sus actividades', () => {
    expect(filtrarPorEvento(u, 'feria').map((x) => x.id)).toEqual(['a1', 'a2']);
  });
  it('por una actividad o un autónomo devuelve solo esa', () => {
    expect(filtrarPorEvento(u, 'solo').map((x) => x.id)).toEqual(['solo']);
    expect(filtrarPorEvento(u, 'a2').map((x) => x.id)).toEqual(['a2']);
  });
});
