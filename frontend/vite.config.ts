import react from "@vitejs/plugin-react";
import { VitePWA } from "vite-plugin-pwa";
import { readFileSync } from "node:fs";
import { loadEnv } from "vite";
import { defineConfig } from "vitest/config";

const { version } = JSON.parse(
  readFileSync(new URL("./package.json", import.meta.url), "utf8"),
) as { version: string };

// PWA (06, paso 9): el Service Worker precachea la app (incluido el lector de QR en
// WebAssembly) para abrirla sin conexión. Los datos van en IndexedDB, no en la caché HTTP:
// las llamadas a Supabase nunca se cachean.
// Probar desde el teléfono (10): Vite reenvía a Supabase local estas rutas, así el teléfono solo
// necesita llegar al puerto de Vite. src/lib/redLocal.ts decide cuándo usarlas.
const RUTAS_SUPABASE = ["/auth/v1", "/rest/v1", "/storage/v1", "/functions/v1"];

export default defineConfig(({ mode }) => {
  const destino =
    loadEnv(mode, process.cwd(), "VITE_").VITE_SUPABASE_URL ??
    "http://127.0.0.1:54321";
  const proxy = Object.fromEntries(
    RUTAS_SUPABASE.map((r) => [r, { target: destino, changeOrigin: true }]),
  );
  return {
    // RNF21: la versión va en cada error registrado.
    define: { __VERSION_APP__: JSON.stringify(version) },
    plugins: [
      react(),
      VitePWA({
        registerType: "autoUpdate",
        injectRegister: false,
        includeAssets: ["logo-visor.svg"],
        manifest: {
          name: "Eventia",
          short_name: "Eventia",
          description: "Eventos, inscripciones, gafete QR y control de acceso.",
          lang: "es-MX",
          start_url: "/",
          scope: "/",
          display: "standalone",
          background_color: "#ece6f6",
          theme_color: "#ece6f6",
          icons: [
            {
              src: "/logo-visor.svg",
              sizes: "any",
              type: "image/svg+xml",
              purpose: "any",
            },
          ],
        },
        workbox: {
          globPatterns: ["**/*.{js,css,html,svg,woff2,wasm}"],
          maximumFileSizeToCacheInBytes: 3 * 1024 * 1024,
          navigateFallback: "/index.html",
          // Un PDF de Storage abierto en otra pestaña (vía el proxy local) no es una pantalla de la app.
          navigateFallbackDenylist: RUTAS_SUPABASE.map(
            (r) => new RegExp(`^${r}/`),
          ),
          cleanupOutdatedCaches: true,
        },
        devOptions: { enabled: false },
      }),
    ],
    // host: true escucha en la red local (el teléfono entra con http://<IP de la PC>:5173).
    server: { port: 5173, strictPort: true, host: true, proxy },
    preview: { host: true, proxy },
    test: {
      include: ["src/**/*.test.{ts,tsx}"],
      environment: "node",
      // Un clon limpio (o CI) no tiene .env.local: las pruebas no deben depender de él.
      env: {
        VITE_SUPABASE_URL: "http://127.0.0.1:54321",
        VITE_SUPABASE_ANON_KEY: "llave-de-prueba",
      },
    },
  };
});
