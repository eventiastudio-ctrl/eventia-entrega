// Traducción de códigos de error de las RPC a texto de UI (05-contratos-rpc.md).
// Regla: nunca mostrar mensajes crudos de Postgres (10-guia-desarrollo.md §Convenciones).

// Cada código que manda la base de datos tiene aquí su mensaje en español para la persona usuaria.
export const MENSAJES_ERROR = {
  NO_AUTENTICADO: 'Inicia sesión para continuar.',
  SIN_PERMISO: 'No tienes permiso para esta acción.',
  ACTIVIDAD_LLENA: 'La actividad ya no tiene cupo.',
  EVENTO_LLENO: 'El evento alcanzó su aforo general.',
  YA_INSCRITO: 'Ya estás inscrito.',
  YA_ASISTIO: 'No puedes cancelar: ya registraste asistencia.',
  INSCRIPCION_CERRADA: 'Las inscripciones están cerradas.',
  TRANSICION_INVALIDA: 'Ese cambio de estado no está permitido.',
  PADRE_NO_AGRUPADOR: 'El evento padre debe ser agrupador.',
  FECHAS_FUERA_DE_RANGO: 'Las fechas deben estar dentro del evento.',
  TIENE_ACTIVIDADES: 'El evento tiene actividades: ajústalas o elimínalas primero.',
  INVITACION_NO_EXISTE: 'Código de invitación no válido: no existe.',
  INVITACION_REVOCADA: 'Código de invitación no válido: fue revocado.',
  INVITACION_VENCIDA: 'Código de invitación no válido: ya venció.',
  INVITACION_AGOTADA: 'Código de invitación no válido: ya no tiene usos disponibles.',
  OBSERVACIONES_REQUERIDAS: 'Escribe el motivo del rechazo.',
  MOTIVO_REQUERIDO: 'Escribe el motivo: es obligatorio.',
  SOLICITUD_YA_RESUELTA: 'Esta solicitud ya fue resuelta.',
  SOLICITUD_NO_REENVIABLE: 'Solo puedes reenviar una solicitud rechazada.',
  DATOS_INCOMPLETOS: 'Faltan datos obligatorios o no son válidos.',
  ORGANIZACION_EXISTE: 'Ya existe una organización con ese nombre: búscala en la lista.',
  ORGANIZACION_SUSPENDIDA: 'Esta organización está suspendida.',
  AFORO_EXCEDE_PADRE: 'El aforo de la actividad no puede superar el del evento.',
  EVENTO_SUSPENDIDO: 'Este evento está suspendido.',
  CUENTA_SUSPENDIDA: 'Tu cuenta está suspendida. Contacta al administrador.',
  USUARIO_NO_EXISTE: 'No hay ninguna cuenta con ese correo.',
  SESION_FUERA_DE_RANGO: 'Cada sesión debe quedar dentro de las fechas del evento.',
  SESIONES_TRASLAPADAS: 'Dos sesiones se traslapan. Corrige las horas.',
  SESION_CON_ASISTENCIAS: 'No se puede quitar una sesión que ya tiene asistencias.',
  EVENTO_CON_ASISTENCIAS: 'Este evento ya tiene asistencias registradas sin sesiones; no se pueden agregar sesiones ahora.',
  YA_ES_ORGANIZADOR: 'Esa persona ya es organizadora principal de este evento: no necesita otro rol.',
  ULTIMO_ORGANIZADOR: 'No puedes retirar al único organizador del evento.',
  HORARIO_TRASLAPADO: 'Ya estás inscrito en otra actividad a esa hora.',
  COLABORACION_TRASLAPADA: 'No puedes unirte: tienes un conflicto de horario con otro evento en el que estás inscrito o colaboras.',
  CANCELACION_CERRADA: 'La actividad ya empezó: ya no puedes cancelar.',
  EVENTO_NO_DISPONIBLE: 'Este evento fue cancelado: ya no admite cambios.',
  EVENTO_NO_TERMINADO: 'Las constancias se emiten cuando el evento termina o se cierra.',
  CONFLICTO_YA_RESUELTO: 'Este conflicto ya fue resuelto.',
  DEMASIADOS_INTENTOS: 'Demasiados intentos. Espera un momento.',
} as const;

// Un tipo que solo acepta los códigos de la lista de arriba.
export type CodigoError = keyof typeof MENSAJES_ERROR;

// Mensaje de respaldo cuando el error no es ninguno de los conocidos.
export const MENSAJE_GENERICO = 'Ocurrió un error. Inténtalo de nuevo.';

// Comprueba si un texto es uno de los códigos de la lista.
function esCodigo(valor: string): valor is CodigoError {
  return Object.hasOwn(MENSAJES_ERROR, valor);
}

/** Devuelve el código del contrato contenido en un error de Supabase/PostgREST, o null. */
export function codigoDeError(error: unknown): CodigoError | null {
  // El error puede llegar como texto o como objeto con un "message"; aquí se saca ese texto.
  const texto =
    typeof error === 'string'
      ? error
      : typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string'
        ? error.message
        : null;
  if (texto === null) return null;
  // Quita espacios sobrantes y revisa si es un código conocido.
  const limpio = texto.trim();
  return esCodigo(limpio) ? limpio : null;
}

/** Texto en español para mostrar al usuario. */
export function traducirError(error: unknown): string {
  const codigo = codigoDeError(error);
  // Si es un código conocido, su mensaje; si no, el genérico (así nunca se ve texto crudo de Postgres).
  return codigo ? MENSAJES_ERROR[codigo] : MENSAJE_GENERICO;
}
