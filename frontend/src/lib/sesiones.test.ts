import { describe, expect, it } from 'vitest';
import {
  agenda,
  cuandoSesiones,
  diasSesiones,
  horarioComun,
  horasEfectivas,
  instanteMerida,
  partesMerida,
  proximaApertura,
  sesionDe,
  sesionesCadaDia,
  textoSesion,
  validarSesiones,
  ventanaPorSesiones,
} from './sesiones';

// 10, 11 y 12 de enero de 2027 (Mérida = UTC−6): 15:00–18:00, 09:00–13:00 y 14:00–18:00.
const s1 = { id: 'a', inicia_en: '2027-01-10T21:00:00Z', termina_en: '2027-01-11T00:00:00Z' };
const s2 = { id: 'b', inicia_en: '2027-01-11T15:00:00Z', termina_en: '2027-01-11T19:00:00Z' };
const s3 = { id: 'c', inicia_en: '2027-01-12T20:00:00Z', termina_en: '2027-01-13T00:00:00Z' };
const todas = [s3, s1, s2];
const t = (iso: string) => Date.parse(iso);

describe('sesionDe (RN-53 por sesión)', () => {
  it('dentro de la sesión, o desde 2 h antes', () => {
    expect(sesionDe(todas, t('2027-01-11T16:00:00Z'))?.id).toBe('b');
    expect(sesionDe(todas, t('2027-01-11T13:00:00Z'))?.id).toBe('b'); // 2 h antes de las 15:00Z
  });
  it('entre sesiones no hay ninguna', () => {
    expect(sesionDe(todas, t('2027-01-11T05:00:00Z'))).toBeNull();
    expect(sesionDe(todas, t('2027-01-13T10:00:00Z'))).toBeNull();
  });
  it('si se encadenan, gana la que ya empezó', () => {
    const a = { inicia_en: '2027-01-10T15:00:00Z', termina_en: '2027-01-10T17:00:00Z' };
    const b = { inicia_en: '2027-01-10T17:30:00Z', termina_en: '2027-01-10T19:00:00Z' };
    expect(sesionDe([a, b], t('2027-01-10T16:00:00Z'))).toBe(a);
    expect(sesionDe([a, b], t('2027-01-10T17:35:00Z'))).toBe(b);
  });
});

describe('ventanaPorSesiones', () => {
  it('sin sesiones devuelve null: manda el rango del evento', () => {
    expect(ventanaPorSesiones([], t('2027-01-11T16:00:00Z'))).toBeNull();
    expect(ventanaPorSesiones(undefined)).toBeNull();
  });
  it('abierta, pronto (entre sesiones) o terminada', () => {
    expect(ventanaPorSesiones(todas, t('2027-01-11T16:00:00Z'))).toBe('abierta');
    expect(ventanaPorSesiones(todas, t('2027-01-11T05:00:00Z'))).toBe('pronto');
    expect(ventanaPorSesiones(todas, t('2027-01-13T10:00:00Z'))).toBe('terminada');
  });
  it('proximaApertura: 2 h antes de la siguiente sesión', () => {
    expect(proximaApertura(todas, t('2027-01-11T05:00:00Z'))?.toISOString()).toBe('2027-01-11T13:00:00.000Z');
    expect(proximaApertura(todas, t('2027-01-13T10:00:00Z'))).toBeNull();
  });
});

