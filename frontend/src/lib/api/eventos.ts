// Capa de datos: eventos, actividades, sesiones y catálogo. Las pantallas piden «qué» (`eventoPorId(id)`), no «cómo» (tabla, columnas, filtros); el encadenado de
// Supabase vive solo aquí. Cada función lanza el error de Supabase si falla (ver `consulta`).
import type { TablesInsert, TablesUpdate } from '../database.types';
import { supabase } from '../supabase';
import { consulta, contar } from './consulta';

/** Columnas de un evento para pantallas de gestión. */
export const COLUMNAS_EVENTO =
  'id, evento_padre_id, nombre, tipo, descripcion, lugar, inicia_en, termina_en, es_agrupador, aforo_maximo, requiere_inscripcion, permite_entrada_excepcional, porcentaje_minimo_constancia, estado, portada_url, suspendido_en, actualizado_en, organizacion:organizaciones(suspendido_en)';

/** Un evento con las columnas de gestión. */
export const eventoPorId = (id: string) =>
  consulta(supabase.from('eventos').select(COLUMNAS_EVENTO).eq('id', id).maybeSingle());

/** Actividades (hijos) de un evento agrupador. */
export const actividadesDe = (padreId: string) =>
  consulta(supabase
    .from('eventos')
    .select(COLUMNAS_EVENTO)
    .eq('evento_padre_id', padreId)
    .order('inicia_en'));

/** Actividades publicadas o cerradas de un agrupador (candidatas a constancia). */
export const actividadesEmitibles = (id: string) =>
  consulta(supabase
    .from('eventos')
    .select('id, nombre, estado, termina_en')
    .eq('evento_padre_id', id)
    .in('estado', ['publicado', 'cerrado'])
    .order('inicia_en'));

/** Actividades no canceladas de un agrupador (destinos de invitación). */
export const actividadesAbiertas = (padreId: string) =>
  consulta(supabase
    .from('eventos')
    .select('id, nombre')
    .eq('evento_padre_id', padreId)
    .neq('estado', 'cancelado')
    .order('inicia_en'));

/** Un evento y sus actividades, para la lista de inscritos. */
export const eventoConActividades = (id: string) =>
  consulta(supabase
    .from('eventos')
    .select('id, nombre, evento_padre_id, es_agrupador, aforo_maximo, inicia_en, estado')
    .or(`id.eq.${id},evento_padre_id.eq.${id}`)
    .order('inicia_en'));

/** Inscritos de uno o varios eventos. */
export const inscritosDe = (ids: string[]) =>
  consulta(supabase
    .from('inscritos_evento')
    .select('inscripcion_id, evento_id, evento_nombre, perfil_id, nombre, correo, estado, inscrita_en')
    .in('evento_id', ids)
    .order('inscrita_en'));

/** Nombre de un evento (para el filtro de la bitácora). */
export const nombreDeEvento = (id: string) =>
  consulta(supabase.from('eventos').select('nombre').eq('id', id).maybeSingle());

/** Sesiones guardadas de un evento. */
export const sesionesDe = (eventoId: string) =>
  consulta(supabase
    .from('sesiones_evento')
    .select('id, inicia_en, termina_en')
    .eq('evento_id', eventoId)
    .order('inicia_en'));

/** Sesiones públicas de un evento. */
export const sesionesPublicasDe = (eventoId: string) =>
  consulta(supabase
    .from('sesiones_publicas')
    .select('id, inicia_en, termina_en')
    .eq('evento_id', eventoId)
    .order('inicia_en'));

/** Todas las sesiones públicas (catálogo). */
export const sesionesPublicas = () =>
  consulta(supabase.from('sesiones_publicas').select('id, evento_id, inicia_en, termina_en').order('inicia_en'));

/** Catálogo público de eventos. */
export const eventosPublicos = () =>
  consulta(supabase
    .from('eventos_publicos')
    .select('id, evento_padre_id, organizacion_nombre, tipo, nombre, descripcion, lugar, inicia_en, termina_en, es_agrupador, aforo_maximo, requiere_inscripcion, portada_url, estado, inscritos')
    .order('inicia_en'));

