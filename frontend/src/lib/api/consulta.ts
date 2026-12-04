// Desenvuelve el resultado de una consulta de Supabase (`select`, `insert`, …): devuelve `data` o lanza el error.
// El tipo toma solo la rama de éxito de la unión de Supabase, así `data` no queda como `| null` (igual que
// cuando se comprobaba `if (error) throw error` a mano).
// Forma mínima que tiene cualquier respuesta de Supabase: los datos y, si algo falló, un error.
type Resultado = { data: unknown; error: { message: string } | null };

export async function consulta<R extends Resultado>(pendiente: PromiseLike<R>): Promise<Extract<R, { error: null }>['data']> {
  // Espera a que la consulta termine.
  const r = await pendiente;
  // Si Supabase respondió con error, lo lanza para que lo atrape quien llamó a esta función.
  if (r.error) throw r.error;
  // Si no hubo error, devuelve los datos. El "as" le dice a TypeScript que aquí ya no pueden ser null.
  return r.data as Extract<R, { error: null }>['data'];
}

/** Cuenta de una consulta `select(…, { count: 'exact', head: true })`; lanza el error de Supabase si falla. */
export async function contar(pendiente: PromiseLike<{ count: number | null; error: { message: string } | null }>): Promise<number> {
  const r = await pendiente;
  if (r.error) throw r.error;
  // Si por alguna razón no llegó el conteo, se toma como 0.
  return r.count ?? 0;
}

/** Como `consulta`, pero también devuelve el total (`select(…, { count: 'exact' })`) para listas con tope. */
export async function conTotal<T>(pendiente: PromiseLike<{ data: T[] | null; count: number | null; error: { message: string } | null }>): Promise<{ filas: T[]; total: number }> {
  const r = await pendiente;
  if (r.error) throw r.error;
  // Si no llegaron filas, usa una lista vacía.
  const filas = r.data ?? [];
  // El total es el conteo completo de la base (puede ser mayor que las filas
  // traídas si la lista tiene tope); si no llegó, se usa la cantidad de filas.
  return { filas, total: r.count ?? filas.length };
}
