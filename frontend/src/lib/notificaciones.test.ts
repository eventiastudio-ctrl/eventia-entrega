import { describe, expect, it } from 'vitest';
import { destinoNotificacion, fechaAviso, textoContador } from './notificaciones';

describe('destinoNotificacion', () => {
  const ev = 'e1';
  it('lleva a la pantalla donde se atiende el aviso', () => {
    expect(destinoNotificacion('solicitud_nueva', ev)).toBe('/admin/solicitudes');
    expect(destinoNotificacion('solicitud_resuelta', ev)).toBe('/mis-solicitudes');
    expect(destinoNotificacion('inscripcion_confirmada', ev)).toBe('/eventos/e1');
    expect(destinoNotificacion('inscripcion_cancelada', ev)).toBe('/eventos/e1');
    expect(destinoNotificacion('evento_modificado', ev)).toBe('/eventos/e1');
    expect(destinoNotificacion('evento_cancelado', ev)).toBe('/mis-inscripciones');
    expect(destinoNotificacion('constancia_emitida', ev)).toBe('/constancias');
    expect(destinoNotificacion('colaborador_unido', ev)).toBe('/organizar/e1/colaboradores');
    expect(destinoNotificacion('responsable_designado', ev)).toBe('/organizar');
    expect(destinoNotificacion('asistencias_en_revision', ev)).toBe('/organizar/e1/conflictos');
    expect(destinoNotificacion('credencial_revocada', ev)).toBe('/gafete');
    // Ya no tiene acceso al evento: lo lleva a su lista de eventos, no a una pantalla que le negaría el paso.
    expect(destinoNotificacion('colaborador_retirado', ev)).toBe('/organizar');
  });
  it('sin evento (se borró, SET NULL) cae en la lista general', () => {
    expect(destinoNotificacion('inscripcion_confirmada', null)).toBe('/mis-inscripciones');
    expect(destinoNotificacion('colaborador_unido', null)).toBe('/organizar');
    expect(destinoNotificacion('asistencias_en_revision', null)).toBe('/organizar');
  });
  it('un tipo desconocido no lleva a ningún lado', () => {
    expect(destinoNotificacion('otro', ev)).toBeNull();
  });
});

describe('fechaAviso (hora de Mérida)', () => {
  const AHORA = new Date('2026-11-27T18:00:00Z'); // 12:00 en Mérida
  it('hoy y ayer con la hora', () => {
    expect(fechaAviso('2026-11-27T15:30:00Z', AHORA)).toBe('Hoy, 09:30');
    expect(fechaAviso('2026-11-27T05:00:00Z', AHORA)).toBe('Ayer, 23:00');
  });
  it('antes, el día; de otro año, con el año', () => {
    expect(fechaAviso('2026-11-03T18:00:00Z', AHORA)).toBe('3 nov');
    expect(fechaAviso('2025-12-31T18:00:00Z', AHORA)).toBe('31 dic 2025');
  });
});

describe('textoContador', () => {
  it('se oculta en 0 y se corta en 99+', () => {
    expect(textoContador(0)).toBeNull();
    expect(textoContador(7)).toBe('7');
    expect(textoContador(120)).toBe('99+');
  });
});
