import { describe, expect, it } from 'vitest';
import { codigoDeFuncion, estadoEmision, lotes, textoErrorPdf, nombreArchivo, normalizarFolio, resumirDestinatarios, textoAsistencia, unirResultados } from './constancias';

const AHORA = new Date('2026-11-23T18:00:00Z');

describe('estadoEmision (RN-62a, D62)', () => {
  it('terminado o cerrado → se puede', () => {
    expect(estadoEmision({ estado: 'publicado', termina_en: '2026-11-22T00:00:00Z' }, AHORA)).toBe('disponible');
    expect(estadoEmision({ estado: 'cerrado', termina_en: '2026-12-22T00:00:00Z' }, AHORA)).toBe('disponible');
  });
  it('publicado sin terminar o borrador → aún no', () => {
    expect(estadoEmision({ estado: 'publicado', termina_en: '2026-11-24T00:00:00Z' }, AHORA)).toBe('no_terminado');
    expect(estadoEmision({ estado: 'borrador', termina_en: '2026-11-01T00:00:00Z' }, AHORA)).toBe('no_terminado');
  });
  it('cancelado → nunca', () => {
    expect(estadoEmision({ estado: 'cancelado', termina_en: '2026-11-01T00:00:00Z' }, AHORA)).toBe('cancelado');
  });
});

describe('normalizarFolio (RN-65)', () => {
  it('quita espacios y pasa a mayúsculas', () => {
    expect(normalizarFolio(' evt-2026-ab cd2f ')).toBe('EVT-2026-ABCD2F');
  });
});

describe('lotes', () => {
  it('parte en grupos del tamaño pedido', () => {
    expect(lotes([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
    expect(lotes([], 3)).toEqual([]);
  });
});

describe('resumen de destinatarios (P20)', () => {
  const d = (elegible: boolean, folio: string | null, archivo_listo = false) => ({ elegible, folio, archivo_listo });
  it('cuenta pendientes de emitir, emitidas, PDF pendientes y no elegibles', () => {
    expect(resumirDestinatarios([d(true, null), d(true, 'F1', true), d(true, 'F2'), d(false, null)])).toEqual({
      porEmitir: 1,
      emitidas: 2,
      pdfPendientes: 1,
      noElegibles: 1,
    });
  });

  it('textoAsistencia según el tipo de evento', () => {
    expect(textoAsistencia({ asistidas: 4, base: 5 }, true, 'participante')).toBe('Asistió a 4 de 5 (80 %)');
    expect(textoAsistencia({ asistidas: 0, base: 0 }, true, 'participante')).toBe('Sin actividades registradas');
    expect(textoAsistencia({ asistidas: 1, base: 1 }, false, 'participante')).toBe('Asistió');
    expect(textoAsistencia({ asistidas: 0, base: 1 }, false, 'participante')).toBe('No asistió');
    expect(textoAsistencia({ asistidas: 0, base: 0 }, false, 'responsable')).toBe('Responsable de actividad');
  });
});

describe('unirResultados', () => {
  it('acumula generadas y fallidas de varios lotes', () => {
    expect(
      unirResultados([
        { generadas: ['A'], fallidas: [] },
        { generadas: ['B'], fallidas: [{ folio: 'C', error: 'ERROR_PDF' }] },
      ]),
    ).toEqual({ generadas: ['A', 'B'], fallidas: [{ folio: 'C', error: 'ERROR_PDF' }] });
  });
});

describe('nombreArchivo', () => {
  it('sin acentos ni signos', () => {
    expect(nombreArchivo('gafete', 'Semana Cultural «Mérida» 2026')).toBe('gafete-semana-cultural-merida-2026.pdf');
    expect(nombreArchivo('constancia', '')).toBe('constancia.pdf');
  });
});

describe('codigoDeFuncion · por qué falló la Edge Function', () => {
  const respuesta = (estado: number, cuerpo: unknown) =>
    new Response(typeof cuerpo === 'string' ? cuerpo : JSON.stringify(cuerpo), { status: estado });

  it('usa el código que devuelve la función', async () => {
    expect(await codigoDeFuncion({ context: respuesta(403, { error: 'SIN_PERMISO' }) })).toBe('SIN_PERMISO');
  });
  it('401 del gateway (sin campo error) → SESION_RECHAZADA, no «sin conexión»', async () => {
    expect(await codigoDeFuncion({ context: respuesta(401, { msg: 'Invalid JWT' }) })).toBe('SESION_RECHAZADA');
  });
  it('404 → la función no está desplegada', async () => {
    expect(await codigoDeFuncion({ context: respuesta(404, { message: 'Requested function was not found' }) })).toBe(
      'FUNCION_NO_DESPLEGADA',
    );
  });
  it('otro estado sin código → HTTP_<estado>', async () => {
    expect(await codigoDeFuncion({ context: respuesta(546, 'WORKER_LIMIT') })).toBe('HTTP_546');
  });
  it('sin respuesta (red caída) → SIN_CONEXION', async () => {
    expect(await codigoDeFuncion(new Error('Failed to fetch'))).toBe('SIN_CONEXION');
  });
});

describe('textoErrorPdf', () => {
  it('traduce los códigos conocidos y nunca queda vacío', () => {
    expect(textoErrorPdf('FUNCION_NO_DESPLEGADA')).toMatch(/desplegad/i);
    expect(textoErrorPdf('SESION_RECHAZADA')).toMatch(/sesión/i);
    expect(textoErrorPdf('CODIGO_RARO')).toContain('CODIGO_RARO');
  });
});
