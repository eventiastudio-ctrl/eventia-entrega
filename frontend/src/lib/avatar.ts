// Foto de perfil (RF20, 11 §8). El cliente reduce la imagen a 512 px y la sube como
// JPEG a {perfil_id}/avatar.jpg en el bucket privado `avatares` (límite 1 MB).
// Se acepta un original de hasta 10 MB porque se reduce antes de subirlo.

export const AVATAR_LADO_MAX = 512;
export const AVATAR_MAX_BYTES = 1024 * 1024; // límite del bucket (migración 009)
const ORIGINAL_MAX_BYTES = 10 * 1024 * 1024;
const TIPOS = ['image/jpeg', 'image/png', 'image/webp'];

export function rutaAvatar(perfilId: string): string {
  return `${perfilId}/avatar.jpg`;
}

export function validarImagen(archivo: { type: string; size: number }): string | null {
  if (!TIPOS.includes(archivo.type)) return 'Elige una imagen JPG, PNG o WebP.';
  if (archivo.size > ORIGINAL_MAX_BYTES) return 'La imagen pesa más de 10 MB.';
  return null;
}

export function dimensionesAjustadas(
  ancho: number,
  alto: number,
  ladoMax = AVATAR_LADO_MAX,
): { ancho: number; alto: number } {
  const escala = Math.min(1, ladoMax / Math.max(ancho, alto));
  return { ancho: Math.round(ancho * escala), alto: Math.round(alto * escala) };
}

export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return '?';
  const primera = partes[0]![0]!;
  const ultima = partes.length > 1 ? partes[partes.length - 1]![0]! : '';
  return (primera + ultima).toUpperCase();
}

/** Solo navegador: reduce y convierte a JPEG. */
export function prepararAvatar(archivo: File): Promise<Blob> {
  return reducirImagen(archivo, AVATAR_LADO_MAX, AVATAR_MAX_BYTES);
}

/** Reduce a `ladoMax` px por el lado mayor y convierte a JPEG 0.85 (avatares, portadas). */
export async function reducirImagen(archivo: File, ladoMax: number, maxBytes: number): Promise<Blob> {
  const imagen = await createImageBitmap(archivo);
  const { ancho, alto } = dimensionesAjustadas(imagen.width, imagen.height, ladoMax);
  const lienzo = document.createElement('canvas');
  lienzo.width = ancho;
  lienzo.height = alto;
  lienzo.getContext('2d')!.drawImage(imagen, 0, 0, ancho, alto);
  imagen.close();
  const blob = await new Promise<Blob | null>((ok) => lienzo.toBlob(ok, 'image/jpeg', 0.85));
  if (!blob) throw new Error('No se pudo procesar la imagen.');
  if (blob.size > maxBytes) throw new Error(`La imagen sigue pesando más de ${Math.round(maxBytes / 1048576)} MB.`);
  return blob;
}
