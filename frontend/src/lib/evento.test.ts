import { describe, expect, it } from 'vitest';
import { accionesEstado, aEntradaLocal, deEntradaLocal, estaSuspendido, validarEvento, type FormularioEvento } from './evento';

describe('fecha y hora de Mérida en <input type="datetime-local">', () => {
  it('ISO (UTC) → valor local de Mérida', () => expect(aEntradaLocal('2026-12-10T16:00:00Z')).toBe('2026-12-10T10:00'));
  it('valor local de Mérida → ISO con −06:00', () => expect(deEntradaLocal('2026-12-10T10:00')).toBe('2026-12-10T16:00:00.000Z'));
  it('ida y vuelta', () => expect(deEntradaLocal(aEntradaLocal('2027-01-31T23:30:00Z'))).toBe('2027-01-31T23:30:00.000Z'));
  it('vacío o mal formado → null', () => {
    expect(deEntradaLocal('')).toBeNull();
    expect(deEntradaLocal('mañana')).toBeNull();
  });
});

const base: FormularioEvento = {
  nombre: ' Taller ',
  tipo: 'taller',
  descripcion: '',
  lugar: ' Aula 3 ',
  inicio: '2026-12-10T10:00',
  termino: '2026-12-10T12:00',
  aforo: '',
  requiereInscripcion: true,
  esAgrupador: false,
};

describe('validarEvento (P15, P16; RN-03, RN-07, RN-17)', () => {
  it('arma los datos para la tabla', () => {
    expect(validarEvento(base)).toEqual({
      errores: {},
      datos: {
        nombre: 'Taller',
        tipo: 'taller',
        descripcion: '',
        lugar: 'Aula 3',
        inicia_en: '2026-12-10T16:00:00.000Z',
        termina_en: '2026-12-10T18:00:00.000Z',
        aforo_maximo: null,
        requiere_inscripcion: true,
        es_agrupador: false,
      },
    });
  });
  it('lugar vacío se guarda nulo (se exige al publicar, RN-18)', () =>
    expect(validarEvento({ ...base, lugar: '  ' }).datos?.lugar).toBeNull());
  it('exige nombre, tipo y fechas; término después del inicio (RN-03)', () => {
    const r = validarEvento({ ...base, nombre: '', tipo: '', inicio: '', termino: '' });
    expect(Object.keys(r.errores).sort()).toEqual(['inicio', 'nombre', 'termino', 'tipo']);
    expect(validarEvento({ ...base, termino: '2026-12-10T10:00' }).errores.termino).toMatch(/después/);
  });
  it('aforo vacío o entero mayor que 0 (RN-03)', () => {
    expect(validarEvento({ ...base, aforo: '0' }).errores.aforo).toBeDefined();
    expect(validarEvento({ ...base, aforo: '2.5' }).errores.aforo).toBeDefined();
    expect(validarEvento({ ...base, aforo: '40' }).datos?.aforo_maximo).toBe(40);
  });
  const padre = { inicia_en: '2026-12-09T15:00:00Z', termina_en: '2026-12-12T00:00:00Z', aforo_maximo: 30 };
  it('actividad dentro de las fechas del padre (RN-07)', () => {
    expect(validarEvento(base, padre).errores).toEqual({});
    expect(validarEvento({ ...base, termino: '2026-12-12T10:00' }, padre).errores.termino).toMatch(/dentro/);
  });
  it('compara instantes aunque la BD use otro formato (+00:00)', () => {
    const p2 = { inicia_en: '2026-12-10T16:00:00+00:00', termina_en: '2026-12-10T18:00:00+00:00', aforo_maximo: null };
    expect(validarEvento(base, p2).errores).toEqual({});
  });
  it('actividad con aforo ≤ el del padre (RN-17)', () =>
    expect(validarEvento({ ...base, aforo: '31' }, padre).errores.aforo).toMatch(/30/));
  it('una actividad nunca es agrupador (RN-01)', () =>
    expect(validarEvento({ ...base, esAgrupador: true }, padre).datos).not.toHaveProperty('es_agrupador'));
});

describe('accionesEstado (RN-04, RN-06, RN-16)', () => {
  const destinos = (...a: Parameters<typeof accionesEstado>) => accionesEstado(...a).map((x) => x.destino);
  it('borrador: publicar o cancelar', () => expect(destinos('borrador', {})).toEqual(['publicado', 'cancelado']));
  it('publicado: cerrar, volver a borrador, cancelar', () =>
    expect(destinos('publicado', {})).toEqual(['cerrado', 'borrador', 'cancelado']));
  it('cerrado sin terminar: reabrir o cancelar; terminado: solo cancelar (RN-16)', () => {
    expect(destinos('cerrado', { terminado: false })).toEqual(['publicado', 'cancelado']);
    expect(destinos('cerrado', { terminado: true })).toEqual(['cancelado']);
  });
  it('actividad con padre sin publicar: no se publica ni reabre (RN-06)', () => {
    expect(destinos('borrador', { padreEstado: 'borrador' })).toEqual(['cancelado']);
    expect(destinos('cerrado', { padreEstado: 'cerrado', terminado: false })).toEqual(['cancelado']);
  });
  it('cancelado: nada (final)', () => expect(destinos('cancelado', {})).toEqual([]));
  it('cancelar siempre pide confirmación', () =>
    expect(accionesEstado('publicado', {}).find((a) => a.destino === 'cancelado')).toMatchObject({ confirmar: true, peligro: true }));
});

describe('estaSuspendido (RN-93, D40: se hereda del raíz y de la organización)', () => {
  const t = '2026-11-20T00:00:00Z';
  it('activo', () => expect(estaSuspendido({ suspendido_en: null, organizacion: { suspendido_en: null } })).toBe(false));
  it('el propio evento', () => expect(estaSuspendido({ suspendido_en: t, organizacion: { suspendido_en: null } })).toBe(true));
  it('su organización', () => expect(estaSuspendido({ suspendido_en: null, organizacion: { suspendido_en: t } })).toBe(true));
  it('su evento padre', () =>
    expect(estaSuspendido({ suspendido_en: null, organizacion: null, padre: { suspendido_en: t } })).toBe(true));
});
