import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { urlSupabase } from "./redLocal";

// Solo anon key + JWT del usuario. Nunca service_role en el cliente (CONTRIBUTING.md regla 7).
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!url || !anonKey) {
  throw new Error(
    "Faltan VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY. Copia .env.example a .env.local.",
  );
}

export const supabase = createClient<Database>(
  urlSupabase(url, typeof window === "undefined" ? undefined : window.location),
  anonKey,
  {
    auth: { persistSession: true, autoRefreshToken: true },
  },
);
