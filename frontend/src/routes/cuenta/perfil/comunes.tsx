// Tipo y datos comunes de Mi perfil (P3).
import { useQuery } from '@tanstack/react-query';
import { urlFirmada } from '../../../lib/api/almacenamiento';
import { perfilPropio } from '../../../lib/api/perfiles';

export type Perfil = {
  id: string;
  nombre_completo: string;
  correo: string;
  telefono: string | null;
  avatar_url: string | null;
  suspendido_en: string | null;
};

export function usePerfil(uid: string) {
  return useQuery({
    queryKey: ['perfil', uid],
    queryFn: async (): Promise<Perfil> => {
      const data = await perfilPropio(uid);
      return data;
    },
  });
}

export function useUrlAvatar(ruta: string | null) {
  return useQuery({
    queryKey: ['avatar', ruta],
    enabled: ruta !== null,
    staleTime: 50 * 60_000,
    queryFn: () => urlFirmada('avatares', ruta!, 3600),
  });
}


