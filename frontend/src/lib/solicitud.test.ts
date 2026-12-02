import { describe, expect, it } from 'vitest';
import {
  motivoNoResolver,
  validarResolucion,
  validarSolicitud,
  type FormularioSolicitud,
} from './solicitud';

const base: FormularioSolicitud = {
  organizacionId: 'org-1',
  orgNueva: null,
  nombre: '  Feria de Ciencias ',
  tipo: 'feria',
  descripcion: 'Exposición de proyectos.',
  justificacion: 'Difusión científica.',
  inicio: '2026-12-01',
  fin: '2026-12-01',
};

describe('validarSolicitud (P12, RF02, RN-13, RN-13a, RN-14)', () => {
  it('con organización existente arma los parámetros de crear_solicitud (D36)', () => {
    const r = validarSolicitud(base);
    expect(r.errores).toEqual({});
    expect(r.parametros).toEqual({
      p_nombre_evento: 'Feria de Ciencias',
      p_tipo_evento: 'feria',
      p_descripcion: 'Exposición de proyectos.',
      p_justificacion: 'Difusión científica.',
      p_fecha_inicio_estimada: '2026-12-01',
      p_fecha_fin_estimada: '2026-12-01',
      p_organizacion_id: 'org-1',
    });
  });

  it('con organización nueva manda sus datos y no el id (RF24)', () => {
    const r = validarSolicitud({
      ...base,
      organizacionId: null,
      orgNueva: { nombre: ' Club de Robótica ', tipo: 'independiente', correo: ' Club@Ejemplo.com ', sitioWeb: '' },
    });
    expect(r.errores).toEqual({});
    expect(r.parametros).toMatchObject({ p_org_nombre: 'Club de Robótica', p_org_tipo: 'independiente', p_org_correo: 'club@ejemplo.com' });
    expect(r.parametros).not.toHaveProperty('p_organizacion_id');
    expect(r.parametros).not.toHaveProperty('p_org_sitio_web');
  });

  it('exige organización, nombre, tipo, descripción y justificación (D37)', () => {
    const r = validarSolicitud({ ...base, organizacionId: null, nombre: ' ', tipo: '', descripcion: '', justificacion: '' });
    expect(Object.keys(r.errores).sort()).toEqual(['descripcion', 'justificacion', 'nombre', 'organizacion', 'tipo']);
    expect(r.parametros).toBeNull();
  });

  it('valida los datos de la organización nueva', () => {
    const r = validarSolicitud({
      ...base,
      organizacionId: null,
      orgNueva: { nombre: '', tipo: '', correo: 'no-es-correo', sitioWeb: 'ejemplo' },
    });
    expect(Object.keys(r.errores).sort()).toEqual(['orgCorreo', 'orgNombre', 'orgSitioWeb', 'orgTipo']);
  });

  it('RN-14 (S8): término antes del inicio falla; el mismo día funciona', () => {
    expect(validarSolicitud({ ...base, fin: '2026-11-30' }).errores.fin).toMatch(/antes/);
    expect(validarSolicitud({ ...base, inicio: '', fin: '' }).errores).toMatchObject({ inicio: expect.any(String), fin: expect.any(String) });
  });

  it('respeta los largos de la BD (150)', () => {
    expect(validarSolicitud({ ...base, nombre: 'x'.repeat(151) }).errores.nombre).toMatch(/150/);
  });
});


describe('motivoNoResolver (P29, RN-11)', () => {
  const s = { estado: 'pendiente', solicitante_id: 'u-otro' };
  it('pendiente y ajena → se puede resolver', () => expect(motivoNoResolver(s, 'u-adm')).toBeNull());
  it('propia → SIN_PERMISO con texto claro', () =>
    expect(motivoNoResolver({ ...s, solicitante_id: 'u-adm' }, 'u-adm')).toMatch(/propia/));
  it('ya resuelta → no se resuelve otra vez', () =>
    expect(motivoNoResolver({ ...s, estado: 'aprobada' }, 'u-adm')).toMatch(/ya fue resuelta/));
});

describe('validarResolucion (RN-12: rechazar exige observaciones)', () => {
  it('rechazar sin observaciones → error', () => {
    expect(validarResolucion('rechazar', '  ')).toEqual({ error: 'Escribe las observaciones para rechazar.', observaciones: null });
  });
  it('rechazar con observaciones → se recortan', () => {
    expect(validarResolucion('rechazar', ' Falta aval. ')).toEqual({ error: null, observaciones: 'Falta aval.' });
  });
  it('aprobar con observaciones vacías → null', () => {
    expect(validarResolucion('aprobar', '')).toEqual({ error: null, observaciones: null });
  });
});
