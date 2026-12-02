// Registro de errores del cliente (RNF21; 10 §Observabilidad, 06 §Registro de errores).
// Captura errores no atendidos (window.onerror, unhandledrejection, la pantalla de error del
// router) y los de sincronización; les quita datos personales, los guarda en IndexedDB y los
// manda en lotes a `errores_cliente` cuando hay sesión y conexión. Nunca lanza: si algo falla
// al registrar, se ignora (el registro no debe romper la app).
import {
  guardarError,
  leerErrores,
  quitarErrores,
  type ErrorLocal,
} from "./almacen";
import { supabase } from "./supabase";

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;

/** Ruta sin identificadores, códigos, consulta ni ancla (máx. 200). */
export function normalizarRuta(ruta: string): string {
  return (ruta.split(/[?#]/)[0] ?? "")
    .replace(UUID, ":id")
    .replace(/^\/verificar\/[^/]+/, "/verificar/:folio")
    .replace(/^\/unirse\/[^/]+/, "/unirse/:codigo")
    .slice(0, 200);
}

/** Mensaje sin correos, teléfonos, identificadores ni tokens (máx. 1000). */
export function limpiarMensaje(mensaje: string): string {
  const limpio = mensaje
    .replace(/eyJ[\w-]+\.[\w-]+\.[\w-]+/g, "[token]")
    .replace(/[\w.+-]+@[\w-]+(\.[\w-]+)+/g, "[correo]")
    .replace(UUID, ":id")
    .replace(/\d{7,}/g, "[número]")
    .trim();
  return (limpio || "Error sin mensaje").slice(0, 1000);
}

/** «Chrome 140», «Safari 18 (móvil)»… sin el user agent completo. */
export function describirNavegador(ua: string): string {
  const movil = /Mobile|Android|iPhone|iPad/.test(ua) ? " (móvil)" : "";
  const reglas: [string, RegExp][] = [
    ["Edge", /Edg\/(\d+)/],
    ["Firefox", /Firefox\/(\d+)/],
    ["Samsung Internet", /SamsungBrowser\/(\d+)/],
    ["Chrome", /Chrome\/(\d+)/],
    ["Safari", /Version\/(\d+).*Safari/],
  ];
  for (const [nombre, re] of reglas) {
    const m = ua.match(re);
    if (m) return `${nombre} ${m[1]}${movil}`;
  }
  return "Otro";
}

/** Evita mandar el mismo error en ráfaga (p. ej. dentro de un ciclo de render). */
export class Repetidos {
  private vistos = new Map<string, number>();
  constructor(private ventana: number) {}
  nuevo(clave: string, ahora = Date.now()): boolean {
    const antes = this.vistos.get(clave);
    if (antes !== undefined && ahora - antes < this.ventana) return false;
    this.vistos.set(clave, ahora);
    return true;
  }
}

const repetidos = new Repetidos(60_000);
const textoDe = (e: unknown): string =>
  e instanceof Error
    ? `${e.name}: ${e.message}`
    : typeof e === "string"
      ? e
      : (() => {
          try {
            return JSON.stringify(e) ?? String(e);
          } catch {
            return String(e);
          }
        })();

/** Registra un error (sin lanzar nunca). */
export async function registrarError(
  error: unknown,
  origen: ErrorLocal["origen"] = "app",
) {
  try {
    const e: ErrorLocal = {
      ruta: normalizarRuta(window.location.pathname),
      mensaje: limpiarMensaje(textoDe(error)),
      version_app: __VERSION_APP__,
      navegador: describirNavegador(navigator.userAgent),
      origen,
    };
    if (!repetidos.nuevo(`${e.origen}|${e.ruta}|${e.mensaje}`)) return;
    await guardarError(e);
    void enviarErrores();
  } catch {
    // El registro no debe romper la app.
  }
}

let enviando: Promise<void> | null = null;

/** Manda lo pendiente si hay sesión y conexión; lo enviado se borra del dispositivo. */
export function enviarErrores(): Promise<void> {
  // La limpieza va en .finally de la promesa ya asignada: si el cuerpo terminara sin esperar
  // nada (p. ej. sin red), un finally interno correría antes de la asignación y la dejaría
  // puesta para siempre.
  enviando ??= enviarPendientes().finally(() => {
    enviando = null;
  });
  return enviando;
}

async function enviarPendientes() {
  try {
    if (!navigator.onLine) return;
    const { data } = await supabase.auth.getSession();
    if (!data.session) return;
    for (let i = 0; i < 3; i++) {
      const lote = await leerErrores(20);
      if (lote.length === 0) return;
      const { error } = await supabase
        .from("errores_cliente")
        .insert(lote.map((x) => x.error));
      if (error) return;
      await quitarErrores(lote.map((x) => x.llave));
    }
  } catch {
    // Se reintenta en el próximo evento (conexión, inicio de sesión o nuevo error).
  }
}

/** Instala los manejadores globales (una vez, en main.tsx). */
export function instalarRegistroErrores() {
  window.addEventListener(
    "error",
    (ev) => void registrarError(ev.error ?? ev.message),
  );
  window.addEventListener(
    "unhandledrejection",
    (ev) => void registrarError(ev.reason),
  );
  window.addEventListener("online", () => void enviarErrores());
  supabase.auth.onAuthStateChange((evento) => {
    if (evento === "SIGNED_IN" || evento === "INITIAL_SESSION")
      void enviarErrores();
  });
}
