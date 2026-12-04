// Capa de datos: consultas del administrador (supervisión y bitácora). Los filtros opcionales se arman aquí;
// las pantallas pasan valores, no encadenados de Supabase. Lanzan el error de Supabase si fallan.
import { supabase } from '../supabase';
import { conTotal, consulta } from './consulta';

/** Organizaciones por nombre (con total), para suspender o reactivar. */
export const buscarOrganizaciones = (patron: string | null, limite: number) => {
  let c = supabase
    .from('organizaciones')
    .select('id, nombre, tipo, correo_contacto, suspendido_en, motivo_suspension', { count: 'exact' })
    .order('nombre')
    .limit(limite);
  // Si hay texto de búsqueda, filtra por nombre sin importar mayúsculas.
  if (patron) c = c.ilike('nombre', patron);
  return conTotal(c);
};

/** Eventos por nombre (con total), con su organización y su evento principal. */
export const buscarEventos = (patron: string | null, limite: number) => {
  let c = supabase
    .from('eventos')
    // Además de los datos del evento, trae el nombre de su organización y de su evento principal.
    .select(
      'id, nombre, tipo, estado, termina_en, inicia_en, evento_padre_id, suspendido_en, motivo_suspension, organizacion:organizaciones(nombre, suspendido_en), padre:evento_padre_id(nombre, suspendido_en)',
      { count: 'exact' },
    )
    // Los más recientes primero.
    .order('inicia_en', { ascending: false })
    .limit(limite);
  if (patron) c = c.ilike('nombre', patron);
  return conTotal(c);
};

/** Personas por nombre o correo (con total). */
export const buscarPerfiles = (texto: string, limite: number) => {
  let c = supabase
    .from('perfiles')
    .select('id, nombre_completo, correo, rol_plataforma, suspendido_en, motivo_suspension', { count: 'exact' })
    .order('nombre_completo')
    .limit(limite);
  // Busca el texto dentro del nombre o dentro del correo (basta con que coincida uno).
  if (texto) c = c.or(`nombre_completo.ilike.*${texto}*,correo.ilike.*${texto}*`);
  return conTotal(c);
};

/** Una página de la bitácora, la más reciente primero, con filtros opcionales. */
export const paginaBitacora = (
  filtros: { raizId: string | null; accion: string; desde?: string | null | undefined; hasta?: string | null | undefined },
  inicio: number,
  cuantos: number,
) => {
  let c = supabase
    .from('bitacora')
    .select('id, creado_en, accion, entidad, evento_id, evento_nombre, raiz_id, raiz_nombre, actor_nombre, actor_correo, afectado_nombre, afectado_correo, detalle')
    .order('creado_en', { ascending: false })
    // El id desempata registros con la misma fecha, para que el orden sea estable al paginar.
    .order('id', { ascending: false })
    // Pide solo el tramo de filas de esta página.
    .range(inicio, inicio + cuantos - 1);
  // Cada filtro se aplica solo si la persona lo llenó.
  if (filtros.raizId) c = c.eq('raiz_id', filtros.raizId);
  if (filtros.accion) c = c.eq('accion', filtros.accion);
  // "desde" incluye ese momento; "hasta" lo deja fuera.
  if (filtros.desde) c = c.gte('creado_en', filtros.desde);
  if (filtros.hasta) c = c.lt('creado_en', filtros.hasta);
  return consulta(c);
};
