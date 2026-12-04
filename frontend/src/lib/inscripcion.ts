// P6/P7, P8, P9, P18 · Inscripción (RF07, RF08, RF22; RN-30…36, D53, D54). La BD decide
// (inscribirse, cancelar_inscripcion); esto decide qué botón ofrecer y qué avisar antes.
import { normalizar } from './catalogo';
import { diaMeridaIso } from './fechas';

// Cuántos lugares quedan. Si el evento no tiene aforo (null), no hay límite y devolvemos null.
// Math.max(0, ...) evita mostrar números negativos si hubiera más inscritos que aforo.
export function cuposLibres(aforo: number | null, inscritos: number): number | null {
  return aforo === null ? null : Math.max(0, aforo - inscritos);
}

// Solo los datos del evento que necesitamos para decidir qué botón mostrar.
type EventoInscribible = {
  estado: string;
  es_agrupador: boolean;
  requiere_inscripcion: boolean;
  inicia_en: string;
  termina_en: string;
  aforo_maximo: number | null;
  inscritos: number;
};

// Todos los botones o avisos posibles en la pantalla de un evento.
export type AccionInscripcion =
  | 'ninguna' // agrupador: se inscribe por actividad
  | 'libre' // entrada libre, sin inscripción
  | 'cerrada'
  | 'en-curso' // ya empezó y no estoy inscrito: la inscripción ordinaria cerró (D75)
  | 'iniciar-sesion'
  | 'inscribirme'
  | 'cancelar'
  | 'inscrito' // inscrito y ya empezó: no se cancela (D54)
  | 'sin-cupo'
  | 'evento-lleno';

/**
 * `padre`: aforo general del raíz (RN-33) y si yo ya cuento en él (inscrito en otra actividad).
 * El estado propio va antes que el cupo: quien está inscrito siempre ve su inscripción.
 *
 * Esta función solo decide qué botón mostrar; la seguridad real vive en la base de datos.
 * Las condiciones se revisan en orden y la primera que se cumple gana (por eso hay tantos `return`).
 * `ahora` es un parámetro para poder probar la función con cualquier fecha.
 */
export function accionInscripcion(
  e: EventoInscribible,
  ctx: {
    sesion: boolean;
    miEstado: string | null;
    padre: { aforo_maximo: number | null; inscritos: number; yoCuento: boolean } | null;
  },
  ahora = Date.now(),
): AccionInscripcion {
  // Un evento agrupador (con actividades dentro) no se inscribe directo.
  if (e.es_agrupador) return 'ninguna';
  // Si no pide inscripción, la entrada es libre.
  if (!e.requiere_inscripcion) return 'libre';
  // Si ya estoy inscrito: puedo cancelar solo si el evento aún no empieza.
  if (ctx.miEstado === 'confirmada') return Date.parse(e.inicia_en) > ahora ? 'cancelar' : 'inscrito';
  // Evento no publicado o ya terminado: inscripción cerrada.
  if (e.estado !== 'publicado' || Date.parse(e.termina_en) <= ahora) return 'cerrada';
  if (Date.parse(e.inicia_en) <= ahora) return 'en-curso'; // RN-31, D75
  // Para inscribirse hay que tener sesión iniciada.
  if (!ctx.sesion) return 'iniciar-sesion';
  // Sin lugares en esta actividad.
  if (cuposLibres(e.aforo_maximo, e.inscritos) === 0) return 'sin-cupo';
  // Si el evento general ya está lleno y yo no cuento en él, tampoco puedo entrar.
  const p = ctx.padre;
  if (p && !p.yoCuento && cuposLibres(p.aforo_maximo, p.inscritos) === 0) return 'evento-lleno';
  // Si pasó todos los filtros, sí me puedo inscribir.
  return 'inscribirme';
}

// Datos de una inscripción mía, tal como llegan de la base de datos.
export type MiInscripcion = {
  evento_id: string;
  nombre: string;
  inicia_en: string;
  termina_en: string;
  estado: string;
  evento_estado: string;
};

/**
 * D53: la inscripción confirmada (en un evento no cancelado) que se traslapa, o null.
 *
 * Sirve para avisar antes de inscribirme si ya tengo otro evento a la misma hora.
 * Dos horarios se traslapan cuando el primero empieza antes de que termine el segundo
 * y el segundo empieza antes de que termine el primero.
 */
