// Fechas: la BD guarda timestamptz (UTC); la UI muestra America/Merida (CONTRIBUTING.md regla 9, D13).

export const ZONA_HORARIA = 'America/Merida';
const LOCALE = 'es-MX';

const formatoHora = new Intl.DateTimeFormat(LOCALE, {
  timeZone: ZONA_HORARIA,
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const formatoFechaHora = new Intl.DateTimeFormat(LOCALE, {
  timeZone: ZONA_HORARIA,
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

const formatoFecha = new Intl.DateTimeFormat(LOCALE, {
  timeZone: ZONA_HORARIA,
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
});

type Instante = string | number | Date;
const aFecha = (valor: Instante) => (valor instanceof Date ? valor : new Date(valor));

export const formatearHora = (valor: Instante) => formatoHora.format(aFecha(valor));
export const formatearFechaHora = (valor: Instante) => formatoFechaHora.format(aFecha(valor));
export const formatearFecha = (valor: Instante) => formatoFecha.format(aFecha(valor));

// Fechas de día ('AAAA-MM-DD', columnas date como las estimadas de una solicitud): no son un
// instante, así que se formatean en UTC para que no se corran de día (RN-14).
const formatoDia = new Intl.DateTimeFormat(LOCALE, { timeZone: 'UTC', day: 'numeric', month: 'short', year: 'numeric' });
export const formatearDia = (fecha: string) => formatoDia.format(new Date(`${fecha}T00:00:00Z`)).replace(/\./g, '');

// ----- Primitivas en hora de Mérida: única definición (antes había 17 `Intl.DateTimeFormat` repartidos) -----
// `en-CA` produce AAAA-MM-DD, formato estable para comparar y ordenar días.
const formatoDiaIso = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_HORARIA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const formatoPartes = new Intl.DateTimeFormat('en-CA', {
  timeZone: ZONA_HORARIA,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
const formatoDiaMes = new Intl.DateTimeFormat(LOCALE, { timeZone: ZONA_HORARIA, day: 'numeric', month: 'short' });
const formatoDiaMesAnio = new Intl.DateTimeFormat(LOCALE, { timeZone: ZONA_HORARIA, day: 'numeric', month: 'short', year: 'numeric' });
const formatoDiaSemana = new Intl.DateTimeFormat(LOCALE, { timeZone: ZONA_HORARIA, weekday: 'short', day: 'numeric', month: 'short' });

/** Día en Mérida como 'AAAA-MM-DD'. */
export const diaMeridaIso = (valor: Instante) => formatoDiaIso.format(aFecha(valor));
/** Año, mes, día, hora y minuto (texto, con ceros) en Mérida. */
export function partesMeridaDe(valor: Instante): { year: string; month: string; day: string; hour: string; minute: string } {
  const p = Object.fromEntries(formatoPartes.formatToParts(aFecha(valor)).map((x) => [x.type, x.value]));
  return { year: p.year!, month: p.month!, day: p.day!, hour: p.hour!, minute: p.minute!, };
}
/** «3 nov» (con punto si el idioma lo trae). */
export const formatearDiaMes = (valor: Instante) => formatoDiaMes.format(aFecha(valor));
/** «31 dic 2025». */
export const formatearDiaMesAnio = (valor: Instante) => formatoDiaMesAnio.format(aFecha(valor));
/** «lun 11 ene». */
export const formatearDiaSemana = (valor: Instante) => formatoDiaSemana.format(aFecha(valor));
