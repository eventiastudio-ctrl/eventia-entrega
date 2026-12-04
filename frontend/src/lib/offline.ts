// Modo sin conexión (06; RF12, RF23; D56): reglas puras de la validación local, la cola y la
// sincronización. El almacenamiento está en almacen.ts. El servidor decide al sincronizar.
import type { RespuestaEscaneo } from './acceso';
import { sesionDe, type Sesion } from './sesiones';

// Una persona de la lista descargada antes de quedarse sin internet.
export type FilaPrecarga = {
  codigo: string;
  perfil_id: string;
  nombre: string;
  correo: string;
  inscrito: boolean;
  revocada: boolean;
  /** Evento sin sesiones: ya tiene su única asistencia. */
  ya_asistio: boolean;
  /** D77: ids de las sesiones a las que ya asistió (vacío sin sesiones o en precargas viejas). */
  asistio_sesiones?: string[];
};

// Todo lo que se descarga del evento para poder trabajar sin conexión.
export type Precarga = {
  evento_id: string;
  descargado_en: string;
  evento: {
    id: string;
    nombre: string;
    inicia_en: string;
    termina_en: string;
    expira_en: string;
    aforo_maximo: number | null;
    requiere_inscripcion: boolean;
    permite_excepcional: boolean;
    capacidad_disponible: number | null;
    inscritos_confirmados: number;
    excepcionales: number;
    /** D77: sesiones diarias; ausente o vacío = una sola ventana. */
    sesiones?: Sesion[];
  };
  filas: FilaPrecarga[];
};

// En qué punto va un registro guardado en el dispositivo.
export type EstadoLocal = 'pendiente' | 'sincronizando' | 'sincronizada' | 'en_revision' | 'rechazada';

// Un registro de asistencia hecho sin conexión, en espera de enviarse al servidor.
export type ElementoCola = {
  id_cliente: string;
  evento_id: string;
  evento_nombre?: string;
  registrado_por: string;
  codigo?: string;
  perfil_id?: string;
  nombre?: string | null;
  tipo: 'inscrito' | 'excepcional';
  metodo: 'qr' | 'manual';
  motivo?: string;
  escaneado_en: string;
  estado_local: EstadoLocal;
  intentos: number;
  proximo_intento?: number;
  motivo_resultado?: string;
  detalle?: string | null;
};

// Lo que el servidor contesta por cada registro enviado.
export type ResultadoSync = {
  id_cliente: string;
  resultado: 'OK' | 'DUPLICADO' | 'CONFLICTO' | 'RECHAZADO';
  motivo?: string;
  detalle?: string | null;
  perfil_nombre?: string | null;
};

// La respuesta del escaneo, más si es "provisional" (no hay certeza porque la persona no estaba en la lista descargada).
export type RespuestaLocal = RespuestaEscaneo & { provisional: boolean; perfil_id?: string };

// Un registro cuenta como válido mientras no esté rechazado ni en revisión.
const cuenta = (e: ElementoCola) => e.estado_local !== 'rechazada' && e.estado_local !== 'en_revision';

/** D77: la sesión que admite accesos a esa hora, o null (sin sesiones o ninguna abierta). */
export const sesionActual = (p: Precarga, en = Date.now()): Sesion | null => sesionDe(p.evento.sesiones ?? [], en);

const tieneSesiones = (p: Precarga) => (p.evento.sesiones?.length ?? 0) > 0;

/** ¿Ya asistió en la sesión de ahora (o, sin sesiones, en el evento)? */
export function yaAsistioAhora(p: Precarga, f: FilaPrecarga, ahora = Date.now()): boolean {
  if (!tieneSesiones(p)) return f.ya_asistio;
  const s = sesionActual(p, ahora);
  return s !== null && (f.asistio_sesiones ?? []).includes(s.id);
}

/** Capacidad para excepcionales sin conexión (RN-55): la de la precarga menos lo encolado después. */
export function capacidadLocal(p: Precarga, cola: ElementoCola[]): number | null {
  const base = p.evento.capacidad_disponible;
  // Sin límite de aforo, no hay nada que calcular.
  if (base === null) return null;
  const desde = Date.parse(p.descargado_en);
  // Cuenta las excepcionales registradas aquí después de descargar la lista.
  const nuevas = cola.filter(
    (e) => e.evento_id === p.evento_id && e.tipo === 'excepcional' && cuenta(e) && Date.parse(e.escaneado_en) > desde,
  ).length;
  // Nunca baja de 0.
  return Math.max(base - nuevas, 0);
}

