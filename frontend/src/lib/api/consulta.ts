// Desenvuelve el resultado de una consulta de Supabase (`select`, `insert`, …): devuelve `data` o lanza el error.
// El tipo toma solo la rama de éxito de la unión de Supabase, así `data` no queda como `| null` (igual que
// cuando se comprobaba `if (error) throw error` a mano).
type Resultado = { data: unknown; error: { message: string } | null };

export async function consulta<R extends Resultado>(pendiente: PromiseLike<R>): Promise<Extract<R, { error: null }>['data']> {
  const r = await pendiente;
  if (r.error) throw r.error;
  return r.data as Extract<R, { error: null }>['data'];
}

/** Cuenta de una consulta `select(…, { count: 'exact', head: true })`; lanza el error de Supabase si falla. */
export async function contar(pendiente: PromiseLike<{ count: number | null; error: { message: string } | null }>): Promise<number> {
  const r = await pendiente;
  if (r.error) throw r.error;
  return r.count ?? 0;
}

/** Como `consulta`, pero también devuelve el total (`select(…, { count: 'exact' })`) para listas con tope. */
export async function conTotal<T>(pendiente: PromiseLike<{ data: T[] | null; count: number | null; error: { message: string } | null }>): Promise<{ filas: T[]; total: number }> {
  const r = await pendiente;
  if (r.error) throw r.error;
  const filas = r.data ?? [];
  return { filas, total: r.count ?? filas.length };
}
