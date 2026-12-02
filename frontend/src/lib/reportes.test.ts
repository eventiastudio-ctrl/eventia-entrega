import { describe, expect, it } from 'vitest';
import {
  csvDetalle,
  csvReporte,
  nombreArchivoDetalle,
  nombreArchivoReporte,
  textoPorcentaje,
  tipoDeFila,
  totalesReporte,
  type FilaDetalle,
  type FilaReporte,
} from './reportes';

const fila = (x: Partial<FilaReporte>): FilaReporte => ({
  evento_id: 'a',
  nombre: 'Taller',
  inicia_en: '2026-11-20T16:00:00Z',
  termina_en: '2026-11-20T18:00:00Z',
  estado: 'publicado',
  requiere_inscripcion: true,
  inscritos: 0,
  asistentes: 0,
  normales: 0,
  manuales: 0,
  excepcionales: 0,
  asistentes_inscritos: 0,
  porcentaje: null,
  sesiones: 0,
  ...x,
});

describe('totalesReporte (RN-81)', () => {
  it('suma las filas y calcula el porcentaje sobre el total, no promediando', () => {
    const t = totalesReporte([
      fila({ inscritos: 3, asistentes: 2, normales: 1, manuales: 1, excepcionales: 1, asistentes_inscritos: 2, porcentaje: 66.7 }),
      fila({ inscritos: 1, asistentes: 1, normales: 1, asistentes_inscritos: 1, porcentaje: 100 }),
    ]);
    expect(t).toEqual({ inscritos: 4, asistentes: 3, normales: 2, manuales: 1, excepcionales: 1, asistentes_inscritos: 3, porcentaje: 75 });
  });
  it('las excepcionales no entran al porcentaje', () => {
    expect(totalesReporte([fila({ inscritos: 2, excepcionales: 5, asistentes_inscritos: 1 })]).porcentaje).toBe(50);
  });
  it('sin inscritos no hay porcentaje', () => {
    expect(totalesReporte([fila({ asistentes: 4, normales: 4 })]).porcentaje).toBeNull();
    expect(totalesReporte([]).porcentaje).toBeNull();
  });
  it('redondea a un decimal', () => {
    expect(totalesReporte([fila({ inscritos: 3, asistentes_inscritos: 1 })]).porcentaje).toBe(33.3);
  });
});

describe('textoPorcentaje', () => {
  it('con un decimal solo si hace falta', () => {
    expect(textoPorcentaje(66.7)).toBe('66.7 %');
    expect(textoPorcentaje(50)).toBe('50 %');
    expect(textoPorcentaje(null)).toBe('—');
  });
});

describe('csvReporte (RN-82)', () => {
  const csv = csvReporte([
    fila({ nombre: 'Taller "React"', inscritos: 3, asistentes: 2, normales: 1, manuales: 1, excepcionales: 1, asistentes_inscritos: 2, porcentaje: 66.7 }),
    fila({ nombre: '=HYPERLINK("x")', requiere_inscripcion: false, asistentes: 4, normales: 4 }),
  ]);
  const lineas = csv.replace(/^\uFEFF/, '').split('\r\n');

  it('empieza con BOM para que Excel lea los acentos', () => {
    expect(csv.startsWith('\uFEFF')).toBe(true);
  });
  it('encabezado, una línea por actividad y el total', () => {
    expect(lineas[0]).toBe('Actividad,Inicio,Estado,Inscritos,Asistentes,Por QR,Manuales,Excepcionales,% asistencia');
    expect(lineas).toHaveLength(4);
    expect(lineas[3]).toBe('Total,,,3,6,5,1,1,66.7');
  });
  it('escapa comillas y usa la hora de Mérida', () => {
    expect(lineas[1]).toBe('"Taller ""React""",2026-11-20 10:00,Publicado,3,2,1,1,1,66.7');
  });
  it('neutraliza fórmulas y deja vacío el porcentaje sin inscritos', () => {
    expect(lineas[2]).toBe(`"'=HYPERLINK(""x"")",2026-11-20 10:00,Publicado,0,4,4,0,0,`);
  });
});

describe('nombreArchivoReporte', () => {
  it('sin acentos ni signos, con la fecha', () => {
    expect(nombreArchivoReporte('Semana Cultural «Mérida»', new Date('2026-11-27T05:00:00Z'))).toBe('reporte-semana-cultural-merida-2026-11-26.csv');
  });
});

describe('reporte nominal (RN-83, D74)', () => {
  const f = (x: Partial<FilaDetalle>): FilaDetalle => ({
    actividad: 'Taller',
    actividad_id: 'a',
    inicia_en: '2026-11-20T16:00:00Z',
    nombre: 'Ana Pérez',
    correo: 'ana@x.mx',
    inscrito: true,
    asistio: false,
    tipo_registro: null,
    metodo_registro: null,
    escaneado_en: null,
    registrado_por: null,
    sesion_id: null,
    sesion_inicia_en: null,
    ...x,
  });

  it('tipoDeFila distingue inscrito, excepcional y entrada libre', () => {
    expect(tipoDeFila(f({}))).toBe('Inscrito');
    expect(tipoDeFila(f({ inscrito: false, tipo_registro: 'excepcional' }))).toBe('Excepcional');
    expect(tipoDeFila(f({ inscrito: false, tipo_registro: 'inscrito' }))).toBe('Entrada libre');
  });

  it('csvDetalle: una línea por persona, con hora de Mérida, método y quién registró; sin teléfono', () => {
    const csv = csvDetalle([
      f({ asistio: true, tipo_registro: 'inscrito', metodo_registro: 'manual', escaneado_en: '2026-11-20T16:05:00Z', registrado_por: 'Luis' }),
      f({ nombre: '=cmd', correo: 'b@x.mx' }),
    ]);
    const l = csv.replace('﻿', '').split('\r\n');
    expect(l[0]).toBe('Actividad,Nombre,Correo,Tipo,Asistió,Hora,Método,Registró');
    expect(l[1]).toBe('Taller,Ana Pérez,ana@x.mx,Inscrito,Sí,2026-11-20 10:05,Manual,Luis');
    expect(l[2]).toBe("Taller,'=cmd,b@x.mx,Inscrito,No,,,");
    expect(csv).not.toMatch(/tel/i);
  });

  it('csvDetalle con sesiones (D77) agrega la columna «Sesión» y una línea por sesión', () => {
    const csv = csvDetalle([
      f({ asistio: true, tipo_registro: 'inscrito', metodo_registro: 'qr', escaneado_en: '2026-11-20T16:05:00Z', sesion_id: 's1', sesion_inicia_en: '2026-11-20T15:00:00Z' }),
      f({ sesion_id: 's2', sesion_inicia_en: '2026-11-21T15:00:00Z' }),
    ]);
    const l = csv.replace('\uFEFF', '').split('\r\n');
    expect(l[0]).toBe('Actividad,Sesión,Nombre,Correo,Tipo,Asistió,Hora,Método,Registró');
    expect(l[1]).toBe('Taller,2026-11-20 09:00,Ana Pérez,ana@x.mx,Inscrito,Sí,2026-11-20 10:05,QR,');
    expect(l[2]).toBe('Taller,2026-11-21 09:00,Ana Pérez,ana@x.mx,Inscrito,No,,,');
  });

  it('nombre de archivo', () => {
    expect(nombreArchivoDetalle('Feria de Ciencias', new Date('2026-11-29T18:00:00Z'))).toBe('asistencia-feria-de-ciencias-2026-11-29.csv');
  });
});
