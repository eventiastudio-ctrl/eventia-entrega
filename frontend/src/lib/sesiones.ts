// Sesiones diarias (D77, RN-111…114): un evento autónomo o una actividad de varios días puede
// tener sesiones (día + hora de inicio y fin) y una lista de asistencia por sesión. Sin sesiones,
// el evento es una sola ventana, como antes. La BD decide (guardar_sesiones, registrar_asistencia);
// aquí van las reglas puras: qué sesión toca, la agenda, las horas efectivas y la validación.
import { diaMeridaIso, formatearDiaSemana, formatearHora } from './fechas';

export type Sesion = { id: string; inicia_en: string; termina_en: string };
/** Una sesión sin guardar: sin `id` es nueva. */
export type SesionEditable = { id?: string; inicia_en: string; termina_en: string };

export const VENTANA_SESION_MIN = 120; // igual que VENTANA_ACCESO_MIN (RN-53, D5)
export const MAX_SESIONES = 31;

const MIN = 60_000;
const ventanaAbre = (s: { inicia_en: string }) => Date.parse(s.inicia_en) - VENTANA_SESION_MIN * MIN;

const ordenadas = <T extends { inicia_en: string }>(l: readonly T[]) => [...l].sort((a, b) => Date.parse(a.inicia_en) - Date.parse(b.inicia_en));

/**
 * La sesión que admite accesos a esa hora (desde 2 h antes de empezar hasta que termina). Si hay
 * dos (la de ahora y la siguiente), la que ya empezó; si ninguna ha empezado, la más cercana.
 * Es la misma regla que `sesion_de` en la BD.
 */
export function sesionDe<T extends { inicia_en: string; termina_en: string }>(sesiones: readonly T[], en = Date.now()): T | null {
  const abiertas = sesiones.filter((s) => en >= ventanaAbre(s) && en <= Date.parse(s.termina_en));
  if (abiertas.length === 0) return null;
  return [...abiertas].sort((a, b) => {
    const ea = en >= Date.parse(a.inicia_en) ? 0 : 1;
    const eb = en >= Date.parse(b.inicia_en) ? 0 : 1;
    return ea - eb || Math.abs(Date.parse(a.inicia_en) - en) - Math.abs(Date.parse(b.inicia_en) - en);
  })[0] ?? null;
}

/** Estado de la ventana de acceso de un evento con sesiones; `null` si no tiene (se usa el rango del evento). */
export function ventanaPorSesiones(
  sesiones: readonly { inicia_en: string; termina_en: string }[] | undefined,
  ahora = Date.now(),
): 'abierta' | 'pronto' | 'terminada' | null {
  if (!sesiones || sesiones.length === 0) return null;
  if (sesionDe(sesiones, ahora)) return 'abierta';
  const ultimo = Math.max(...sesiones.map((s) => Date.parse(s.termina_en)));
  return ahora > ultimo ? 'terminada' : 'pronto';
}

/** Cuándo abre el siguiente acceso (2 h antes de la próxima sesión), o null si no hay más. */
export function proximaApertura(sesiones: readonly { inicia_en: string }[], ahora = Date.now()): Date | null {
  const siguiente = ordenadas(sesiones).find((s) => ventanaAbre(s) > ahora);
  return siguiente ? new Date(ventanaAbre(siguiente)) : null;
}

/** Horas efectivas de asistencia: la suma de las sesiones (el rango del evento no las dice). */
export function horasEfectivas(sesiones: readonly { inicia_en: string; termina_en: string }[]): number {
  const ms = sesiones.reduce((t, s) => t + (Date.parse(s.termina_en) - Date.parse(s.inicia_en)), 0);
  return Math.round((ms / 3_600_000) * 100) / 100;
}

/** «lun 11 ene · 09:00–13:00» (hora de Mérida). */
export function textoSesion(s: { inicia_en: string; termina_en: string }): string {
  const dia = formatearDiaSemana(s.inicia_en).replace(/\./g, '');
  return `${dia} · ${formatearHora(s.inicia_en)}–${formatearHora(s.termina_en)}`;
}

/** Agenda ordenada y lista para mostrar. */
export function agenda<T extends { inicia_en: string; termina_en: string }>(sesiones: readonly T[]): (T & { texto: string })[] {
  return ordenadas(sesiones).map((s) => ({ ...s, texto: textoSesion(s) }));
}

export type ErrorSesiones = 'vacia-fecha' | 'fin-antes-inicio' | 'fuera-de-rango' | 'traslape' | 'demasiadas';

/** Mismas reglas que guardar_sesiones (RN-112), para avisar antes de enviar. */
export function validarSesiones(
  sesiones: readonly SesionEditable[],
  evento: { inicia_en: string; termina_en: string },
): ErrorSesiones | null {
  if (sesiones.length > MAX_SESIONES) return 'demasiadas';
  for (const s of sesiones) {
    const i = Date.parse(s.inicia_en);
    const f = Date.parse(s.termina_en);
    if (Number.isNaN(i) || Number.isNaN(f)) return 'vacia-fecha';
    if (f <= i) return 'fin-antes-inicio';
    if (i < Date.parse(evento.inicia_en) || f > Date.parse(evento.termina_en)) return 'fuera-de-rango';
  }
  const o = ordenadas(sesiones);
  for (let k = 1; k < o.length; k++) if (Date.parse(o[k]!.inicia_en) < Date.parse(o[k - 1]!.termina_en)) return 'traslape';
  return null;
}

