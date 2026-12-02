// GENERADO por `npm run compartido` desde backend/supabase/functions/_shared/composicion.ts.
// No lo edites aquí: cambia el original y vuelve a generar.
// Composición de gafetes y constancias en PDF (RN-60a, RN-60b, RN-64, D59–D63).
// La usan el cliente (gafete y vista previa, D4) y la Edge Function `generar_constancias`.
// Solo depende de `pdf-lib` y `qrcode`: en Deno llegan por el import map de la función.
import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from 'pdf-lib';
import QRCode from 'qrcode';

export type TipoPlantilla = 'gafete' | 'constancia';
export type Orientacion = 'vertical' | 'horizontal';
export type CampoId = 'nombre' | 'evento' | 'fecha' | 'concepto' | 'folio' | 'qr';
export type Alineacion = 'izquierda' | 'centro' | 'derecha';

/** Un campo sobre la página. `x`, `y`: centro (0–1, desde arriba a la izquierda). `tam`: puntos
 *  para texto; para el QR, lado como fracción del ancho de la página. */
export interface Campo {
  visible: boolean;
  x: number;
  y: number;
  tam: number;
  color: string;
  alineacion: Alineacion;
  negrita: boolean;
}

export interface Configuracion {
  orientacion: Orientacion;
  campos: Record<CampoId, Campo>;
}

export interface DatosDocumento {
  nombre: string;
  evento: string;
  /** Ya formateada en America/Merida. */
  fecha: string;
  /** Texto del concepto, p. ej. «por su participación en». */
  concepto?: string;
  folio?: string;
  /** Texto del QR: en el gafete, `credenciales.codigo` (RN-41); en la constancia, la URL de verificación. */
  qr: string;
}

export interface Fondo {
  bytes: Uint8Array;
  formato: 'png' | 'jpg';
}

export const CAMPOS_POR_TIPO: Record<TipoPlantilla, CampoId[]> = {
  constancia: ['nombre', 'evento', 'concepto', 'fecha', 'folio', 'qr'],
  gafete: ['nombre', 'evento', 'fecha', 'qr'],
};

export const NOMBRE_CAMPO: Record<CampoId, string> = {
  nombre: 'Nombre',
  evento: 'Evento',
  fecha: 'Fecha',
  concepto: 'Concepto',
  folio: 'Folio',
  qr: 'QR',
};

/** Paleta «Clara» de 14 (documentos impresos). */
export const CLARA = { tinta: '#151515', acento: '#e4472b', papel: '#f1efe8' } as const;

export const TEXTO_MIN = 6;
export const TEXTO_MAX = 72;
export const QR_MIN = 0.05;
export const QR_MAX = 0.6;

/** Tamaño de página en puntos: constancia carta, gafete 4 × 6 in. */
export function tamanoPagina(tipo: TipoPlantilla, orientacion: Orientacion): [number, number] {
  const [corto, largo] = tipo === 'constancia' ? [612, 792] : [288, 432];
  return orientacion === 'vertical' ? [corto, largo] : [largo, corto];
}

function campo(x: number, y: number, tam: number, extra: Partial<Campo> = {}): Campo {
  return { visible: true, x, y, tam, color: CLARA.tinta, alineacion: 'centro', negrita: false, ...extra };
}

/** Posiciones del diseño de Eventia (D61); también el punto de partida de una plantilla nueva. */
export function configuracionPredeterminada(tipo: TipoPlantilla, orientacion?: Orientacion): Configuracion {
  const o: Orientacion = orientacion ?? (tipo === 'constancia' ? 'horizontal' : 'vertical');
  if (tipo === 'gafete') {
    const v = o === 'vertical';
    return {
      orientacion: o,
      campos: {
        evento: campo(0.5, v ? 0.1 : 0.14, v ? 14 : 13, { color: '#ffffff', negrita: true }),
        nombre: campo(0.5, v ? 0.33 : 0.36, v ? 22 : 20, { negrita: true }),
        qr: campo(0.5, v ? 0.64 : 0.67, v ? 0.56 : 0.3),
        fecha: campo(0.5, v ? 0.92 : 0.92, 9),
        concepto: campo(0.5, 0.5, 10, { visible: false }),
        folio: campo(0.5, 0.5, 10, { visible: false }),
      },
    };
  }
  const h = o === 'horizontal';
  return {
    orientacion: o,
    campos: {
      nombre: campo(0.5, h ? 0.42 : 0.4, h ? 32 : 28, { negrita: true }),
      concepto: campo(0.5, h ? 0.53 : 0.5, 12),
      evento: campo(0.5, h ? 0.6 : 0.56, h ? 18 : 16, { negrita: true, color: CLARA.acento }),
      fecha: campo(0.5, h ? 0.68 : 0.63, 11),
      folio: campo(h ? 0.08 : 0.1, h ? 0.9 : 0.92, 9, { alineacion: 'izquierda' }),
      qr: campo(h ? 0.87 : 0.84, h ? 0.83 : 0.86, h ? 0.12 : 0.16),
    },
  };
}

