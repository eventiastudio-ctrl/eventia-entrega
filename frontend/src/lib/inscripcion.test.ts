import { describe, expect, it } from 'vitest';
import {
  accionInscripcion,
  agruparPorDia,
  buscarInscritos,
  cuposLibres,
  diasDeVista,
  estadoMiInscripcion,
  puedeCancelar,
  traslapeCon,
} from './inscripcion';

const AHORA = Date.parse('2026-11-22T18:00:00Z'); // domingo 12:00 en Mérida

describe('cuposLibres (RN-32, RN-33)', () => {
  it('aforo − inscritos, nunca negativo; sin aforo = null', () => {
    expect(cuposLibres(40, 28)).toBe(12);
    expect(cuposLibres(1, 3)).toBe(0);
    expect(cuposLibres(null, 5)).toBeNull();
  });
});

describe('accionInscripcion (P6/P7: qué ofrece el bloque de inscripción)', () => {
  const act = {
    estado: 'publicado',
    es_agrupador: false,
    requiere_inscripcion: true,
    inicia_en: '2026-11-25T16:00:00Z',
    termina_en: '2026-11-25T18:00:00Z',
    aforo_maximo: 10,
    inscritos: 3,
  };
  const base = { sesion: true, miEstado: null, padre: null };

  it('sin sesión pide iniciarla', () => {
    expect(accionInscripcion(act, { ...base, sesion: false }, AHORA)).toBe('iniciar-sesion');
  });
  it('con cupo, inscribirme; inscrito antes de empezar, cancelar', () => {
    expect(accionInscripcion(act, base, AHORA)).toBe('inscribirme');
    expect(accionInscripcion(act, { ...base, miEstado: 'confirmada' }, AHORA)).toBe('cancelar');
    expect(accionInscripcion(act, { ...base, miEstado: 'cancelada' }, AHORA)).toBe('inscribirme');
  });
  it('inscrito y ya empezó: solo informa (D54)', () => {
    const empezada = { ...act, inicia_en: '2026-11-22T17:00:00Z' };
    expect(accionInscripcion(empezada, { ...base, miEstado: 'confirmada' }, AHORA)).toBe('inscrito');
    expect(accionInscripcion(empezada, base, AHORA)).toBe('en-curso'); // D75: ya no se inscribe
  });
  it('sin cupo en la actividad o en el evento general', () => {
    expect(accionInscripcion({ ...act, inscritos: 10 }, base, AHORA)).toBe('sin-cupo');
    expect(
      accionInscripcion(act, { ...base, padre: { aforo_maximo: 2, inscritos: 2, yoCuento: false } }, AHORA),
    ).toBe('evento-lleno');
    expect(accionInscripcion(act, { ...base, padre: { aforo_maximo: 2, inscritos: 2, yoCuento: true } }, AHORA)).toBe(
      'inscribirme',
    );
  });
  it('con el evento general con cupo, inscribirme', () => {
    expect(
      accionInscripcion(act, { ...base, padre: { aforo_maximo: 5, inscritos: 2, yoCuento: false } }, AHORA),
    ).toBe('inscribirme');
    expect(accionInscripcion(act, { ...base, padre: { aforo_maximo: null, inscritos: 9, yoCuento: false } }, AHORA)).toBe(
      'inscribirme',
    );
  });
  it('cerrada, terminada, agrupador o entrada libre (RN-31)', () => {
    expect(accionInscripcion({ ...act, estado: 'cerrado' }, base, AHORA)).toBe('cerrada');
    expect(accionInscripcion({ ...act, termina_en: '2026-11-22T17:00:00Z' }, base, AHORA)).toBe('cerrada');
    expect(accionInscripcion({ ...act, es_agrupador: true }, base, AHORA)).toBe('ninguna');
    expect(accionInscripcion({ ...act, requiere_inscripcion: false }, base, AHORA)).toBe('libre');
  });
});

