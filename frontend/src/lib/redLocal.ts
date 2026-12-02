// Probar desde el teléfono en la red local (10 §Probar desde el teléfono).
// Con Supabase local, VITE_SUPABASE_URL es 127.0.0.1:54321; en otro dispositivo esa dirección es
// el propio dispositivo. Entonces el cliente le habla al mismo servidor de Vite que sirvió la app,
// y Vite reenvía /auth, /rest, /storage y /functions a Supabase (vite.config.ts, PROXY_SUPABASE).
// Con Supabase en la nube la URL nunca cambia.
const LOOPBACK = new Set(["localhost", "127.0.0.1", "[::1]", "::1"]);

export function urlSupabase(
  configurada: string,
  ubicacion?: { hostname: string; origin: string },
): string {
  if (!ubicacion) return configurada;
  const destino = new URL(configurada).hostname;
  if (!LOOPBACK.has(destino) || LOOPBACK.has(ubicacion.hostname))
    return configurada;
  return ubicacion.origin;
}
