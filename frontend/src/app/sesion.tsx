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

// La sesión (quién tiene la cuenta abierta, o nadie) y si todavía se está revisando.
type EstadoSesion = { sesion: Session | null; cargando: boolean };

/**
 * Al cerrar sesión: borra lo guardado sin conexión y vacía la caché de consultas, para que en un
 * equipo compartido la siguiente persona no vea, ni un momento, datos de la anterior (A-03).
 */
export function limpiarAlSalir(evento: AuthChangeEvent, cliente: QueryClient) {
  // Solo actúa cuando la persona cerró sesión; otros avisos se ignoran.
  if (evento !== 'SIGNED_OUT') return;
  cliente.clear();
  // "En segundo plano": el borrado se lanza sin hacer esperar a la pantalla.
  enSegundoPlano(borrarDatosLocales());
}

// Al principio se asume "sin sesión y cargando", hasta que se sepa la verdad.
const ContextoSesion = createContext<EstadoSesion>({ sesion: null, cargando: true });

// Envuelve la app y le da a cualquier pantalla acceso a la sesión actual.
export function ProveedorSesion({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<EstadoSesion>({ sesion: null, cargando: true });
  const cliente = useQueryClient();

  // Parte 1: averiguar quién tiene la sesión y mantenerlo al día.
  useEffect(() => {
    // Evita actualizar la pantalla si el componente ya se cerró antes de que llegara la respuesta.
    let activo = true;
    // Al abrir la app, pregunta si ya había una sesión guardada.
    supabase.auth.getSession().then(({ data }) => {
      if (activo) setEstado({ sesion: data.session, cargando: false });
    });
    // Después se queda "escuchando": cada vez que alguien entra, sale o se renueva
    // la sesión, actualiza el estado y, si fue un cierre, limpia los datos.
    const { data } = supabase.auth.onAuthStateChange((evento, sesion) => {
      setEstado({ sesion, cargando: false });
      limpiarAlSalir(evento, cliente);
    });
    // Al terminar, deja de escuchar para no dejar nada colgado.
    return () => {
      activo = false;
      data.subscription.unsubscribe();
    };
  }, [cliente]);

  // Parte 2: el modo sin conexión. Solo corre cuando hay una persona con sesión.
  const uid = estado.sesion?.user.id;
  useEffect(() => {
    if (!uid) return;
    // Envía lo que quedó pendiente de guardar mientras no había internet,
    // pero solo si ahora sí hay conexión.
    const intentar = () => {
      if (navigator.onLine) enSegundoPlano(sincronizar(uid));
    };
    // Al abrir: borra descargas viejas e intenta sincronizar de una vez.
    enSegundoPlano(purgarVencidas());
    intentar();
    // Cuando regresa la señal, vuelve a intentar.
    window.addEventListener('online', intentar);
    // Reintentos con espera creciente (06): el lote decide qué ya toca enviar.
    // Además, cada 30 segundos revisa si hay algo pendiente; la propia sincronización
    // decide qué elementos ya les toca reintentarse.
    const t = window.setInterval(intentar, 30_000);
    // Al cerrar sesión, deja de escuchar y de repetir.
    return () => {
      window.removeEventListener('online', intentar);
      window.clearInterval(t);
    };
  }, [uid]);

  return <ContextoSesion.Provider value={estado}>{children}</ContextoSesion.Provider>;
}

// Atajo para que cualquier pantalla lea la sesión actual.
export function useSesion(): EstadoSesion {
  return useContext(ContextoSesion);
}
