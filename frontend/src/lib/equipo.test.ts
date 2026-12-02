import { describe, expect, it } from 'vitest';
import { enlaceInvitacion, estadoInvitacion, normalizarCodigo, validarDesignacion, validarInvitacion } from './equipo';

const AHORA = Date.parse('2026-11-22T18:00:00Z'); // 12:00 en Mérida

describe('validarInvitacion (RN-21, RN-25; 05 crear_invitacion)', () => {
  const base = { rol: 'personal_apoyo', eventoId: 'raiz', usos: '', vence: '' };

  it('apoyo sin límites: usos y vencimiento nulos', () => {
    expect(validarInvitacion(base, AHORA)).toEqual({
      errores: {},
      datos: { p_evento_id: 'raiz', p_rol: 'personal_apoyo', p_usos_maximos: null, p_expira_en: null },
    });
  });

  it('el vencimiento es el final de ese día en Mérida (23:59:59, UTC−6)', () => {
    const v = validarInvitacion({ ...base, usos: '10', vence: '2026-11-30' }, AHORA);
    expect(v.datos).toMatchObject({ p_usos_maximos: 10, p_expira_en: '2026-12-01T05:59:59.000Z' });
  });

  it('vencer hoy es válido; ayer no', () => {
    expect(validarInvitacion({ ...base, vence: '2026-11-22' }, AHORA).errores).toEqual({});
    expect(validarInvitacion({ ...base, vence: '2026-11-21' }, AHORA).errores.vence).toMatch(/ya pasó/);
  });

  it('usos: entero de 1 en adelante', () => {
    for (const usos of ['0', '-1', '1.5', 'diez']) {
      expect(validarInvitacion({ ...base, usos }, AHORA).errores.usos).toBeDefined();
    }
  });

  it('el responsable necesita una actividad; el rol es obligatorio', () => {
    expect(validarInvitacion({ ...base, rol: 'responsable_actividad', eventoId: '' }, AHORA).errores.evento).toBeDefined();
    expect(validarInvitacion({ ...base, rol: '' }, AHORA).errores.rol).toBeDefined();
    expect(validarInvitacion({ ...base, rol: 'organizador_principal' }, AHORA).errores.rol).toBeDefined();
  });
});

describe('estadoInvitacion (RN-22: vencida y agotada no son estados de la BD)', () => {
  const inv = { estado: 'activa', usos: 1, usos_maximos: 3, expira_en: '2026-11-30T05:59:59Z' };

  it('activa, revocada, vencida y agotada', () => {
    expect(estadoInvitacion(inv, AHORA)).toBe('activa');
    expect(estadoInvitacion({ ...inv, estado: 'revocada' }, AHORA)).toBe('revocada');
    expect(estadoInvitacion({ ...inv, expira_en: '2026-11-22T17:59:59Z' }, AHORA)).toBe('vencida');
    expect(estadoInvitacion({ ...inv, usos: 3 }, AHORA)).toBe('agotada');
    expect(estadoInvitacion({ ...inv, usos_maximos: null, expira_en: null, usos: 99 }, AHORA)).toBe('activa');
  });

  it('revocada gana sobre vencida o agotada', () => {
    expect(estadoInvitacion({ estado: 'revocada', usos: 3, usos_maximos: 3, expira_en: '2020-01-01T00:00:00Z' }, AHORA)).toBe(
      'revocada',
    );
  });
});

describe('normalizarCodigo y enlaceInvitacion', () => {
  it('quita espacios y guiones y pasa a mayúsculas', () => {
    expect(normalizarCodigo('  abcd-efgh 23 ')).toBe('ABCDEFGH23');
  });

  it('arma el enlace /unirse/:codigo con el origen', () => {
    expect(enlaceInvitacion('https://eventia.app', 'ABCDEFGH23')).toBe('https://eventia.app/unirse/ABCDEFGH23');
  });
});

describe('validarDesignacion (RN-26)', () => {
  it('pide actividad y un correo con forma de correo', () => {
    expect(validarDesignacion({ actividadId: '', correo: 'a@b.mx' }).errores.actividad).toBeDefined();
    expect(validarDesignacion({ actividadId: 'a1', correo: 'no-es-correo' }).errores.correo).toBeDefined();
    expect(validarDesignacion({ actividadId: 'a1', correo: '  Rosa@Eventia.test ' })).toEqual({
      errores: {},
      datos: { p_actividad_id: 'a1', p_correo: 'rosa@eventia.test' },
    });
  });
});