describe('horas y agenda', () => {
  it('horasEfectivas: 3 + 4 + 4 = 11 h, que el intervalo general no dice', () => {
    expect(horasEfectivas(todas)).toBe(11);
  });
  it('textoSesion y agenda, en hora de Mérida y en orden', () => {
    expect(textoSesion(s2)).toMatch(/11 de ene · 09:00–13:00/);
    expect(agenda(todas).map((x) => x.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('validarSesiones (RN-112)', () => {
  const evento = { inicia_en: '2027-01-10T15:00:00Z', termina_en: '2027-01-13T00:00:00Z' };
  it('acepta las tres sesiones', () => expect(validarSesiones(todas, evento)).toBeNull());
  it('fin antes del inicio', () =>
    expect(validarSesiones([{ inicia_en: s2.termina_en, termina_en: s2.inicia_en }], evento)).toBe('fin-antes-inicio'));
  it('fuera del rango del evento', () =>
    expect(validarSesiones([{ inicia_en: '2027-01-14T15:00:00Z', termina_en: '2027-01-14T17:00:00Z' }], evento)).toBe('fuera-de-rango'));
  it('traslape', () =>
    expect(validarSesiones([s2, { inicia_en: '2027-01-11T18:00:00Z', termina_en: '2027-01-11T20:00:00Z' }], evento)).toBe('traslape'));
  it('fecha vacía y demasiadas', () => {
    expect(validarSesiones([{ inicia_en: '', termina_en: '' }], evento)).toBe('vacia-fecha');
    expect(validarSesiones(Array.from({ length: 32 }, () => s2), evento)).toBe('demasiadas');
  });
});

describe('hora de Mérida', () => {
  it('instanteMerida y partesMerida son inversas', () => {
    const iso = instanteMerida('2027-01-11', '09:00');
    expect(iso).toBe('2027-01-11T15:00:00.000Z');
    expect(partesMerida(iso)).toEqual({ dia: '2027-01-11', hora: '09:00' });
  });
  it('sesionesCadaDia: una por día del rango, con las mismas horas', () => {
    const ev = { inicia_en: '2027-01-10T15:00:00Z', termina_en: '2027-01-12T23:00:00Z' };
    const l = sesionesCadaDia(ev, '09:00', '13:00');
    expect(l).toHaveLength(3);
    expect(l[0]).toEqual({ inicia_en: '2027-01-10T15:00:00.000Z', termina_en: '2027-01-10T19:00:00.000Z' });
    expect(l[2]?.inicia_en).toBe('2027-01-12T15:00:00.000Z');
  });
});

describe('diasSesiones (Mérida): rango o días separados', () => {
  const dia = (d: string, h = '16:00') => ({ inicia_en: `${d}T${h}:00Z`, termina_en: `${d}T${String(Number(h.slice(0, 2)) + 2).padStart(2, '0')}:00Z` });
  it('sin sesiones: cadena vacía', () => expect(diasSesiones([])).toBe(''));
  it('un día', () => expect(diasSesiones([dia('2026-12-10')])).toBe('10 dic 2026'));
  it('días seguidos: «Del … al …»', () =>
    expect(diasSesiones([dia('2026-12-10'), dia('2026-12-11'), dia('2026-12-12')])).toBe('Del 10 al 12 dic 2026'));
  it('días seguidos entre meses', () =>
    expect(diasSesiones([dia('2026-11-30'), dia('2026-12-01')])).toBe('Del 30 nov al 1 dic 2026'));
  it('días separados: lista con «y»', () =>
    expect(diasSesiones([dia('2026-12-10'), dia('2026-12-12'), dia('2026-12-15')])).toBe('10, 12 y 15 dic 2026'));
  it('dos días separados', () => expect(diasSesiones([dia('2026-12-10'), dia('2026-12-14')])).toBe('10 y 14 dic 2026'));
  it('mezcla: tramo seguido y día suelto', () =>
    expect(diasSesiones([dia('2026-12-10'), dia('2026-12-11'), dia('2026-12-15')])).toBe('Del 10 al 11 dic y 15 dic 2026'));
  it('varias sesiones el mismo día cuentan un día; ordena', () =>
    expect(diasSesiones([dia('2026-12-12'), dia('2026-12-10'), dia('2026-12-10', '20:00')])).toBe('10 y 12 dic 2026'));
  it('usa el día de Mérida, no el de UTC', () => expect(diasSesiones([{ inicia_en: '2026-12-11T03:00:00Z', termina_en: '2026-12-11T05:00:00Z' }])).toBe('10 dic 2026'));
});

describe('cuandoSesiones y horarioComun', () => {
  const ses = (d: string, i: string, f: string) => ({ inicia_en: `${d}T${i}:00Z`, termina_en: `${d}T${f}:00Z` });
  it('mismo horario: lo agrega a los días', () =>
    expect(cuandoSesiones([ses('2026-12-10', '16:00', '19:00'), ses('2026-12-11', '16:00', '19:00')])).toBe('Del 10 al 11 dic 2026, 10:00–13:00'));
  it('horarios distintos: solo los días', () =>
    expect(cuandoSesiones([ses('2026-12-10', '16:00', '19:00'), ses('2026-12-12', '15:00', '19:00')])).toBe('10 y 12 dic 2026'));
  it('sin sesiones: null', () => expect(horarioComun([])).toBeNull());
});
