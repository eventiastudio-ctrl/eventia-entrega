// Capa de datos: Supabase Storage. Los nombres de los buckets y el manejo de errores viven aquí; las
// pantallas piden «sube la portada» o «URL firmada del avatar», no `supabase.storage.from('…')`.
// Todas lanzan el error original de Supabase si fallan (la UI lo traduce con `traducirError`).
import { registrarError } from '../registroErrores';
import { supabase } from '../supabase';

export type Bucket = 'avatares' | 'portadas' | 'plantillas' | 'constancias';

/** Sube (o reemplaza con `reemplazar`) un archivo. */
export async function subirArchivo(bucket: Bucket, ruta: string, archivo: Blob, opciones: { contentType: string; reemplazar?: boolean }): Promise<void> {
  const { error } = await supabase.storage.from(bucket).upload(ruta, archivo, {
    contentType: opciones.contentType,
    ...(opciones.reemplazar ? { upsert: true } : {}),
  });
  if (error) throw error;
}

/** Borra un archivo; lanza si Supabase lo rechaza. */
export async function borrarArchivo(bucket: Bucket, ruta: string): Promise<void> {
  const { error } = await supabase.storage.from(bucket).remove([ruta]);
  if (error) throw error;
}

/** Borra sin importar el resultado: limpieza de huérfanos tras un fallo. El error queda en el registro (RNF21). */
export async function borrarArchivoSiExiste(bucket: Bucket, ruta: string): Promise<void> {
  await borrarArchivo(bucket, ruta).catch((e) => registrarError(e));
}

/** Descarga el archivo de un bucket privado. */
export async function descargarArchivo(bucket: Bucket, ruta: string): Promise<Blob> {
  const { data, error } = await supabase.storage.from(bucket).download(ruta);
  if (error) throw error;
  return data;
}

/** URL firmada temporal (bucket privado). `nombreDescarga` fuerza la descarga con ese nombre. */
export async function urlFirmada(bucket: Bucket, ruta: string, segundos: number, nombreDescarga?: string): Promise<string> {
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(ruta, segundos, nombreDescarga ? { download: nombreDescarga } : undefined);
  if (error) throw error;
  return data.signedUrl;
}

/** URL pública (solo buckets públicos). */
export const urlPublica = (bucket: Bucket, ruta: string): string => supabase.storage.from(bucket).getPublicUrl(ruta).data.publicUrl;
