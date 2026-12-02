// Hooks de datos del escáner: unidad de acceso, contador y precarga sin conexión (RF23).
import { rpc } from '../../../lib/api/rpc';
import { useQuery } from '@tanstack/react-query';
import { useCallback, useEffect, useState } from 'react';
import {
  actualizarEstadoSync,
  guardarPrecarga,
  leerEstadoSync,
  leerPrecarga,
  purgarVencidas,
  type EstadoSync,
} from '../../../lib/almacen';
import { codigoDeError, traducirError } from '../../../lib/errores';
import { type Precarga } from '../../../lib/offline';
import { EVENTO_COLA } from '../../../lib/sincronizacion';
import { unidadDeAcceso } from '../../../lib/api/eventos';
import { contarAsistencias, contarInscritosConfirmados } from '../../../lib/api/eventos';

export function useUnidad(id: string) {
  return useQuery({
    queryKey: ['acceso-unidad', id],
    enabled: id !== '',
    retry: false,
    queryFn: async () => {
      const data = await unidadDeAcceso(id);
      return data;
    },
  });
}

/** `sesionId`: undefined = evento sin sesiones; null = con sesiones pero ninguna abierta ahora (D77). */
export function useContador(id: string, requiere: boolean | undefined, enLinea: boolean, sesionId?: string | null) {
  return useQuery({
    queryKey: ['acceso-contador', id, sesionId ?? null],
    enabled: id !== '' && requiere !== undefined && enLinea,
    retry: false,
    queryFn: async () => {
      const [registrados, inscritos] = await Promise.all([
        sesionId === null ? 0 : contarAsistencias(id, sesionId),
        requiere ? contarInscritosConfirmados(id) : null,
      ]);
      return { registrados, inscritos };
    },
  });
}

/** Precarga de la actividad (RF23): se descarga al abrir con conexión y queda en IndexedDB. */
export function usePrecarga(eventoId: string) {
  const [precarga, setPrecarga] = useState<Precarga | null | undefined>(undefined);
  const [estado, setEstado] = useState<EstadoSync | undefined>(undefined);
  const [descargando, setDescargando] = useState(false);
  const [error, setError] = useState('');

  const descargar = useCallback(async () => {
    setDescargando(true);
    setError('');
    let data;
    try {
      data = await rpc('snapshot_actividad', { p_evento_id: eventoId });
    } catch (e) {
      setDescargando(false);
      // Sin red se sigue con la precarga guardada; un error del servidor sí se muestra.
      if (codigoDeError(e) !== null) setError(traducirError(e));
      return;
    }
    setDescargando(false);
    const p = { ...(data as Omit<Precarga, 'evento_id'>), evento_id: eventoId } as Precarga;
    await guardarPrecarga(p);
    await actualizarEstadoSync(eventoId, { ultima_precarga: p.descargado_en });
    setPrecarga(p);
    setEstado(await leerEstadoSync(eventoId));
  }, [eventoId]);

  useEffect(() => {
    if (!eventoId) return;
    let activo = true;
    void (async () => {
      await purgarVencidas();
      const [p, e] = await Promise.all([leerPrecarga(eventoId), leerEstadoSync(eventoId)]);
      if (!activo) return;
      setPrecarga(p ?? null);
      setEstado(e);
      if (navigator.onLine) await descargar();
    })();
    return () => {
      activo = false;
    };
  }, [eventoId, descargar]);

  // Al sincronizar cambian la última sincronización y la precarga (RNF20, RNF16 b).
  useEffect(() => {
    const recargar = () =>
      void Promise.all([leerEstadoSync(eventoId), leerPrecarga(eventoId)]).then(([e, p]) => {
        setEstado(e);
        setPrecarga(p ?? null);
      });
    window.addEventListener(EVENTO_COLA, recargar);
    return () => window.removeEventListener(EVENTO_COLA, recargar);
  }, [eventoId]);

  return { precarga, estado, descargar, descargando, error };
}
