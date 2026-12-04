// Capa de datos: notificaciones, inscripciones y membresías. Las pantallas piden «qué» (`misInscripciones(uid)`), no «cómo» (tabla, columnas, filtros); el encadenado de
// Supabase vive solo aquí. Cada función lanza el error de Supabase si falla (ver `consulta`).
import { supabase } from '../supabase';
import { consulta, contar } from './consulta';

/** Mis avisos, los más recientes primero. */
export const misNotificaciones = (limite: number) =>
  consulta(supabase
    .from('notificaciones')
    .select('id, evento_id, tipo, titulo, mensaje, leida, creado_en')
    .order('creado_en', { ascending: false })
    // Solo trae hasta "limite" avisos.
    .limit(limite));

/** Mis inscripciones con su evento. */
export const misInscripciones = (uid: string) =>
  consulta(supabase
    .from('inscripciones')
    // Además de cada inscripción, trae los datos del evento y el nombre de su evento principal (el "padre").
    .select(
      'id, evento_id, estado, inscrita_en, evento:eventos!inscripciones_evento_id_fkey(nombre, inicia_en, termina_en, lugar, estado, evento_padre_id, padre:evento_padre_id(nombre))',
    )
    .eq('perfil_id', uid));

/** Eventos en los que tengo un rol. */
export const misMembresias = (uid: string) =>
  consulta(supabase
    .from('membresias_evento')
    // Trae mi rol en cada evento, junto con datos del evento y si su organización o su
    // evento principal están suspendidos.
    .select('rol, evento:eventos(id, evento_padre_id, nombre, tipo, estado, es_agrupador, requiere_inscripcion, inicia_en, termina_en, suspendido_en, organizacion:organizaciones(suspendido_en), padre:evento_padre_id(suspendido_en))')
    .eq('usuario_id', uid));

/** Rol de plataforma de una persona (`usuario` o `administrador`). */
export const rolDePlataforma = (uid: string) => consulta(supabase.from('perfiles').select('rol_plataforma').eq('id', uid).single());

/** Cuántas membresías de evento veo (política `membresias_select_propias`: solo las mías). */
// "head: true" pide solo el conteo, sin traer las filas.
export const contarMembresias = () => contar(supabase.from('membresias_evento').select('id', { count: 'exact', head: true }));

/** Avisos sin leer. */
export const contarNoLeidas = () => contar(supabase.from('notificaciones').select('id', { count: 'exact', head: true }).eq('leida', false));