const limitar = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));
const esNumero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const COLOR = /^#[0-9a-f]{6}$/i;

/** Toma la `configuracion` guardada (jsonb, quizá incompleta o de otra versión) y devuelve una
 *  completa y dentro de rango. Lo que no sirve se reemplaza por el valor predeterminado. */
export function normalizarConfiguracion(valor: unknown, tipo: TipoPlantilla): Configuracion {
  const v = (valor && typeof valor === 'object' ? valor : {}) as Record<string, unknown>;
  const orientacion: Orientacion =
    v.orientacion === 'vertical' || v.orientacion === 'horizontal'
      ? v.orientacion
      : configuracionPredeterminada(tipo).orientacion;
  const base = configuracionPredeterminada(tipo, orientacion);
  const guardados = (v.campos && typeof v.campos === 'object' ? v.campos : {}) as Record<string, unknown>;
  const campos = { ...base.campos };
  for (const id of Object.keys(base.campos) as CampoId[]) {
    const g = (guardados[id] && typeof guardados[id] === 'object' ? guardados[id] : {}) as Record<string, unknown>;
    const d = base.campos[id];
    const esQr = id === 'qr';
    campos[id] = {
      visible: CAMPOS_POR_TIPO[tipo].includes(id) && (typeof g.visible === 'boolean' ? g.visible : d.visible),
      x: esNumero(g.x) ? limitar(g.x, 0, 1) : d.x,
      y: esNumero(g.y) ? limitar(g.y, 0, 1) : d.y,
      tam: esNumero(g.tam)
        ? limitar(g.tam, esQr ? QR_MIN : TEXTO_MIN, esQr ? QR_MAX : TEXTO_MAX)
        : d.tam,
      color: typeof g.color === 'string' && COLOR.test(g.color) ? g.color.toLowerCase() : d.color,
      alineacion:
        g.alineacion === 'izquierda' || g.alineacion === 'centro' || g.alineacion === 'derecha'
          ? g.alineacion
          : d.alineacion,
      negrita: typeof g.negrita === 'boolean' ? g.negrita : d.negrita,
    };
  }
  return { orientacion, campos };
}

// Juego WinAnsi de las letras estándar del PDF: ASCII imprimible, Latin-1 y estos extras.
const EXTRAS_WINANSI = new Set('ŒœŠšŽžŸƒˆ˜–—‘’‚“”„†‡•…‰‹›€™');
const enWinAnsi = (c: string) => {
  const n = c.codePointAt(0) ?? 0;
  return (n >= 0x20 && n <= 0x7e) || (n >= 0xa0 && n <= 0xff) || EXTRAS_WINANSI.has(c);
};

/** D63: deja el texto dentro del juego de Helvetica. Lo que no cabe se cambia por su forma sin
 *  acento (ā → a) o, si no hay, por «?». Saltos de línea y tabuladores pasan a espacio. */
export function textoSeguro(texto: string): string {
  let r = '';
  for (const c of texto.replace(/[\r\n\t]+/g, ' ')) {
    if (enWinAnsi(c)) {
      r += c;
      continue;
    }
    const base = c.normalize('NFD').replace(/\p{M}/gu, '');
    r += base && [...base].every(enWinAnsi) ? base : '?';
  }
  return r.replace(/ {2,}/g, ' ').trim();
}

/** Ancho disponible para un texto según su anclaje (no se sale de la página). */
export function anchoDisponible(c: Campo, anchoPagina: number): number {
  const margen = 0.04;
  if (c.alineacion === 'centro') return 2 * Math.max(0, Math.min(c.x, 1 - c.x) - margen / 2) * anchoPagina;
  if (c.alineacion === 'izquierda') return Math.max(0, 1 - c.x - margen) * anchoPagina;
  return Math.max(0, c.x - margen) * anchoPagina;
}

