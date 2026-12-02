/// <reference types="vite/client" />
/// <reference types="vite-plugin-pwa/client" />

declare const __VERSION_APP__: string;

interface ImportMetaEnv {
  readonly VITE_SUPABASE_URL: string;
  readonly VITE_SUPABASE_ANON_KEY: string;
  /** Correo del aviso de privacidad para pedir la eliminación de la cuenta (D65). Opcional. */
  readonly VITE_CORREO_CONTACTO?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
