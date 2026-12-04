// Capa de datos: solicitudes de evento y organizaciones. Las pantallas piden «qué» (`solicitudDetalle(id)`), no «cómo» (tabla, columnas, filtros); el encadenado de
// Supabase vive solo aquí. Cada función lanza el error de Supabase si falla (ver `consulta`).
import { supabase } from '../supabase';
import { consulta } from './consulta';

/** Bandeja del administrador: todas las solicitudes, la más antigua primero. */
export const solicitudesPendientes = () =>
  consulta(supabase
    .from('solicitudes_evento')
    // Trae cada solicitud con el nombre de su organización y de quien la envió.
    .select(
      'id, nombre_evento, estado, creado_en, revisado_en, fecha_inicio_estimada, fecha_fin_estimada, organizaciones(nombre), solicitante:perfiles!solicitudes_evento_solicitante_id_fkey(nombre_completo)',
    )
    .order('creado_en', { ascending: true }));

/** Detalle de una solicitud con organización, solicitante y revisor. */
export const solicitudDetalle = (id: string) =>
  consulta(supabase
    .from('solicitudes_evento')
    .select(
      `id, solicitante_id, nombre_evento, tipo_evento, descripcion, justificacion, estado, observaciones,
       fecha_inicio_estimada, fecha_fin_estimada, creado_en, revisado_en, evento_id,
       organizaciones(nombre, tipo, correo_contacto, sitio_web),
       solicitante:perfiles!solicitudes_evento_solicitante_id_fkey(nombre_completo, correo),
       revisor:perfiles!solicitudes_evento_revisado_por_fkey(nombre_completo),
       revisiones_solicitud(numero, observaciones, revisado_en)`,
    )
    .eq('id', id)
    // Si no existe, devuelve vacío en lugar de lanzar error.
    .maybeSingle());

/** Solicitudes propias (el administrador ve todas por RLS: aquí solo las suyas). */
export const misSolicitudes = (uid: string) =>
  consulta(supabase
    .from('solicitudes_evento')
    .select(
      'id, nombre_evento, tipo_evento, estado, observaciones, revisado_en, creado_en, fecha_inicio_estimada, fecha_fin_estimada, evento_id, organizaciones(nombre), revisiones_solicitud(numero, observaciones, revisado_en)',
    )
    // El ADM ve todas por RLS: aquí solo las propias.
    .eq('solicitante_id', uid)
    // Las más recientes primero.
    .order('creado_en', { ascending: false }));

/** Solicitud existente para reenviarla corregida. */
export const solicitudParaReenviar = (id: string) =>
  consulta(supabase
    .from('solicitudes_evento')
    .select(
      'id, estado, nombre_evento, tipo_evento, descripcion, justificacion, fecha_inicio_estimada, fecha_fin_estimada, observaciones, organizaciones(id, nombre, tipo)',
    )
    .eq('id', id)
    .single());

/** Organizaciones cuyo nombre coincide con el patrón (máx. 8). */
export const organizacionesDisponibles = (patron: string) =>
  consulta(supabase
    .from('organizaciones_disponibles')
    .select('id, nombre, tipo')
    // Busca por nombre sin importar mayúsculas.
    .ilike('nombre', patron)
    .order('nombre')
    .limit(8));
