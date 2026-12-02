// Datos y tipos comunes de las pantallas de plantillas (P19).
import { useQuery } from '@tanstack/react-query';
import {
  
  
  
  
  
  
  
  
  
  
  
  
  
  type TipoPlantilla,
} from '../../../lib/compartido/composicion';
import type { Json } from '../../../lib/database.types';
import { plantillasDe } from '../../../lib/api/plantillas';

export type ObjetoJson = { [clave: string]: Json };

export const TIPOS: Record<TipoPlantilla, string> = { constancia: 'Constancia', gafete: 'Gafete' };

export function usePlantillas(eventoId: string) {
  return useQuery({
    queryKey: ['plantillas', eventoId],
    queryFn: async () => {
      const data = await plantillasDe(eventoId);
      return data;
    },
  });
}
export type Plantilla = NonNullable<ReturnType<typeof usePlantillas>['data']>[number];

/** Medidas de una imagen subida (para fijar la orientación de la página, D60). */
export async function medirImagen(archivo: File): Promise<{ ancho: number; alto: number }> {
  const url = URL.createObjectURL(archivo);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return { ancho: img.naturalWidth, alto: img.naturalHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}