describe('traslapeCon (D53)', () => {
  const mias = [
    { evento_id: 'a', nombre: 'A', inicia_en: '2026-11-25T16:00:00Z', termina_en: '2026-11-25T18:00:00Z', estado: 'confirmada', evento_estado: 'publicado' },
    { evento_id: 'x', nombre: 'X', inicia_en: '2026-11-26T16:00:00Z', termina_en: '2026-11-26T18:00:00Z', estado: 'confirmada', evento_estado: 'cancelado' },
    { evento_id: 'c', nombre: 'C', inicia_en: '2026-11-27T16:00:00Z', termina_en: '2026-11-27T18:00:00Z', estado: 'cancelada', evento_estado: 'publicado' },
  ];
  const en = (i: string, t: string) => ({ id: 'n', inicia_en: i, termina_en: t });

  it('devuelve la inscripción que choca', () => {
    expect(traslapeCon(en('2026-11-25T17:00:00Z', '2026-11-25T19:00:00Z'), mias)?.nombre).toBe('A');
  });
  it('tocarse en el borde no es traslape', () => {
    expect(traslapeCon(en('2026-11-25T18:00:00Z', '2026-11-25T19:00:00Z'), mias)).toBeNull();
  });
  it('no cuentan las canceladas ni los eventos cancelados, ni la misma actividad', () => {
    expect(traslapeCon(en('2026-11-26T16:30:00Z', '2026-11-26T17:00:00Z'), mias)).toBeNull();
    expect(traslapeCon(en('2026-11-27T16:30:00Z', '2026-11-27T17:00:00Z'), mias)).toBeNull();
    expect(traslapeCon({ ...en('2026-11-25T16:00:00Z', '2026-11-25T18:00:00Z'), id: 'a' }, mias)).toBeNull();
  });
});

describe('estadoMiInscripcion y puedeCancelar (P8; RN-36, D54)', () => {
  const futura = { estado: 'publicado', inicia_en: '2026-11-25T16:00:00Z', termina_en: '2026-11-25T18:00:00Z' };
  it('etiquetas', () => {
    expect(estadoMiInscripcion('confirmada', futura, AHORA)).toBe('confirmada');
    expect(estadoMiInscripcion('cancelada', futura, AHORA)).toBe('cancelada');
    expect(estadoMiInscripcion('confirmada', { ...futura, estado: 'cancelado' }, AHORA)).toBe('evento-cancelado');
    expect(estadoMiInscripcion('confirmada', { ...futura, termina_en: '2026-11-22T17:00:00Z' }, AHORA)).toBe('finalizada');
  });
  it('solo confirmada, evento no cancelado y antes de empezar', () => {
    expect(puedeCancelar('confirmada', futura, AHORA)).toBe(true);
    expect(puedeCancelar('cancelada', futura, AHORA)).toBe(false);
    expect(puedeCancelar('confirmada', { ...futura, estado: 'cancelado' }, AHORA)).toBe(false);
    expect(puedeCancelar('confirmada', { ...futura, inicia_en: '2026-11-22T17:59:00Z' }, AHORA)).toBe(false);
  });
});

describe('calendario (P9): días en Mérida', () => {
  it('agrupa por día de Mérida, no de UTC, y ordena por hora', () => {
    const g = agruparPorDia([
      { id: '2', inicia_en: '2026-11-26T03:00:00Z' }, // 25 nov 21:00 en Mérida
      { id: '1', inicia_en: '2026-11-25T15:00:00Z' },
      { id: '3', inicia_en: '2026-11-26T15:00:00Z' },
    ]);
    expect([...g.keys()]).toEqual(['2026-11-25', '2026-11-26']);
    expect(g.get('2026-11-25')!.map((x) => x.id)).toEqual(['1', '2']);
  });
  it('la semana va de lunes a domingo; el día es uno solo', () => {
    expect(diasDeVista('semana', '2026-11-22')).toEqual([
      '2026-11-16', '2026-11-17', '2026-11-18', '2026-11-19', '2026-11-20', '2026-11-21', '2026-11-22',
    ]);
    expect(diasDeVista('semana', '2026-11-23')[0]).toBe('2026-11-23');
    expect(diasDeVista('dia', '2026-11-23')).toEqual(['2026-11-23']);
  });
});

describe('buscarInscritos (P18): nombre o correo, sin acentos', () => {
  const lista = [
    { nombre: 'María Fernanda López', correo: 'maria@eventia.test' },
    { nombre: 'Diego Estudiante', correo: 'diego@eventia.test' },
  ];
  it('filtra', () => {
    expect(buscarInscritos(lista, 'lopez')).toHaveLength(1);
    expect(buscarInscritos(lista, 'DIEGO@')).toHaveLength(1);
    expect(buscarInscritos(lista, '  ')).toHaveLength(2);
  });
});