export const MENSAJES_SESIONES: Record<ErrorSesiones, string> = {
  'vacia-fecha': 'Escribe el día y las horas de cada sesión.',
  'fin-antes-inicio': 'La hora de fin debe ser posterior a la de inicio.',
  'fuera-de-rango': 'Cada sesión debe quedar dentro de las fechas del evento.',
  traslape: 'Dos sesiones se traslapan. Corrige las horas.',
  demasiadas: `Máximo ${MAX_SESIONES} sesiones.`,
};

/** Instante (ISO) de «AAAA-MM-DD» + «HH:MM» en hora de Mérida (UTC−6 todo el año). */
export const instanteMerida = (dia: string, hora: string): string => new Date(`${dia}T${hora}:00-06:00`).toISOString();

/** Partes locales (Mérida) de un instante, para llenar los campos de fecha y hora. */
export function partesMerida(iso: string): { dia: string; hora: string } {
  return { dia: diaMeridaIso(iso), hora: formatearHora(iso) };
}

/** Una sesión por cada día del rango, con las mismas horas (para empezar rápido). */
export function sesionesCadaDia(
  evento: { inicia_en: string; termina_en: string },
  horaInicio: string,
  horaFin: string,
): SesionEditable[] {
  const desde = partesMerida(evento.inicia_en).dia;
  const hasta = partesMerida(evento.termina_en).dia;
  const salida: SesionEditable[] = [];
  for (let t = Date.parse(`${desde}T00:00:00Z`); t <= Date.parse(`${hasta}T00:00:00Z`) && salida.length < MAX_SESIONES; t += 86_400_000) {
    const dia = new Date(t).toISOString().slice(0, 10);
    salida.push({ inicia_en: instanteMerida(dia, horaInicio), termina_en: instanteMerida(dia, horaFin) });
  }
  return salida;
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const unirY = (l: string[]) => (l.length <= 1 ? (l[0] ?? '') : `${l.slice(0, -1).join(', ')} y ${l[l.length - 1]}`);

/**
 * Los días de las sesiones, en hora de Mérida, para mostrar en el catálogo y el detalle:
 * días seguidos → «Del 10 al 12 dic 2026»; días separados → «10, 12 y 15 dic 2026»; un tramo
 * seguido y días sueltos → «Del 10 al 11 dic y 15 dic 2026». Varias sesiones el mismo día cuentan una vez.
 */
export function diasSesiones(sesiones: readonly { inicia_en: string; termina_en?: string }[]): string {
  const dias = [...new Set(sesiones.map((s) => partesMerida(s.inicia_en).dia))].sort();
  if (dias.length === 0) return '';
  const n = (d: string) => Date.parse(`${d}T00:00:00Z`);
  const tramos: string[][] = [];
  for (const d of dias) {
    const ultimo = tramos[tramos.length - 1];
    if (ultimo && n(d) - n(ultimo[ultimo.length - 1]!) === 86_400_000) ultimo.push(d);
    else tramos.push([d]);
  }
  const [a, m] = [(d: string) => String(Number(d.slice(8))), (d: string) => MESES[Number(d.slice(5, 7)) - 1]!];
  const variosAnios = dias[0]!.slice(0, 4) !== dias[dias.length - 1]!.slice(0, 4);
  const anio = (d: string) => (variosAnios ? ` ${d.slice(0, 4)}` : '');
  const cierre = variosAnios ? '' : ` ${dias[0]!.slice(0, 4)}`;
  const completo = (d: string) => `${a(d)} ${m(d)}${anio(d)}`;

  if (tramos.every((t) => t.length === 1)) {
    // Solo días sueltos: el mes se escribe una vez por grupo de un mismo mes.
    const grupos: string[][] = [];
    for (const t of tramos) {
      const d = t[0]!;
      const g = grupos[grupos.length - 1];
      if (g && g[0]!.slice(0, 7) === d.slice(0, 7)) g.push(d);
      else grupos.push([d]);
    }
    return grupos.map((g) => `${unirY(g.map(a))} ${m(g[0]!)}${anio(g[0]!)}`).join('; ') + cierre;
  }
  const textos = tramos.map((t) => {
    const [i, f] = [t[0]!, t[t.length - 1]!];
    if (t.length === 1) return completo(i);
    return i.slice(0, 7) === f.slice(0, 7) ? `Del ${a(i)} al ${a(f)} ${m(f)}${anio(f)}` : `Del ${completo(i)} al ${completo(f)}`;
  });
  return unirY(textos) + cierre;
}

/** «09:00–13:00» si todas las sesiones tienen el mismo horario (hora de Mérida); si no, null. */
export function horarioComun(sesiones: readonly { inicia_en: string; termina_en: string }[]): string | null {
  if (sesiones.length === 0) return null;
  const h = (s: { inicia_en: string; termina_en: string }) => `${partesMerida(s.inicia_en).hora}–${partesMerida(s.termina_en).hora}`;
  const primero = h(sesiones[0]!);
  return sesiones.every((s) => h(s) === primero) ? primero : null;
}

/** Cuándo se hace un evento con sesiones: «Del 10 al 12 dic 2026, 09:00–13:00» (o sin horas si varían). */
export function cuandoSesiones(sesiones: readonly { inicia_en: string; termina_en: string }[]): string {
  const dias = diasSesiones(sesiones);
  const horario = horarioComun(sesiones);
  return horario ? `${dias}, ${horario}` : dias;
}
