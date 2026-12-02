// Reportes (RF14; RN-80…82) · P21. Las filas vienen de la RPC reporte_evento, una por
// actividad; aquí se suman los totales y se arma el CSV en el cliente (RN-82).
import { normalizar } from './catalogo';
import { diaMeridaIso, partesMeridaDe } from './fechas';
import type { Database } from './database.types';

type Fila = Database['public']['Functions']['reporte_evento']['Returns'][number];
/** La RPC devuelve `porcentaje` nulo sin inscritos; los tipos generados no lo marcan. */
export type FilaReporte = Omit<Fila, 'porcentaje'> & { porcentaje: number | null };

const CONTADORES = ['inscritos', 'asistentes', 'normales', 'manuales', 'excepcionales', 'asistentes_inscritos'] as const;
export type TotalesReporte = Record<(typeof CONTADORES)[number], number> & { porcentaje: number | null };

/** RN-81 sobre el total: asistentes con inscripción / inscritos (no el promedio de las filas). */
export const porcentaje = (asistentesInscritos: number, inscritos: number): number | null =>
  inscritos === 0 ? null : Math.round((asistentesInscritos * 1000) / inscritos) / 10;

export function totalesReporte(filas: readonly FilaReporte[]): TotalesReporte {
  const t = Object.fromEntries(CONTADORES.map((c) => [c, filas.reduce((s, f) => s + f[c], 0)])) as Record<(typeof CONTADORES)[number], number>;
  return { ...t, porcentaje: porcentaje(t.asistentes_inscritos, t.inscritos) };
}

export const textoPorcentaje = (p: number | null) => (p === null ? '—' : `${p} %`);

const ESTADOS: Record<string, string> = {
  borrador: 'Borrador',
  publicado: 'Publicado',
  cerrado: 'Cerrado',
  cancelado: 'Cancelado',
};

const fechaMerida = (iso: string) => {
  const p = partesMeridaDe(iso);
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
};

/** Celda CSV: comillas si hace falta y sin fórmulas (un nombre que empieza con = + - @). */
function celda(valor: string | number | null): string {
  if (valor === null) return '';
  let t = String(valor);
  if (typeof valor === 'string' && /^[=+\-@\t\r]/.test(t)) t = `'${t}`;
  return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}

const ENCABEZADO = ['Actividad', 'Inicio', 'Estado', 'Inscritos', 'Asistentes', 'Por QR', 'Manuales', 'Excepcionales', '% asistencia'];

/** CSV del reporte (RN-82): una línea por actividad y el total. Con BOM: Excel lee los acentos. */
export function csvReporte(filas: readonly FilaReporte[]): string {
  const t = totalesReporte(filas);
  const lineas = [
    ENCABEZADO,
    ...filas.map((f) => [
      f.nombre,
      fechaMerida(f.inicia_en),
      ESTADOS[f.estado] ?? f.estado,
      f.inscritos,
      f.asistentes,
      f.normales,
      f.manuales,
      f.excepcionales,
      f.porcentaje,
    ]),
    ['Total', '', '', t.inscritos, t.asistentes, t.normales, t.manuales, t.excepcionales, t.porcentaje],
  ];
  return '\uFEFF' + lineas.map((l) => l.map(celda).join(',')).join('\r\n');
}

export function nombreArchivoReporte(evento: string, ahora = new Date()): string {
  const base = normalizar(evento).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'evento';
  return `reporte-${base}-${diaMeridaIso(ahora)}.csv`;
}

/** Descarga el CSV (solo navegador). */
export function descargarCsv(nombre: string, contenido: string) {
  const url = URL.createObjectURL(new Blob([contenido], { type: 'text/csv;charset=utf-8' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = nombre;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

// ----- Reporte nominal (RN-83, D74) ----------------------------------------------------------
export type FilaDetalle = Database['public']['Functions']['reporte_asistencia_detalle']['Returns'][number];

const METODOS: Record<string, string> = { qr: 'QR', manual: 'Manual' };

/** Cómo llegó la persona: «Inscrito», «Excepcional» o «Entrada libre» (sin inscripción previa). */
export function tipoDeFila(f: Pick<FilaDetalle, 'inscrito' | 'tipo_registro'>): 'Inscrito' | 'Excepcional' | 'Entrada libre' {
  if (f.inscrito) return 'Inscrito';
  return f.tipo_registro === 'excepcional' ? 'Excepcional' : 'Entrada libre';
}

const ENCABEZADO_DETALLE = ['Actividad', 'Nombre', 'Correo', 'Tipo', 'Asistió', 'Hora', 'Método', 'Registró'];

/** CSV nominal: una línea por persona (y por sesión, D77), sin teléfono (RN-90). Con BOM, como el de cifras.
 *  La columna «Sesión» solo aparece si alguna fila es de una sesión. */
export function csvDetalle(filas: readonly FilaDetalle[]): string {
  const conSesion = filas.some((f) => f.sesion_inicia_en);
  const lineas = [
    conSesion ? [ENCABEZADO_DETALLE[0]!, 'Sesión', ...ENCABEZADO_DETALLE.slice(1)] : ENCABEZADO_DETALLE,
    ...filas.map((f) => {
      const resto = [
        f.nombre,
        f.correo,
        tipoDeFila(f),
        f.asistio ? 'Sí' : 'No',
        f.escaneado_en ? fechaMerida(f.escaneado_en) : '',
        f.metodo_registro ? (METODOS[f.metodo_registro] ?? f.metodo_registro) : '',
        f.registrado_por ?? '',
      ];
      return conSesion ? [f.actividad, f.sesion_inicia_en ? fechaMerida(f.sesion_inicia_en) : '', ...resto] : [f.actividad, ...resto];
    }),
  ];
  return '\uFEFF' + lineas.map((l) => l.map(celda).join(',')).join('\r\n');
}

export function nombreArchivoDetalle(evento: string, ahora = new Date()): string {
  return nombreArchivoReporte(evento, ahora).replace(/^reporte-/, 'asistencia-');
}
