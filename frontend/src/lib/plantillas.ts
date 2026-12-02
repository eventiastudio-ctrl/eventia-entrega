// Plantillas de gafete y constancia (P19; RN-60, RN-60a, D59, D60). Reglas puras del editor.
import {
  tamanoPagina,
  type Campo,
  type Orientacion,
  type TipoPlantilla,
} from './compartido/composicion';

export const MAX_BYTES_PLANTILLA = 5 * 1024 * 1024;
const TIPOS_IMAGEN: Record<string, 'png' | 'jpg'> = { 'image/png': 'png', 'image/jpeg': 'jpg' };

/** D60: solo PNG o JPG, hasta 5 MB (lo mismo exige el bucket). */
export function validarImagenPlantilla(archivo: { type: string; size: number }): string | null {
  if (!TIPOS_IMAGEN[archivo.type]) return 'Elige una imagen PNG o JPG.';
  if (archivo.size > MAX_BYTES_PLANTILLA) return 'La imagen pesa más de 5 MB.';
  return null;
}

export function extensionImagen(tipoMime: string): 'png' | 'jpg' {
  return TIPOS_IMAGEN[tipoMime] ?? 'png';
}

/** RN-60a: `{evento_id}/{plantilla_id}.{ext}` en el bucket `plantillas`. */
export function rutaPlantilla(eventoId: string, plantillaId: string, ext: 'png' | 'jpg'): string {
  return `${eventoId}/${plantillaId}.${ext}`;
}

/** La orientación de la página sigue a la de la imagen (cuadrada → vertical). */
export function orientacionDeImagen(ancho: number, alto: number): Orientacion {
  return ancho > alto ? 'horizontal' : 'vertical';
}

const redondear = (n: number) => Math.round(Math.min(1, Math.max(0, n)) * 1000) / 1000;

/** Punto del puntero dentro de la vista previa, como fracción de la página (0–1). */
export function posicionDesdePuntero(
  clienteX: number,
  clienteY: number,
  caja: { left: number; top: number; width: number; height: number },
): { x: number; y: number } {
  return {
    x: redondear((clienteX - caja.left) / caja.width),
    y: redondear((clienteY - caja.top) / caja.height),
  };
}

const PASOS: Record<string, [number, number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
};

/** Flechas del teclado sobre un campo de la vista previa: 1 % por pulsación, 5 % con Mayús. */
export function moverConTeclado(c: Campo, tecla: string, mayus: boolean): Campo | null {
  const paso = PASOS[tecla];
  if (!paso) return null;
  const d = mayus ? 0.05 : 0.01;
  return { ...c, x: redondear(c.x + paso[0] * d), y: redondear(c.y + paso[1] * d) };
}

/** Tamaño en píxeles de la vista previa para un tamaño en puntos del PDF. */
export function tamanoEnPantalla(puntos: number, anchoPx: number, tipo: TipoPlantilla, o: Orientacion): number {
  return (puntos * anchoPx) / tamanoPagina(tipo, o)[0];
}
