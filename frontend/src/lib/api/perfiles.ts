// Capa de datos: perfiles de usuario. Las pantallas piden «qué» (`perfilPropio(uid)`), no «cómo» (tabla, columnas, filtros); el encadenado de
// Supabase vive solo aquí. Cada función lanza el error de Supabase si falla (ver `consulta`).
import { supabase } from '../supabase';
import { consulta } from './consulta';

/** Datos de mi perfil. */
export const perfilPropio = (uid: string) =>
  consulta(supabase
    .from('perfiles')
    .select('id, nombre_completo, correo, telefono, avatar_url, suspendido_en')
    // Solo la fila de esta persona; ".single()" espera exactamente una.
    .eq('id', uid)
    .single());

/** Guarda nombre y teléfono. */
export const actualizarPerfil = (id: string, datos: { nombre_completo: string; telefono: string | null }) =>
  consulta(supabase
    .from('perfiles')
    .update(datos)
    .eq('id', id)
    // Pide de vuelta el id para saber que sí se actualizó una fila.
    .select('id'));

/** Guarda (o borra) la ruta de la foto de perfil. */
export const guardarRutaAvatar = (id: string, ruta: string | null) =>
  consulta(supabase
    .from('perfiles')
    // Con null, la foto queda sin ruta, es decir, se borra.
    .update({ avatar_url: ruta })
    .eq('id', id)
    .select('id'));

/** Nombre de una persona (para la credencial). */
export const nombreDePerfil = (uid: string) => consulta(supabase.from('perfiles').select('nombre_completo').eq('id', uid).single());

/** Mi credencial (QR). */
export const credencialPropia = (uid: string) =>
  consulta(supabase
    .from('credenciales')
    .select('codigo, estado, emitida_en, revocada_en, motivo_revocacion')
    .eq('perfil_id', uid)
    .single());
