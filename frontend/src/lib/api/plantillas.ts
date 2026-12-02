// Capa de datos: plantillas de constancia y gafete. Las pantallas piden «qué» (`plantillasDe(eventoId)`), no «cómo» (tabla, columnas, filtros); el encadenado de
// Supabase vive solo aquí. Cada función lanza el error de Supabase si falla (ver `consulta`).
import type { Json, TablesInsert } from '../database.types';
import { supabase } from '../supabase';
import { consulta } from './consulta';

/** Plantillas de un evento. */
export const plantillasDe = (eventoId: string) =>
  consulta(supabase
    .from('plantillas')
    .select('id, evento_id, tipo, nombre, archivo_url, configuracion, activa, creado_en')
    .eq('evento_id', eventoId)
    .order('creado_en'));

/** Plantillas de constancia activas entre los eventos dados. */
export const plantillasConstanciaActivas = (eventoIds: string[]) =>
  consulta(supabase
    .from('plantillas')
    .select('id, nombre, evento_id, archivo_url, configuracion')
    .eq('tipo', 'constancia')
    .eq('activa', true)
    .in('evento_id', eventoIds));

/** Guarda el diseño (campos y posiciones) de una plantilla. */
export const guardarDisenoPlantilla = (id: string, configuracion: NonNullable<Json>) =>
  consulta(supabase.from('plantillas').update({ configuracion }).eq('id', id).select('id').single());

/** Da de alta una plantilla (el archivo ya está en Storage). */
export const crearPlantilla = (fila: TablesInsert<'plantillas'>) => consulta(supabase.from('plantillas').insert(fila));

/** Elimina una plantilla; falla si no existe o no hay permiso. */
export const eliminarPlantilla = (id: string) => consulta(supabase.from('plantillas').delete().eq('id', id).select('id').single());
