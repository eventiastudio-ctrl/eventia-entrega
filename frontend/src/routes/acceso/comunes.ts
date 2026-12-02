// Datos compartidos de control de acceso (P23, P24, P27).
import { useQuery } from '@tanstack/react-query';
import { useEffect, useState } from 'react';
import { leerCola } from '../../lib/almacen';
import type { ElementoCola } from '../../lib/offline';
import { EVENTO_COLA } from '../../lib/sincronizacion';
import { actividadesDeAgrupadores, eventosDeMiembro, eventosPorIds, sesionesDeEventos } from '../../lib/api/eventos';

export type UnidadAcceso = {
  id: string;
  nombre: string;
  lugar: string | null;
  evento_padre_id: string | null;
  es_agrupador: boolean;
  requiere_inscripcion: boolean;
  estado: string;
  inicia_en: string;
  termina_en: string;
  aforo_maximo: number | null;
  suspendido_en: string | null;
  padre: string | null;
  /** D77: las sesiones diarias, si el evento las tiene (la ventana de acceso es la de cada una). */
  sesiones: { id: string; inicia_en: string; termina_en: string }[];
};

/**
 * Lo que el usuario puede escanear (RN-51): las actividades de los raíces donde es ORG o
 * STAFF, los eventos autónomos donde es miembro y las actividades donde es RESP. El
 * agrupador no registra asistencia: se escanea por actividad.
 */
export function useUnidadesAcceso(uid: string) {
  return useQuery({
    queryKey: ['acceso-unidades', uid],
    queryFn: async (): Promise<UnidadAcceso[]> => {
      const m = await eventosDeMiembro(uid);
      const propios = m.flatMap((x) => (x.evento ? [x.evento] : []));
      const raices = propios.filter((e) => e.es_agrupador);
      let hijas: typeof propios = [];
      if (raices.length > 0) {
        hijas = await actividadesDeAgrupadores(raices.map((r) => r.id));
      }
      const padres = new Map(raices.map((r) => [r.id, r]));
      const faltan = [...new Set(propios.filter((e) => e.evento_padre_id && !padres.has(e.evento_padre_id)).map((e) => e.evento_padre_id!))];
      if (faltan.length > 0) {
        for (const r of await eventosPorIds(faltan)) padres.set(r.id, r);
      }
      const ids = [...new Set([...propios, ...hijas].filter((e) => !e.es_agrupador).map((e) => e.id))];
      const porEvento = new Map<string, UnidadAcceso['sesiones']>();
      if (ids.length > 0) {
        for (const x of await sesionesDeEventos(ids)) {
          if (!x.id || !x.evento_id || !x.inicia_en || !x.termina_en) continue;
          porEvento.set(x.evento_id, [...(porEvento.get(x.evento_id) ?? []), { id: x.id, inicia_en: x.inicia_en, termina_en: x.termina_en }]);
        }
      }
      const unicas = new Map<string, UnidadAcceso>();
      for (const e of [...propios, ...hijas]) {
        if (e.es_agrupador) continue;
        const padre = e.evento_padre_id ? padres.get(e.evento_padre_id) : undefined;
        unicas.set(e.id, {
          ...e,
          padre: padre?.nombre ?? null,
          sesiones: porEvento.get(e.id) ?? [],
          suspendido_en: e.suspendido_en ?? padre?.suspendido_en ?? null,
          estado: padre && !['publicado', 'cerrado'].includes(padre.estado) ? padre.estado : e.estado,
        });
      }
      return [...unicas.values()];
    },
  });
}

// --- Modo sin conexión (paso 9) -----------------------------------------------------------

export function useEnLinea() {
  const [enLinea, setEnLinea] = useState(() => navigator.onLine);
  useEffect(() => {
    const si = () => setEnLinea(true);
    const no = () => setEnLinea(false);
    window.addEventListener('online', si);
    window.addEventListener('offline', no);
    return () => {
      window.removeEventListener('online', si);
      window.removeEventListener('offline', no);
    };
  }, []);
  return enLinea;
}

/** Cola local del usuario (RNF17), al día con cada cambio (avisarCola). */
export function useCola(uid: string, eventoId?: string) {
  const [cola, setCola] = useState<ElementoCola[]>([]);
  useEffect(() => {
    let activo = true;
    const cargar = () =>
      void leerCola().then((todo) => {
        if (activo)
          setCola(
            todo
              .filter((e) => e.registrado_por === uid && (!eventoId || e.evento_id === eventoId))
              .sort((a, b) => Date.parse(b.escaneado_en) - Date.parse(a.escaneado_en)),
          );
      });
    cargar();
    window.addEventListener(EVENTO_COLA, cargar);
    return () => {
      activo = false;
      window.removeEventListener(EVENTO_COLA, cargar);
    };
  }, [uid, eventoId]);
  return cola;
}
