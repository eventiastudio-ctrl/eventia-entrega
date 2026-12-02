// P6/P7, P8, P9, P18 · Inscripción (RF07, RF08, RF22; RN-30…36, D53, D54). La BD decide
// (inscribirse, cancelar_inscripcion); esto decide qué botón ofrecer y qué avisar antes.
import { normalizar } from './catalogo';
import { diaMeridaIso } from './fechas';

export function cuposLibres(aforo: number | null, inscritos: number): number | null {
  return aforo === null ? null : Math.max(0, aforo - inscritos);
}

type EventoInscribible = {
  estado: string;
  es_agrupador: boolean;
  requiere_inscripcion: boolean;
  inicia_en: string;
  termina_en: string;
  aforo_maximo: number | null;
  inscritos: number;
};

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
  if (e.es_agrupador) return 'ninguna';
  if (!e.requiere_inscripcion) return 'libre';
  if (ctx.miEstado === 'confirmada') return Date.parse(e.inicia_en) > ahora ? 'cancelar' : 'inscrito';
  if (e.estado !== 'publicado' || Date.parse(e.termina_en) <= ahora) return 'cerrada';
  if (Date.parse(e.inicia_en) <= ahora) return 'en-curso'; // RN-31, D75
  if (!ctx.sesion) return 'iniciar-sesion';
  if (cuposLibres(e.aforo_maximo, e.inscritos) === 0) return 'sin-cupo';
  const p = ctx.padre;
  if (p && !p.yoCuento && cuposLibres(p.aforo_maximo, p.inscritos) === 0) return 'evento-lleno';
  return 'inscribirme';
}

export type MiInscripcion = {
  evento_id: string;
  nombre: string;
  inicia_en: string;
  termina_en: string;
  estado: string;
  evento_estado: string;
};

/** D53: la inscripción confirmada (en un evento no cancelado) que se traslapa, o null. */
export function traslapeCon<T extends MiInscripcion>(
  e: { id: string; inicia_en: string; termina_en: string },
  mias: T[],
): T | null {
  const ini = Date.parse(e.inicia_en);
  const fin = Date.parse(e.termina_en);
  return (
    mias.find(
      (m) =>
        m.evento_id !== e.id &&
        m.estado === 'confirmada' &&
        m.evento_estado !== 'cancelado' &&
        Date.parse(m.inicia_en) < fin &&
        ini < Date.parse(m.termina_en),
    ) ?? null
  );
}

type EventoDeInscripcion = { estado: string; inicia_en: string; termina_en: string };

export type EstadoMiInscripcion = 'confirmada' | 'cancelada' | 'evento-cancelado' | 'finalizada';

export function estadoMiInscripcion(estado: string, e: EventoDeInscripcion, ahora = Date.now()): EstadoMiInscripcion {
  if (estado === 'cancelada') return 'cancelada';
  if (e.estado === 'cancelado') return 'evento-cancelado';
  if (Date.parse(e.termina_en) <= ahora) return 'finalizada';
  return 'confirmada';
}

export function puedeCancelar(estado: string, e: EventoDeInscripcion, ahora = Date.now()): boolean {
  return estado === 'confirmada' && e.estado !== 'cancelado' && Date.parse(e.inicia_en) > ahora;
}

// ----- Calendario (P9) ------------------------------------------------------------------
/** '2026-11-26T03:00:00Z' → '2026-11-25' (día en Mérida). */
export const diaDe = (iso: string | number | Date) => diaMeridaIso(iso);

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
  const lunes = new Date(base.getTime() - ((base.getUTCDay() + 6) % 7) * 86_400_000);
  return Array.from({ length: 7 }, (_, i) => new Date(lunes.getTime() + i * 86_400_000).toISOString().slice(0, 10));
}

/** Suma días a una fecha 'AAAA-MM-DD'. */
export function sumarDias(dia: string, n: number): string {
  return new Date(Date.parse(`${dia}T00:00:00Z`) + n * 86_400_000).toISOString().slice(0, 10);
}

// ----- Lista de inscritos (P18) -----------------------------------------------------------
export function buscarInscritos<T extends { nombre: string; correo: string }>(lista: T[], texto: string): T[] {
  const q = normalizar(texto);
  if (!q) return lista;
  return lista.filter((x) => normalizar(x.nombre).includes(q) || normalizar(x.correo).includes(q));
}
