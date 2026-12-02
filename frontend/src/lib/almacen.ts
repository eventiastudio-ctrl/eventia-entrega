// IndexedDB del modo sin conexión (06 §Almacenamiento; RNF11, RNF16, RNF17). Una base
// «eventia» con cuatro almacenes. La cola sobrevive al cierre de la app y de la sesión (lleva
// registrado_por y solo la sincroniza quien escaneó); la precarga y la credencial se borran
// al cerrar sesión, al vencer o al perder el rol.
import { openDB, type DBSchema, type IDBPDatabase } from 'idb';
import { vencida, type ElementoCola, type Precarga } from './offline';

export type CredencialLocal = { perfil_id: string; codigo: string; nombre: string; estado: string; cacheado_en: string };
/** Error en espera de enviarse a `errores_cliente` (RNF21). Ya sin datos personales. */
export type ErrorLocal = { ruta: string; mensaje: string; version_app: string; navegador: string; origen: 'app' | 'sincronizacion' };

export type EstadoSync = {
  evento_id: string;
  ultima_precarga?: string;
  ultima_sincronizacion?: string;
  ultimo_error?: string | null;
};

interface Esquema extends DBSchema {
  credencial: { key: string; value: CredencialLocal };
  snapshot_actividad: { key: string; value: Precarga };
  cola_asistencias: { key: string; value: ElementoCola; indexes: { evento_id: string } };
  estado_sync: { key: string; value: EstadoSync };
  errores: { key: number; value: ErrorLocal };
}

let base: Promise<IDBPDatabase<Esquema>> | null = null;
function abrir() {
  // Versión 2 (paso 13): almacén `errores` (RNF21), sin tocar los de la versión 1.
  base ??= openDB<Esquema>('eventia', 2, {
    upgrade(db, anterior) {
      if (anterior < 1) {
        db.createObjectStore('credencial', { keyPath: 'perfil_id' });
        db.createObjectStore('snapshot_actividad', { keyPath: 'evento_id' });
        db.createObjectStore('cola_asistencias', { keyPath: 'id_cliente' }).createIndex('evento_id', 'evento_id');
        db.createObjectStore('estado_sync', { keyPath: 'evento_id' });
      }
      if (anterior < 2) db.createObjectStore('errores', { autoIncrement: true });
    },
  });
  return base;
}

// Credencial propia (P10 sin conexión)
export const guardarCredencial = async (c: CredencialLocal) => (await abrir()).put('credencial', c);
export const leerCredencial = async (uid: string) => (await abrir()).get('credencial', uid);

// Precarga (RF23)
export const guardarPrecarga = async (p: Precarga) => (await abrir()).put('snapshot_actividad', p);
export const leerPrecarga = async (eventoId: string) => (await abrir()).get('snapshot_actividad', eventoId);
export const borrarPrecarga = async (eventoId: string) => (await abrir()).delete('snapshot_actividad', eventoId);

/** Tras un OK en línea, la precarga ya sabe que esa persona entró. */
export async function marcarAsistio(eventoId: string, perfilId: string, sesionId?: string | null) {
  const db = await abrir();
  const p = await db.get('snapshot_actividad', eventoId);
  if (!p) return;
  const fila = p.filas.find((f) => f.perfil_id === perfilId);
  if (!fila) return;
  if (sesionId) {
    // D77: la asistencia es de esa sesión, no del evento entero.
    const ya = fila.asistio_sesiones ?? [];
    if (ya.includes(sesionId)) return;
    fila.asistio_sesiones = [...ya, sesionId];
    await db.put('snapshot_actividad', p);
  } else if (!fila.ya_asistio) {
    fila.ya_asistio = true;
    await db.put('snapshot_actividad', p);
  }
}

/** RNF16 (c): al abrir la app se borran las precargas vencidas. Devuelve cuántas. */
export async function purgarVencidas(ahora = Date.now()) {
  const db = await abrir();
  const todas = await db.getAll('snapshot_actividad');
  const viejas = todas.filter((p) => vencida(p, ahora));
  await Promise.all(viejas.map((p) => db.delete('snapshot_actividad', p.evento_id)));
  return viejas.length;
}

// Cola (RNF17)
export const encolar = async (e: ElementoCola) => (await abrir()).put('cola_asistencias', e);
export const leerCola = async () => (await abrir()).getAll('cola_asistencias');
export async function guardarEnCola(elementos: ElementoCola[]) {
  const tx = (await abrir()).transaction('cola_asistencias', 'readwrite');
  await Promise.all([...elementos.map((e) => tx.store.put(e)), tx.done]);
}
export const quitarDeCola = async (idCliente: string) => (await abrir()).delete('cola_asistencias', idCliente);

// Estado visible (RNF20)
export const leerEstadoSync = async (eventoId: string) => (await abrir()).get('estado_sync', eventoId);
export async function actualizarEstadoSync(eventoId: string, cambios: Partial<EstadoSync>) {
  const db = await abrir();
  const actual = (await db.get('estado_sync', eventoId)) ?? { evento_id: eventoId };
  await db.put('estado_sync', { ...actual, ...cambios, evento_id: eventoId });
}

/** RNF16 (a): al cerrar sesión se borran precargas, credencial y estado. La cola se queda. */
export async function borrarDatosLocales() {
  const db = await abrir();
  await Promise.all([db.clear('credencial'), db.clear('snapshot_actividad'), db.clear('estado_sync')]);
}

// Errores pendientes de enviar (RNF21). Se guardan como mucho 50: si no hay red por mucho
// tiempo, los más viejos se descartan.
const MAX_ERRORES = 50;
export async function guardarError(e: ErrorLocal) {
  const db = await abrir();
  const tx = db.transaction('errores', 'readwrite');
  await tx.store.add(e);
  const llaves = await tx.store.getAllKeys();
  await Promise.all(llaves.slice(0, Math.max(0, llaves.length - MAX_ERRORES)).map((k) => tx.store.delete(k)));
  await tx.done;
}
export async function leerErrores(limite = 20): Promise<{ llave: number; error: ErrorLocal }[]> {
  const db = await abrir();
  const [llaves, valores] = await Promise.all([db.getAllKeys('errores', null, limite), db.getAll('errores', null, limite)]);
  return llaves.flatMap((llave, i) => (valores[i] ? [{ llave, error: valores[i] }] : []));
}
export async function quitarErrores(llaves: number[]) {
  const tx = (await abrir()).transaction('errores', 'readwrite');
  await Promise.all([...llaves.map((k) => tx.store.delete(k)), tx.done]);
}
