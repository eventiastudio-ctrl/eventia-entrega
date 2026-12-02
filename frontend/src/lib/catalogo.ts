// P5 · Catálogo y P6 · Detalle (RF19, RN-05). Filtros en el cliente sobre `eventos_publicos`.
import { diaMeridaIso, formatearDiaMesAnio, formatearHora } from './fechas';

export type EventoCatalogo = {
  id: string;
  evento_padre_id: string | null;
  nombre: string;
  tipo: string;
  lugar: string | null;
  organizacion_nombre: string | null;
  inicia_en: string;
  termina_en: string;
};

export type FiltrosCatalogo = { texto: string; tipo: string; fecha: '' | 'hoy' | '7' | '30' };

export const FILTROS_FECHA = { '': 'Cualquier fecha', hoy: 'Hoy', '7': 'Próximos 7 días', '30': 'Próximos 30 días' } as const;

/** Minúsculas, sin acentos ni espacios extremos: «Matemáticas» = «matematicas». */
export const normalizar = (t: string) =>
  t.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();

/** Inicio del día de hoy en Mérida (UTC−6 todo el año: Yucatán no usa horario de verano). */
function inicioDelDia(ahora: Date): Date {
  return new Date(`${diaMeridaIso(ahora)}T00:00:00-06:00`);
}

const DIA = 86_400_000;

export function filtrarCatalogo<T extends EventoCatalogo>(eventos: T[], f: FiltrosCatalogo, ahora = new Date()): T[] {
  const texto = normalizar(f.texto);
  let desde = 0;
  let hasta = Infinity;
  if (f.fecha) {
    desde = inicioDelDia(ahora).getTime();
    hasta = desde + (f.fecha === 'hoy' ? 1 : Number(f.fecha)) * DIA;
  }
  return eventos
    .filter((e) => e.evento_padre_id === null) // las actividades se ven dentro de su evento (P6)
    .filter((e) => !f.tipo || e.tipo === f.tipo)
    .filter((e) => !texto || normalizar(`${e.nombre} ${e.lugar ?? ''} ${e.organizacion_nombre ?? ''}`).includes(texto))
    .filter((e) => Date.parse(e.inicia_en) < hasta && Date.parse(e.termina_en) > desde)
    .sort((a, b) => {
      // D48: los finalizados (siguen 15 días) van al final, el más reciente primero.
      const fa = Date.parse(a.termina_en) <= ahora.getTime();
      const fb = Date.parse(b.termina_en) <= ahora.getTime();
      if (fa !== fb) return fa ? 1 : -1;
      return fa ? Date.parse(b.termina_en) - Date.parse(a.termina_en) : Date.parse(a.inicia_en) - Date.parse(b.inicia_en);
    });
}

/** D48: un evento publicado o cerrado que ya terminó se muestra como «Finalizado»; con `iniciaEn`
 *  (D75), el que ya empezó y no ha terminado, «En curso». */
export function estadoVisible(estado: string, terminaEn: string, ahora = new Date(), iniciaEn?: string): string {
  if (estado !== 'publicado' && estado !== 'cerrado') return estado;
  if (Date.parse(terminaEn) <= ahora.getTime()) return 'finalizado';
  if (iniciaEn && Date.parse(iniciaEn) <= ahora.getTime()) return 'en-curso';
  return estado;
}

const dia = (v: string) => formatearDiaMesAnio(v).replace(/\./g, '');

/** «10 dic 2026, 10:00–14:00» o «Del 1 dic 2026, 09:00 al 5 dic 2026, 17:00», en hora de Mérida.
 *  En varios días van las horas de inicio y de fin (hallazgo 06): el intervalo de fechas solo no
 *  dice a qué hora empieza ni termina. */
export function rangoFechas(inicia: string, termina: string): string {
  const di = dia(inicia);
  const df = dia(termina);
  return di === df ? `${di}, ${formatearHora(inicia)}–${formatearHora(termina)}` : `Del ${di}, ${formatearHora(inicia)} al ${df}, ${formatearHora(termina)}`;
}