/** Tamaño de letra para que el texto quepa en `ancho` (reduce hasta TEXTO_MIN). */
export function tamanoQueCabe(medir: (tam: number) => number, tam: number, ancho: number): number {
  let t = tam;
  while (t > TEXTO_MIN && medir(t) > ancho) t = Math.max(TEXTO_MIN, t - 0.5);
  return t;
}

/** Corre de módulos oscuros por fila: [columna, fila, largo]. Menos rectángulos en el PDF. */
export function tramosQr(texto: string): { lado: number; tramos: [number, number, number][] } {
  const qr = QRCode.create(texto, { errorCorrectionLevel: 'M' });
  const lado = qr.modules.size;
  const tramos: [number, number, number][] = [];
  for (let f = 0; f < lado; f++) {
    let inicio = -1;
    for (let c = 0; c <= lado; c++) {
      const oscuro = c < lado && qr.modules.get(f, c) === 1;
      if (oscuro && inicio < 0) inicio = c;
      if (!oscuro && inicio >= 0) {
        tramos.push([inicio, f, c - inicio]);
        inicio = -1;
      }
    }
  }
  return { lado, tramos };
}

function color(hex: string) {
  const n = Number.parseInt(hex.slice(1), 16);
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255);
}

function dibujarTexto(pagina: PDFPage, fuente: PDFFont, texto: string, c: Campo) {
  const { width: W, height: H } = pagina.getSize();
  const t = textoSeguro(texto);
  if (!t) return;
  const tam = tamanoQueCabe((s) => fuente.widthOfTextAtSize(t, s), c.tam, anchoDisponible(c, W));
  const ancho = fuente.widthOfTextAtSize(t, tam);
  const xAncla = c.x * W;
  const x = c.alineacion === 'centro' ? xAncla - ancho / 2 : c.alineacion === 'derecha' ? xAncla - ancho : xAncla;
  // `y` es el centro de la línea: la línea base queda ~0.35 del tamaño por debajo.
  pagina.drawText(t, { x, y: H * (1 - c.y) - tam * 0.35, size: tam, font: fuente, color: color(c.color) });
}

function dibujarQr(pagina: PDFPage, texto: string, c: Campo) {
  const { width: W, height: H } = pagina.getSize();
  const { lado, tramos } = tramosQr(texto);
  const total = c.tam * W;
  const modulo = total / (lado + 4); // 2 módulos de zona tranquila por lado
  const x0 = c.x * W - total / 2;
  const yArriba = H * (1 - c.y) + total / 2;
  pagina.drawRectangle({ x: x0, y: yArriba - total, width: total, height: total, color: rgb(1, 1, 1) });
  const tinta = color(c.color);
  for (const [col, fila, largo] of tramos) {
    pagina.drawRectangle({
      x: x0 + (col + 2) * modulo,
      y: yArriba - (fila + 3) * modulo,
      width: largo * modulo + 0.05, // sin rendijas entre tramos al imprimir
      height: modulo + 0.05,
      color: tinta,
    });
  }
}

/** Decoración del diseño de Eventia cuando no hay plantilla (D61). */
function dibujarDisenoEventia(
  pagina: PDFPage,
  tipo: TipoPlantilla,
  normal: PDFFont,
  negrita: PDFFont,
) {
  const { width: W, height: H } = pagina.getSize();
  const tinta = color(CLARA.tinta);
  const acento = color(CLARA.acento);
  const papel = color(CLARA.papel);
  if (tipo === 'gafete') {
    pagina.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(1, 1, 1) });
    pagina.drawRectangle({ x: 0, y: H * 0.8, width: W, height: H * 0.2, color: tinta });
    pagina.drawRectangle({ x: 0, y: H * 0.8 - 4, width: W, height: 4, color: acento });
    pagina.drawRectangle({ x: 0, y: 0, width: W, height: H * 0.06, color: papel });
    const marca = 'EVENTIA';
    pagina.drawText(marca, {
      x: W / 2 - negrita.widthOfTextAtSize(marca, 7) / 2,
      y: H * 0.022,
      size: 7,
      font: negrita,
      color: tinta,
    });
    return;
  }
  const m = Math.min(W, H) * 0.045;
  pagina.drawRectangle({ x: 0, y: 0, width: W, height: H, color: rgb(1, 1, 1) });
  pagina.drawRectangle({ x: m, y: m, width: W - 2 * m, height: H - 2 * m, borderColor: tinta, borderWidth: 1.5 });
  pagina.drawRectangle({ x: m + 5, y: m + 5, width: W - 2 * m - 10, height: H - 2 * m - 10, borderColor: tinta, borderWidth: 0.5 });
  pagina.drawRectangle({ x: m, y: H - m - 8, width: W * 0.28, height: 8, color: acento });
  const centrado = (texto: string, y: number, tam: number, fuente: PDFFont, c = tinta) =>
    pagina.drawText(texto, { x: W / 2 - fuente.widthOfTextAtSize(texto, tam) / 2, y, size: tam, font: fuente, color: c });
  centrado('EVENTIA', H - m - 34, 9, negrita);
  centrado('CONSTANCIA', H * 0.74, Math.min(W, H) * 0.075, negrita);
  centrado('Se otorga a', H * 0.645, 11, normal);
  pagina.drawLine({
    start: { x: W * 0.25, y: H * 0.545 },
    end: { x: W * 0.75, y: H * 0.545 },
    thickness: 0.75,
    color: tinta,
  });
}

