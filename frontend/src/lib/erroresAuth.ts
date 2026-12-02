// Errores de Supabase Auth → texto de UI (03 §1). Auth no usa los códigos de 05:
// trae `code` propio (AuthApiError). Nunca se muestra el mensaje crudo.
import { MENSAJE_GENERICO, MENSAJES_ERROR } from './errores';
import { CONTRASENA_MIN } from './validacion';

const POR_CODIGO: Record<string, string> = {
  // Inicio de sesión: genérico, sin decir si falló el correo o la contraseña.
  invalid_credentials: 'Correo o contraseña incorrectos.',
  user_already_exists: 'Ya existe una cuenta con ese correo. Inicia sesión.',
  email_exists: 'Ya existe una cuenta con ese correo. Inicia sesión.',
  weak_password: `La contraseña debe tener al menos ${CONTRASENA_MIN} caracteres, con letras y números.`,
  email_address_invalid: 'Escribe un correo válido.',
  validation_failed: 'Revisa los datos del formulario.',
  over_request_rate_limit: MENSAJES_ERROR.DEMASIADOS_INTENTOS,
  over_email_send_rate_limit: MENSAJES_ERROR.DEMASIADOS_INTENTOS,
  signup_disabled: 'El registro está desactivado por ahora.',
  same_password: 'La contraseña nueva debe ser distinta de la anterior.',
  otp_expired: 'El enlace no es válido o ya venció. Pide uno nuevo.',
};

export const MENSAJE_SIN_CONEXION = 'No hay conexión. Revisa tu internet e inténtalo de nuevo.';

export function traducirErrorAuth(error: unknown): string {
  if (error instanceof TypeError) return MENSAJE_SIN_CONEXION; // fetch falló
  if (typeof error === 'object' && error !== null && 'code' in error && typeof error.code === 'string') {
    return POR_CODIGO[error.code] ?? MENSAJE_GENERICO;
  }
  return MENSAJE_GENERICO;
}