/** Evento con su agrupador, para el control de acceso. */
export const unidadDeAcceso = (id: string) =>
  consulta(supabase
    .from('eventos')
    .select('id, nombre, requiere_inscripcion, aforo_maximo, padre:evento_padre_id(nombre)')
    .eq('id', id)
    .maybeSingle());

/** ¿Es la persona organizador principal del evento? (cuenta su membresía; la RLS limita a las propias). */
export const esOrganizadorPrincipal = async (eventoId: string) =>
  (await contar(supabase
    .from('membresias_evento')
    .select('id', { count: 'exact', head: true })
    .eq('evento_id', eventoId)
    .eq('rol', 'organizador_principal'))) > 0;

/** Datos mínimos de un evento (título de pantalla, reportes, conflictos). */
export const eventoResumen = (id: string) => consulta(supabase.from('eventos').select('id, nombre, es_agrupador').eq('id', id).maybeSingle());

/** Conflictos de asistencia de un evento y sus actividades, los más recientes primero. */
export const conflictosDe = (id: string) =>
  consulta(supabase
    .from('conflictos_evento')
    .select('*')
    .or(`evento_id.eq.${id},evento_padre_id.eq.${id}`)
    .order('escaneado_en', { ascending: false }));

/** Asistencias registradas (de una sesión concreta si se da `sesionId`). */
export const contarAsistencias = (eventoId: string, sesionId?: string) => {
  const q = supabase.from('asistencias').select('id', { count: 'exact', head: true }).eq('evento_id', eventoId);
  return contar(sesionId === undefined ? q : q.eq('sesion_id', sesionId));
};

/** Inscripciones confirmadas de un evento. */
export const contarInscritosConfirmados = (eventoId: string) =>
  contar(supabase
    .from('inscritos_evento')
    .select('inscripcion_id', { count: 'exact', head: true })
    .eq('evento_id', eventoId)
    .eq('estado', 'confirmada'));

/** Cambia datos de un evento. Devuelve las filas tocadas (vacío = la RLS no dejó actualizar). */
export const actualizarEvento = (id: string, datos: TablesUpdate<'eventos'>) =>
  consulta(supabase.from('eventos').update(datos).eq('id', id).select('id'));

/** Guarda (o borra) la ruta de la portada. */
export const guardarRutaPortada = (id: string, ruta: string | null) => actualizarEvento(id, { portada_url: ruta });

/** Crea una actividad bajo un agrupador. `organizacion_id` lo pone el trigger desde el padre (RN-09). */
export const crearActividad = (padreId: string, datos: Omit<TablesInsert<'eventos'>, 'evento_padre_id' | 'organizacion_id'>) =>
  // Los tipos generados no conocen que organizacion_id lo pone el trigger y el cliente no tiene permiso sobre esa columna.
  consulta(supabase.from('eventos').insert({ ...datos, evento_padre_id: padreId } as TablesInsert<'eventos'>).select('id'));

/** Elimina un evento sin inscripciones. Devuelve las filas borradas (vacío = no se pudo). */
export const eliminarEvento = (id: string) => consulta(supabase.from('eventos').delete().eq('id', id).select('id'));

// ----- Control de acceso (P23, P24, P27) -----------------------------------------------------
const COLUMNAS_ACCESO = 'id, nombre, lugar, evento_padre_id, es_agrupador, requiere_inscripcion, estado, inicia_en, termina_en, aforo_maximo, suspendido_en';

/** Eventos en los que la persona es miembro (con las columnas del control de acceso). */
export const eventosDeMiembro = (uid: string) =>
  consulta(supabase.from('membresias_evento').select(`evento:eventos(${COLUMNAS_ACCESO})`).eq('usuario_id', uid));

/** Actividades de los agrupadores dados. */
export const actividadesDeAgrupadores = (padreIds: string[]) =>
  consulta(supabase.from('eventos').select(COLUMNAS_ACCESO).in('evento_padre_id', padreIds));

/** Eventos por id (columnas del control de acceso). */
export const eventosPorIds = (ids: string[]) => consulta(supabase.from('eventos').select(COLUMNAS_ACCESO).in('id', ids));

/** Sesiones diarias de varios eventos (D77). */
export const sesionesDeEventos = (ids: string[]) =>
  consulta(supabase.from('sesiones_evento').select('id, evento_id, inicia_en, termina_en').in('evento_id', ids));