/** Compone el PDF de una página. Con `fondo`, solo dibuja los campos sobre la imagen (estirada
 *  a la página, como en la vista previa de P19); sin él, el diseño de Eventia. */
export async function componerPdf(opciones: {
  tipo: TipoPlantilla;
  configuracion: Configuracion;
  fondo?: Fondo | null;
  datos: DatosDocumento;
  titulo?: string;
}): Promise<Uint8Array> {
  const { tipo, configuracion, fondo, datos } = opciones;
  const doc = await PDFDocument.create();
  doc.setTitle(textoSeguro(opciones.titulo ?? (tipo === 'gafete' ? 'Gafete' : 'Constancia')));
  doc.setCreator('Eventia');
  doc.setProducer('Eventia');
  const [W, H] = tamanoPagina(tipo, configuracion.orientacion);
  const pagina = doc.addPage([W, H]);
  const normal = await doc.embedFont(StandardFonts.Helvetica);
  const negrita = await doc.embedFont(StandardFonts.HelveticaBold);

  if (fondo) {
    const imagen = fondo.formato === 'png' ? await doc.embedPng(fondo.bytes) : await doc.embedJpg(fondo.bytes);
    pagina.drawImage(imagen, { x: 0, y: 0, width: W, height: H });
  } else {
    dibujarDisenoEventia(pagina, tipo, normal, negrita);
  }

  const textos: Record<Exclude<CampoId, 'qr'>, string> = {
    nombre: datos.nombre,
    evento: datos.evento,
    fecha: datos.fecha,
    concepto: datos.concepto ?? '',
    folio: datos.folio ? `Folio ${datos.folio}` : '',
  };
  for (const id of CAMPOS_POR_TIPO[tipo]) {
    const c = configuracion.campos[id];
    if (!c.visible) continue;
    if (id === 'qr') {
      if (datos.qr) dibujarQr(pagina, datos.qr, c);
    } else {
      dibujarTexto(pagina, c.negrita ? negrita : normal, textos[id], c);
    }
  }
  return doc.save();
}

/** Formato del archivo por su ruta (`….png` / `….jpg`). */
export function formatoDeRuta(ruta: string): 'png' | 'jpg' | null {
  const m = /\.(png|jpg)$/i.exec(ruta);
  return m ? (m[1]!.toLowerCase() as 'png' | 'jpg') : null;
}

/** «23 de noviembre de 2026», en America/Merida (regla 9). */
export function fechaLarga(iso: string | Date): string {
  return new Intl.DateTimeFormat('es-MX', {
    timeZone: 'America/Merida',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(typeof iso === 'string' ? new Date(iso) : iso);
}

/** Texto del campo «concepto» de la constancia. */
export function textoConcepto(concepto: string): string {
  return concepto === 'responsable' ? 'por su labor como responsable de' : 'por su participación en';
}

/** Nombre del evento en el documento: una actividad lleva el de su evento principal. */
export function textoEvento(evento: string, principal?: string | null): string {
  return principal ? `${evento} · ${principal}` : evento;
}

/** Ruta del PDF en el bucket `constancias` (11 §8). */
export function rutaConstancia(eventoId: string, folio: string): string {
  return `${eventoId}/${folio}.pdf`;
}
