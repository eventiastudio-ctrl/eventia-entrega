// Sincronización de la cola (06 §Sincronización; RF12, RF30). Manda lotes de hasta 50 a
// sincronizar_asistencias, en orden de escaneo. Un corte de red no cambia nada salvo el
// próximo intento (backoff); el servidor es idempotente por id_cliente (O6).
import { actualizarEstadoSync, borrarPrecarga, guardarEnCola, leerCola } from './almacen';
import { codigoDeError, traducirError } from './errores';
import { registrarError } from './registroErrores';
import {
  aplicarResultado,
  esperaReintento,
  loteParaEnviar,
  resumenSincronizacion,
  type ElementoCola,
  type Resumen,
  type ResultadoSync,
} from './offline';
import { rpc } from './api/rpc';

// Aviso interno para que las pantallas sepan que la cola cambió y se actualicen.
export const EVENTO_COLA = 'eventia-cola';
export const avisarCola = () => window.dispatchEvent(new Event(EVENTO_COLA));

// Deja solo los datos que el servidor necesita de cada registro (omite los campos vacíos).
const aElemento = (e: ElementoCola) => ({
  id_cliente: e.id_cliente,
  evento_id: e.evento_id,
  ...(e.codigo ? { codigo: e.codigo } : {}),
  ...(e.perfil_id ? { perfil_id: e.perfil_id } : {}),
  tipo: e.tipo,
  metodo: e.metodo,
  ...(e.motivo ? { motivo: e.motivo } : {}),
  escaneado_en: e.escaneado_en,
});

export type Sincronizacion = { resumen: Resumen; error: string | null; enviadas: number };

// Guarda la sincronización que está corriendo, para no lanzar dos al mismo tiempo.
let enCurso: Promise<Sincronizacion> | null = null;

/** Sincroniza todo lo pendiente del usuario. Si ya hay una en curso, devuelve esa. */
export function sincronizar(uid: string): Promise<Sincronizacion> {
  enCurso ??= ejecutar(uid).finally(() => {
    enCurso = null;
  });
  return enCurso;
}

async function ejecutar(uid: string): Promise<Sincronizacion> {
  const todos: ResultadoSync[] = [];
  let error: string | null = null;
  // Repite lote tras lote hasta que no quede nada por enviar (o falle la conexión).
  for (;;) {
    const lote = loteParaEnviar(await leerCola(), uid);
    if (lote.length === 0) break;
    // Marca el lote como "en proceso" antes de enviarlo.
    await guardarEnCola(lote.map((e) => ({ ...e, estado_local: 'sincronizando' })));
    avisarCola();
    let data: unknown;
    let fallo: unknown = null;
    try {
      data = await rpc('sincronizar_asistencias', { p_lote: lote.map(aElemento) });
    } catch (e) {
      fallo = e;
    }
    const ahora = new Date().toISOString();
    const eventos = [...new Set(lote.map((e) => e.evento_id))];
    if (fallo || !Array.isArray(data)) {
      // Red o servidor: se reintenta después, sin perder nada (06).
      error = codigoDeError(fallo) ? traducirError(fallo) : 'No se pudo conectar con el servidor.';
      // RNF21 (06 §Registro de errores): sin red no se manda; queda en el dispositivo.
      if (navigator.onLine) void registrarError(fallo, 'sincronizacion');
      // Regresa el lote a "pendiente" y programa el siguiente intento con más espera.
      await guardarEnCola(
        lote.map((e) => ({
          ...e,
          estado_local: 'pendiente',
          intentos: e.intentos + 1,
          proximo_intento: Date.now() + esperaReintento(e.intentos + 1),
        })),
      );
      await Promise.all(eventos.map((ev) => actualizarEstadoSync(ev, { ultimo_error: `${ahora} · ${error}` })));
      break;
    }
    // Si llegó bien, aplica a cada registro lo que el servidor contestó.
    const resultados = data as ResultadoSync[];
    const porId = new Map(resultados.map((r) => [r.id_cliente, r]));
    await guardarEnCola(lote.map((e) => (porId.has(e.id_cliente) ? aplicarResultado(e, porId.get(e.id_cliente)!) : e)));
    // 06: si se retiró el rol, se borra la precarga de ese evento (RNF16 b).
    for (const e of lote) {
      if (porId.get(e.id_cliente)?.motivo === 'NO_AUTORIZADO') await borrarPrecarga(e.evento_id);
    }
    await Promise.all(eventos.map((ev) => actualizarEstadoSync(ev, { ultima_sincronizacion: ahora, ultimo_error: null })));
    todos.push(...resultados);
  }
  avisarCola();
  return { resumen: resumenSincronizacion(todos), error, enviadas: todos.length };
}