export function traslapeCon<T extends MiInscripcion>(
  e: { id: string; inicia_en: string; termina_en: string },
  mias: T[],
): T | null {
  const ini = Date.parse(e.inicia_en);
  const fin = Date.parse(e.termina_en);
  return (
    mias.find(
      (m) =>
        m.evento_id !== e.id && // no comparar el evento contra sí mismo
        m.estado === 'confirmada' && // solo cuentan las inscripciones vigentes
        m.evento_estado !== 'cancelado' && // un evento cancelado ya no estorba
        Date.parse(m.inicia_en) < fin &&
        ini < Date.parse(m.termina_en),
    ) ?? null
  );
}

// Solo los datos del evento que necesitan estas dos funciones.
type EventoDeInscripcion = { estado: string; inicia_en: string; termina_en: string };

export type EstadoMiInscripcion = 'confirmada' | 'cancelada' | 'evento-cancelado' | 'finalizada';

// Estado que se le muestra al usuario en "Mis inscripciones". El orden importa:
// primero si yo cancelé, luego si cancelaron el evento, luego si ya terminó.
export function estadoMiInscripcion(estado: string, e: EventoDeInscripcion, ahora = Date.now()): EstadoMiInscripcion {
  if (estado === 'cancelada') return 'cancelada';
  if (e.estado === 'cancelado') return 'evento-cancelado';
  if (Date.parse(e.termina_en) <= ahora) return 'finalizada';
  return 'confirmada';
}

// Decide si se muestra el botón "Cancelar inscripción". Debe cumplir las tres condiciones:
// la inscripción sigue confirmada, el evento no está cancelado y todavía no ha empezado (D54).
// Ojo: ocultar el botón es solo comodidad; la base de datos vuelve a validar al cancelar.
export function puedeCancelar(estado: string, e: EventoDeInscripcion, ahora = Date.now()): boolean {
  return estado === 'confirmada' && e.estado !== 'cancelado' && Date.parse(e.inicia_en) > ahora;
}

// ----- Calendario (P9) ------------------------------------------------------------------
/** '2026-11-26T03:00:00Z' → '2026-11-25' (día en Mérida). */
export const diaDe = (iso: string | number | Date) => diaMeridaIso(iso);

// Agrupa los eventos por día (en hora de Mérida) para armar el calendario.
// Primero los ordena por hora de inicio; se copia la lista ([...items]) para no alterar la original.
export function agruparPorDia<T extends { inicia_en: string }>(items: T[]): Map<string, T[]> {
  const mapa = new Map<string, T[]>();
  for (const x of [...items].sort((a, b) => Date.parse(a.inicia_en) - Date.parse(b.inicia_en))) {
    const d = diaDe(x.inicia_en);
    mapa.set(d, [...(mapa.get(d) ?? []), x]);
  }
  return mapa;
}

/** Fechas 'AAAA-MM-DD' de la vista: el día, o la semana de lunes a domingo que lo contiene. */
export function diasDeVista(vista: 'dia' | 'semana', dia: string): string[] {
  if (vista === 'dia') return [dia];
  const base = new Date(`${dia}T00:00:00Z`);
  // getUTCDay() cuenta domingo=0; el "+ 6 % 7" lo convierte para que el lunes sea 0 y se pueda restar hasta el lunes.
  const lunes = new Date(base.getTime() - ((base.getUTCDay() + 6) % 7) * 86_400_000);
  // 86_400_000 = milisegundos en un día. Se generan los 7 días a partir del lunes.
  return Array.from({ length: 7 }, (_, i) => new Date(lunes.getTime() + i * 86_400_000).toISOString().slice(0, 10));
}

/** Suma días a una fecha 'AAAA-MM-DD'. */
export function sumarDias(dia: string, n: number): string {
  return new Date(Date.parse(`${dia}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

// ----- Lista de inscritos (P18) -----------------------------------------------------------
// Busca por nombre o correo. `normalizar` quita acentos y mayúsculas para que "José" y "jose" coincidan.
// Si el texto está vacío, devuelve la lista completa.
export function buscarInscritos<T extends { nombre: string; correo: string }>(lista: T[], texto: string): T[] {
  const q = normalizar(texto);
  if (!q) return lista;
  return lista.filter((x) => normalizar(x.nombre).includes(q) || normalizar(x.correo).includes(q));
}
