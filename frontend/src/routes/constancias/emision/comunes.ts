// Tipos y datos comunes de la emisión de constancias (P20).
import { useQuery } from '@tanstack/react-query';
import { rpc } from '../../../lib/api/rpc';
import { actividadesEmitibles } from '../../../lib/api/eventos';
import { plantillasConstanciaActivas } from '../../../lib/api/plantillas';

export type Concepto = 'participante' | 'responsable';
export type Filtro = 'asistieron' | 'todos';

export function useActividades(id: string, activo: boolean) {
  return useQuery({
    queryKey: ['actividades-emision', id],
    enabled: activo,
    queryFn: async () => {
      const data = await actividadesEmitibles(id);
      return data;
    },
  });
}

export function useDestinatarios(eventoId: string, filtro: Filtro, concepto: Concepto, activo: boolean) {
  return useQuery({
    queryKey: ['destinatarios', eventoId, filtro, concepto],
    enabled: activo,
    queryFn: async () => {
      const data = await rpc('destinatarios_constancia', {
        p_evento_id: eventoId,
        p_filtro: filtro,
        p_concepto: concepto,
      });
      return data;
    },
  });
}

/** Plantilla de constancia en uso para el objetivo: la suya o la de su raíz (RN-60b). */
export function usePlantillaEnUso(objetivo: string, raiz: string) {
  return useQuery({
    queryKey: ['plantilla-en-uso', objetivo, raiz],
    queryFn: async () => {
      const data = await plantillasConstanciaActivas([...new Set([objetivo, raiz])]);
      return data.find((p) => p.evento_id === objetivo) ?? data.find((p) => p.evento_id === raiz) ?? null;
    },
  });
}