/** 06 §Validación local con D56 (código fuera de la precarga: provisional). */
// Decide, sin internet, qué responder al escanear a alguien (se identifica por código QR o por perfil).
export function validarLocal(
  p: Precarga,
  cola: ElementoCola[],
  quien: { codigo?: string; perfil_id?: string },
  ahora = Date.now(),
): RespuestaLocal {
  // D77: con sesiones solo hay acceso dentro de una sesión (el servidor lo revalida con la hora del escaneo).
  if (tieneSesiones(p) && sesionActual(p, ahora) === null) {
    return { resultado: 'EVENTO_NO_ACTIVO', provisional: false };
  }
  const idSesion = tieneSesiones(p) ? sesionActual(p, ahora)?.id : undefined;
  // Busca a la persona en la lista descargada.
  const fila = p.filas.find((f) => (quien.codigo ? f.codigo === quien.codigo : f.perfil_id === quien.perfil_id));
  // Busca si ya la registraron en este dispositivo (y, si hay sesiones, en la misma sesión).
  const enCola = cola.find(
    (e) =>
      e.evento_id === p.evento_id &&
      cuenta(e) &&
      (idSesion === undefined || sesionActual(p, Date.parse(e.escaneado_en))?.id === idSesion) &&
      ((quien.codigo !== undefined && e.codigo === quien.codigo) ||
        (fila !== undefined && e.perfil_id === fila.perfil_id) ||
        (quien.perfil_id !== undefined && e.perfil_id === quien.perfil_id)),
  );
  const base = { perfil_nombre: fila?.nombre ?? null, perfil_correo: fila?.correo ?? null, perfil_id: fila?.perfil_id };
  // Los casos se revisan en orden; el primero que aplique es la respuesta.
  if (fila?.revocada) return { ...base, resultado: 'CREDENCIAL_REVOCADA', provisional: false };
  if (enCola) return { ...base, resultado: 'YA_REGISTRADO', registrado_en: enCola.escaneado_en, provisional: false };
  if (fila && yaAsistioAhora(p, fila, ahora)) return { ...base, resultado: 'YA_REGISTRADO', registrado_en: null, provisional: false };
  // Si el evento no pide inscripción, pasa; es "provisional" si ni siquiera estaba en la lista.
  if (!p.evento.requiere_inscripcion) return { ...base, resultado: 'OK', tipo_registro: 'inscrito', provisional: !fila };
  if (fila?.inscrito) return { ...base, resultado: 'OK', tipo_registro: 'inscrito', provisional: false };
  // No está inscrita: solo puede entrar como excepcional si el evento lo permite y queda lugar.
  const cap = capacidadLocal(p, cola);
  return {
    ...base,
    resultado: 'SIN_INSCRIPCION',
    puede_excepcional: p.evento.permite_excepcional && (cap === null || cap > 0),
    provisional: !fila,
  };
}

// ¿Ya pasó la fecha hasta la que se puede usar la lista descargada?
export const vencida = (p: Precarga, ahora = Date.now()) => ahora > Date.parse(p.evento.expira_en);

// Máximo de registros que se envían juntos en cada intento.
export const TAMANO_LOTE = 50;

/** Lo que se manda ahora: del usuario, pendiente (o a medias), con su reintento vencido. */
export function loteParaEnviar(cola: ElementoCola[], uid: string, ahora = Date.now()): ElementoCola[] {
  return cola
    .filter(
      (e) =>
        e.registrado_por === uid &&
        (e.estado_local === 'pendiente' || e.estado_local === 'sincronizando') &&
        (e.proximo_intento ?? 0) <= ahora,
    )
    // Los más viejos primero.
    .sort((a, b) => Date.parse(a.escaneado_en) - Date.parse(b.escaneado_en))
    .slice(0, TAMANO_LOTE);
}

// Qué estado local le toca a un registro según lo que contestó el servidor.
const ESTADO: Record<ResultadoSync['resultado'], EstadoLocal> = {
  OK: 'sincronizada',
  DUPLICADO: 'sincronizada',
  CONFLICTO: 'en_revision',
  RECHAZADO: 'rechazada',
};

// Actualiza un registro con la respuesta del servidor.
export function aplicarResultado(e: ElementoCola, r: ResultadoSync): ElementoCola {
  return {
    ...e,
    estado_local: ESTADO[r.resultado],
    motivo_resultado: r.motivo,
    detalle: r.detalle ?? null,
    // Si el registro no tenía nombre, usa el que mandó el servidor.
    nombre: e.nombre ?? r.perfil_nombre ?? null,
    // Ya no hay reintento pendiente.
    proximo_intento: undefined,
  };
}

export type Resumen = { sincronizadas: number; enRevision: number; rechazadas: number };

// Cuenta cuántos registros terminaron en cada categoría. Un duplicado se considera sincronizado.
export function resumenSincronizacion(rs: ResultadoSync[]): Resumen {
  return {
    sincronizadas: rs.filter((r) => r.resultado === 'OK' || r.resultado === 'DUPLICADO').length,
    enRevision: rs.filter((r) => r.resultado === 'CONFLICTO').length,
    rechazadas: rs.filter((r) => r.resultado === 'RECHAZADO').length,
  };
}

// Pone la palabra en singular si es 1 y en plural en cualquier otro caso.
const plural = (n: number, uno: string, varios: string) => `${n} ${n === 1 ? uno : varios}`;
export const textoResumen = (r: Resumen) =>
  `${plural(r.sincronizadas, 'sincronizada', 'sincronizadas')}, ${r.enRevision} en revisión, ${plural(r.rechazadas, 'rechazada', 'rechazadas')}.`;

// Tiempos de espera (en milisegundos) entre reintentos: cada fallo espera más que el anterior.
const ESPERAS = [5_000, 15_000, 45_000, 120_000, 300_000];
/** Backoff de 06 tras `intentos` fallos de red: 5 s, 15 s, 45 s, 2 min, 5 min y luego 10 min. */
export const esperaReintento = (intentos: number) => ESPERAS[intentos - 1] ?? 600_000;

// Mensajes en lenguaje claro para cada motivo con el que el servidor puede rechazar un registro.
const MOTIVOS: Record<string, string> = {
  YA_REGISTRADO: 'Otro dispositivo lo registró antes',
  INSCRIPCION_CANCELADA: 'Su inscripción está cancelada',
  CREDENCIAL_REVOCADA: 'Su credencial fue revocada o reemplazada',
  SIN_CAPACIDAD: 'La excepcional supera el aforo',
  EVENTO_NO_ACTIVO: 'Fuera de horario o el evento ya no está activo',
  QR_INVALIDO: 'El código no existe',
  NO_AUTORIZADO: 'Ya no tienes acceso a este evento',
  MOTIVO_REQUERIDO: 'La excepcional no tenía motivo',
  DATOS_INCOMPLETOS: 'Datos incompletos',
};
// Si el motivo no está en la lista, se muestra tal cual.
export const textoMotivo = (m: string) => MOTIVOS[m] ?? m;
