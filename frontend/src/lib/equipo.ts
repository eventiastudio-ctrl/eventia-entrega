// P17 · Equipo del evento (RF06, RF21, RF17; 03 §4, §17). La BD vuelve a validar todo
// (crear_invitacion, asignar_responsable); esto da los mensajes antes de enviar.
import { CORREO } from './validacion';

export const ROLES_EQUIPO = {
  organizador_principal: 'Organizador principal',
  responsable_actividad: 'Responsable',
  personal_apoyo: 'Personal de apoyo',
} as const;

/** Roles que se pueden otorgar con un código (RN-21: nunca organizador). */
export const ROLES_INVITACION = {
  personal_apoyo: 'Personal de apoyo (todo el evento)',
  responsable_actividad: 'Responsable de una actividad',
} as const;

// Yucatán está en UTC−6 todo el año (igual que evento.ts).
const OFFSET_MERIDA = '-06:00';

export type FormularioInvitacion = { rol: string; eventoId: string; usos: string; vence: string };
export type ErroresInvitacion = Partial<Record<'rol' | 'evento' | 'usos' | 'vence', string>>;
export type ParametrosInvitacion = {
  p_evento_id: string;
  p_rol: string;
  p_usos_maximos: number | null;
  p_expira_en: string | null;
};

/** `eventoId`: el raíz para apoyo; la actividad (o el autónomo) para responsable (RN-25). */
export function validarInvitacion(
  f: FormularioInvitacion,
  ahora = Date.now(),
): { errores: ErroresInvitacion; datos: ParametrosInvitacion | null } {
  const errores: ErroresInvitacion = {};
  if (!Object.hasOwn(ROLES_INVITACION, f.rol)) errores.rol = 'Elige un rol.';
  if (!f.eventoId) errores.evento = 'Elige la actividad.';

  let usos: number | null = null;
  if (f.usos.trim() !== '') {
    usos = Number(f.usos);
    if (!Number.isInteger(usos) || usos < 1) errores.usos = 'Escribe un número entero de 1 en adelante, o déjalo vacío.';
  }

  let expira: string | null = null;
  if (f.vence !== '') {
    // El código sirve hasta el final de ese día en Mérida.
    const fin = new Date(`${f.vence}T23:59:59${OFFSET_MERIDA}`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f.vence) || Number.isNaN(fin.getTime())) errores.vence = 'Fecha no válida.';
    else if (fin.getTime() <= ahora) errores.vence = 'La fecha ya pasó.';
    else expira = fin.toISOString();
  }

  if (Object.keys(errores).length > 0) return { errores, datos: null };
  return { errores, datos: { p_evento_id: f.eventoId, p_rol: f.rol, p_usos_maximos: usos, p_expira_en: expira } };
}

export type EstadoInvitacion = 'activa' | 'revocada' | 'vencida' | 'agotada';

/** Vencida y agotada se calculan (RN-22); en la BD solo hay activa o revocada. */
export function estadoInvitacion(
  i: { estado: string; usos: number; usos_maximos: number | null; expira_en: string | null },
  ahora = Date.now(),
): EstadoInvitacion {
  if (i.estado === 'revocada') return 'revocada';
  if (i.expira_en && Date.parse(i.expira_en) <= ahora) return 'vencida';
  if (i.usos_maximos !== null && i.usos >= i.usos_maximos) return 'agotada';
  return 'activa';
}

/** Lo que escribe la persona: sin espacios ni guiones, en mayúsculas. */
export function normalizarCodigo(valor: string): string {
  return valor.replace(/[\s-]/g, '').toUpperCase();
}

export function enlaceInvitacion(origen: string, codigo: string): string {
  return `${origen}/unirse/${encodeURIComponent(codigo)}`;
}

export function validarDesignacion(f: { actividadId: string; correo: string }): {
  errores: Partial<Record<'actividad' | 'correo', string>>;
  datos: { p_actividad_id: string; p_correo: string } | null;
} {
  const errores: Partial<Record<'actividad' | 'correo', string>> = {};
  const correo = f.correo.trim().toLowerCase();
  if (!f.actividadId) errores.actividad = 'Elige la actividad.';
  if (!CORREO.test(correo)) errores.correo = 'Escribe un correo válido.';
  if (Object.keys(errores).length > 0) return { errores, datos: null };
  return { errores, datos: { p_actividad_id: f.actividadId, p_correo: correo } };
}
