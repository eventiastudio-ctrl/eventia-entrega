// Sesión de Supabase Auth disponible para toda la app (RF01, 03 §1). También arranca el modo
// sin conexión (06): al abrir la app purga precargas vencidas y sincroniza la cola del
// usuario; al volver la señal, sincroniza otra vez; al cerrar sesión borra precargas,
// credencial, estado local y la caché de consultas, y conserva la cola (O10, RNF16).
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { AuthChangeEvent, Session } from '@supabase/supabase-js';
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { borrarDatosLocales, purgarVencidas } from '../lib/almacen';
import { sincronizar } from '../lib/sincronizacion';
import { supabase } from '../lib/supabase';
import { enSegundoPlano } from '../lib/segundoPlano';

type EstadoSesion = { sesion: Session | null; cargando: boolean };

/**
 * Al cerrar sesión: borra lo guardado sin conexión y vacía la caché de consultas, para que en un
 * equipo compartido la siguiente persona no vea, ni un momento, datos de la anterior (A-03).
 */
export function limpiarAlSalir(evento: AuthChangeEvent, cliente: QueryClient) {
  if (evento !== 'SIGNED_OUT') return;
  cliente.clear();
  enSegundoPlano(borrarDatosLocales());
}

const ContextoSesion = createContext<EstadoSesion>({ sesion: null, cargando: true });

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoSesion>({ sesion: null, cargando: true });
  const cliente = useQueryClient();

  useEffect(() => {
    let activo = true;
    supabase.auth.getSession().then(({ data }) => {
      if (activo) setEstado({ sesion: data.session, cargando: false });
    });
    const { data } = supabase.auth.onAuthStateChange((evento, sesion) => {
      setEstado({ sesion, cargando: false });
      limpiarAlSalir(evento, cliente);
    });
    return () => {
      activo = false;
      data.subscription.unsubscribe();
    };
  }, [cliente]);

  const uid = estado.sesion?.user.id;
  useEffect(() => {
    if (!uid) return;
    const intentar = () => {
      if (navigator.onLine) enSegundoPlano(sincronizar(uid));
    };
    enSegundoPlano(purgarVencidas());
    intentar();
    window.addEventListener('online', intentar);
    // Reintentos con espera creciente (06): el lote decide qué ya toca enviar.
    const t = window.setInterval(intentar, 30_000);
    return () => {
      window.removeEventListener('online', intentar);
      window.clearInterval(t);
    };
  }, [uid]);

  return <ContextoSesion.Provider value={estado}>{children}</ContextoSesion.Provider>;
}

export function useSesion(): EstadoSesion {
  return useContext(ContextoSesion);
}
