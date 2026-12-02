import { describe, expect, it } from 'vitest';
import { ACCIONES, estadoSuspensionEvento, limpiarBusqueda, rangoDias, resumenDetalle, textoAccion } from './administracion';

describe('textoAccion', () => {
  it('cubre el catálogo de RN-101 (auditoria_accion_ck)', () => {
    expect(Object.keys(ACCIONES).sort()).toEqual(
      [
        'solicitud_aprobada', 'solicitud_rechazada', 'solicitud_reenviada', 'evento_estado_cambiado', 'evento_configurado',
        'suspension', 'reactivacion', 'invitacion_revocada', 'credencial_regenerada', 'credencial_revocada',
        'colaborador_asignado', 'colaborador_retirado', 'entrada_excepcional', 'registro_manual', 'conflicto_resuelto',
        'constancias_emitidas', 'sesiones_actualizadas',
      ].sort(),
    );
  });
  it('dice la entidad en suspensiones', () => {
    expect(textoAccion('suspension', 'organizacion')).toBe('Organización suspendida');
    expect(textoAccion('reactivacion', 'usuario')).toBe('Usuario reactivado');
    expect(textoAccion('suspension', 'evento')).toBe('Evento suspendido');
  });
  it('una acción desconocida se muestra tal cual', () => {
    expect(textoAccion('otra', 'x')).toBe('otra');
  });
});

describe('resumenDetalle', () => {
  it('cambio de estado', () => {
    expect(resumenDetalle('evento_estado_cambiado', { de: 'borrador', a: 'publicado', actividades_en_cascada: 0 })).toBe('Borrador → Publicado');
    expect(resumenDetalle('evento_estado_cambiado', { de: 'publicado', a: 'cancelado', actividades_en_cascada: 3 })).toBe(
      'Publicado → Cancelado · 3 actividades en cascada',
    );
  });
  it('motivos, roles y decisiones', () => {
    expect(resumenDetalle('suspension', { motivo: 'Queja' })).toBe('Motivo: Queja');
    expect(resumenDetalle('reactivacion', { motivo_anterior: 'Queja' })).toBe('Estaba suspendido por: Queja');
    expect(resumenDetalle('colaborador_retirado', { rol: 'personal_apoyo' })).toBe('Rol: personal de apoyo');
    expect(resumenDetalle('invitacion_revocada', { codigo: 'ABC', rol: 'responsable_actividad' })).toBe('Código ABC · responsable de actividad');
    expect(resumenDetalle('conflicto_resuelto', { decision: 'aceptar', nota: 'Ok' })).toBe('Aceptado · Ok');
    expect(resumenDetalle('constancias_emitidas', { concepto: 'participante', emitidas: 4, existentes: 1 })).toBe(
      'Participante · 4 nuevas, 1 ya existían',
    );
    expect(resumenDetalle('entrada_excepcional', { motivo: 'Prensa', origen: 'sin_conexion' })).toBe('Motivo: Prensa · sin conexión');
    expect(resumenDetalle('solicitud_rechazada', { observaciones: 'Faltan datos' })).toBe('Faltan datos');
    expect(resumenDetalle('solicitud_reenviada', { revision: 2 })).toBe('Revisión 2');
  });
  it('sin datos útiles, vacío', () => {
    expect(resumenDetalle('evento_configurado', {})).toBe('');
    expect(resumenDetalle('registro_manual', null)).toBe('');
  });
});

describe('estadoSuspensionEvento (RN-94)', () => {
  const base = { suspendido_en: null, motivo_suspension: null, organizacion: { suspendido_en: null }, padre: null };
  it('activo', () => expect(estadoSuspensionEvento(base)).toEqual({ tipo: 'activo' }));
  it('propio', () =>
    expect(estadoSuspensionEvento({ ...base, suspendido_en: '2026-11-01T00:00:00Z', motivo_suspension: 'X' })).toEqual({
      tipo: 'propio',
      motivo: 'X',
      desde: '2026-11-01T00:00:00Z',
    }));
  it('heredado de su raíz o de su organización', () => {
    expect(estadoSuspensionEvento({ ...base, padre: { suspendido_en: '2026-11-01T00:00:00Z' } })).toEqual({ tipo: 'raiz' });
    expect(estadoSuspensionEvento({ ...base, organizacion: { suspendido_en: '2026-11-01T00:00:00Z' } })).toEqual({ tipo: 'organizacion' });
  });
});

describe('limpiarBusqueda', () => {
  it('quita lo que rompe un filtro de PostgREST y recorta', () => {
    expect(limpiarBusqueda('  ana, (lópez)* %  ')).toBe('ana lópez');
    expect(limpiarBusqueda('   ')).toBe('');
  });
});

describe('rangoDias (días de Mérida a UTC)', () => {
  it('desde el inicio del día y hasta el final del día', () => {
    expect(rangoDias('2026-11-01', '2026-11-03')).toEqual({ desde: '2026-11-01T06:00:00.000Z', hasta: '2026-11-04T06:00:00.000Z' });
  });
  it('cada extremo es opcional', () => {
    expect(rangoDias('', '')).toEqual({ desde: null, hasta: null });
    expect(rangoDias('', '2026-12-31')).toEqual({ desde: null, hasta: '2027-01-01T06:00:00.000Z' });
  });
});
