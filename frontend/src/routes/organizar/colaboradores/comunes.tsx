// Datos y estados comunes de la pantalla de colaboradores (P17).
import { useQuery } from '@tanstack/react-query';
import {
  
  
  
  
  
  
  
  type EstadoInvitacion,
  
} from '../../../lib/equipo';
import { type Evento } from '../comunes';
import { rpc } from '../../../lib/api/rpc';
import { actividadesAbiertas } from '../../../lib/api/eventos';

export const ESTADOS: Record<EstadoInvitacion, { clase: string; icono: string; texto: string }> = {
  activa: { clase: 'exito', icono: '✓', texto: 'Activa' },
  vencida: { clase: 'neutro', icono: '◷', texto: 'Vencida' },
  agotada: { clase: 'neutro', icono: '■', texto: 'Agotada' },
  revocada: { clase: 'error', icono: '✕', texto: 'Revocada' },
};

export function useActividadesAbiertas(evento: Evento | undefined) {
  return useQuery({
    queryKey: ['actividades', evento?.id, 'abiertas'],
    enabled: !!evento?.es_agrupador,
    queryFn: async () => {
      const data = await actividadesAbiertas(evento!.id);
      return data;
    },
  });
}

export function useEquipo(id: string) {
  return useQuery({
    queryKey: ['equipo', id],
    queryFn: async () => {
      const data = await rpc('equipo_evento', { p_evento_id: id });
      return data;
    },
  });
}

export function useInvitaciones(id: string) {
  return useQuery({
    queryKey: ['invitaciones', id],
    queryFn: async () => {
      const data = await rpc('invitaciones_evento', { p_evento_id: id });
      return data;
    },
  });
}

