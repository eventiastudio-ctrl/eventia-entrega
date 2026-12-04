// Capa de datos: punto único para llamar RPC (CONTRIBUTING.md regla 2: operaciones de negocio solo por RPC).
// Las pantallas ya no repiten `const { data, error } = await supabase.rpc(...); if (error) throw error;`:
// aquí se desenvuelve y, ante error, se lanza el original (la UI lo traduce con `traducirError`).
import { supabase } from '../supabase';
import type { Database } from '../database.types';

// Una RPC es una función que vive en la base de datos. Esto saca la lista de las que existen.
type Funciones = Database['public']['Functions'];
export type NombreRpc = keyof Funciones;

/**
 * Parámetros que la BD acepta nulos pero `supabase gen types` marca como no nulos (Postgres no distingue
 * `uuid` de `uuid null` en la firma). Se declaran aquí, una vez, en lugar de castear en cada pantalla.
 */
type ArgsNulos = {
  /** Nulo: la BD usa la plantilla activa del evento o de su raíz, o el diseño de Eventia (RN-60b). */
  emitir_constancias: { p_plantilla_id: string | null };
};
// Los datos que necesita cada función; corrige los que sí pueden ir vacíos.
export type ArgsRpc<N extends NombreRpc> = N extends keyof ArgsNulos
  ? Omit<Funciones[N]['Args'], keyof ArgsNulos[N]> & ArgsNulos[N]
  : Funciones[N]['Args'];
// Lo que devuelve cada función.
export type ResultadoRpc<N extends NombreRpc> = Funciones[N]['Returns'];

/** Llama una función de la BD y devuelve su resultado; lanza el error de Supabase si falla. */
export async function rpc<N extends NombreRpc>(
  nombre: N,
  ...args: ArgsRpc<N> extends Record<PropertyKey, never> ? [] : [args: ArgsRpc<N>]
): Promise<ResultadoRpc<N>> {
  const { data, error } = await supabase.rpc(nombre, ...(args as [never]));
  if (error) throw error;
  return data as ResultadoRpc<N>;
}
