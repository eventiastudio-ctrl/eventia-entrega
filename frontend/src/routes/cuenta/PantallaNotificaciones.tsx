// P4 · Notificaciones (RF15; RN-70…72; 03 §14). Wireframe: lista con título, mensaje y
// fecha, leída/no leída y «Marcar como leída». Solo las propias (RLS). Sin push ni correo:
// la lista y el contador se vuelven a pedir al enfocar la app (React Query).
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router';
import { useSesion } from '../../app/sesion';
import { traducirError } from '../../lib/errores';
import { destinoNotificacion, fechaAviso } from '../../lib/notificaciones';
import { AvisoError, useTituloDocumento } from './componentes';
import { rpc } from '../../lib/api/rpc';
import { misNotificaciones } from '../../lib/api/personal';

const LIMITE = 100;

function useNotificaciones(uid: string) {
  return useQuery({
    queryKey: ['notificaciones', uid],
    queryFn: async () => {
      const data = await misNotificaciones(LIMITE);
      return data;
    },
  });
}

export function PantallaNotificaciones() {
  useTituloDocumento('Notificaciones');
  const { sesion } = useSesion();
  const uid = sesion!.user.id;
  const lista = useNotificaciones(uid);
  const cliente = useQueryClient();
  const marcar = useMutation({
    mutationFn: async (id: string | null) => {
      await rpc('marcar_notificacion_leida', id ? { p_id: id } : {});
    },
    onSuccess: () => {
      void cliente.invalidateQueries({ queryKey: ['notificaciones', uid] });
      void cliente.invalidateQueries({ queryKey: ['no-leidas', uid] });
    },
  });

  const noLeidas = lista.data?.filter((n) => !n.leida).length ?? 0;

  return (
    <main className="pantalla-app contenedor">
      <p className="pantalla-app__volver">
        <Link className="enlace" to="/perfil">
          ← Perfil
        </Link>
      </p>
      <div className="pantalla-app__encabezado">
        <h1 className="pantalla-app__titulo">Notificaciones</h1>
        {noLeidas > 0 && (
          <button type="button" className="boton boton--compacto boton--secundario" disabled={marcar.isPending} onClick={() => marcar.mutate(null)}>
            Marcar todas como leídas
          </button>
        )}
      </div>
      {lista.isPending && <p role="status">Cargando…</p>}
      {lista.isError && <AvisoError>{traducirError(lista.error)}</AvisoError>}
      {marcar.isError && <AvisoError>{traducirError(marcar.error)}</AvisoError>}
      {lista.data && (
        <p className="pantalla-app__nota" role="status">
          {noLeidas === 0 ? 'Estás al día.' : noLeidas === 1 ? '1 sin leer.' : `${noLeidas} sin leer.`}
        </p>
      )}
      {lista.data?.length === 0 && (
        <div className="tarjeta vacio">
          <p>Aún no tienes avisos.</p>
          <p className="vacio__nota">Aquí llegan las respuestas a tus solicitudes, tus inscripciones, cambios de eventos y constancias.</p>
        </div>
      )}
      {lista.data && lista.data.length > 0 && (
        <ul className="lista-tarjetas notificaciones">
          {lista.data.map((n) => {
            const destino = destinoNotificacion(n.tipo, n.evento_id);
            return (
              <li key={n.id} className={`tarjeta notificacion${n.leida ? '' : ' notificacion--nuevo'}`}>
                <span className="notificacion__punto" aria-hidden="true" />
                <div className="notificacion__texto">
                  <h2 className="notificacion__titulo">
                    {!n.leida && <span className="solo-lector">Sin leer: </span>}
                    {destino ? (
                      <Link className="notificacion__enlace" to={destino} onClick={() => !n.leida && marcar.mutate(n.id)}>
                        {n.titulo}
                      </Link>
                    ) : (
                      n.titulo
                    )}
                  </h2>
                  <p className="notificacion__mensaje">{n.mensaje}</p>
                  <p className="notificacion__fecha">
                    <time dateTime={n.creado_en}>{fechaAviso(n.creado_en)}</time>
                  </p>
                </div>
                {!n.leida && (
                  <button
                    type="button"
                    className="boton boton--compacto boton--secundario notificacion__marcar"
                    disabled={marcar.isPending}
                    onClick={() => marcar.mutate(n.id)}
                  >
                    Marcar leída<span className="solo-lector">: {n.titulo}</span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {lista.data?.length === LIMITE && <p className="pantalla-app__nota">Se muestran los {LIMITE} avisos más recientes.</p>}
    </main>
  );
}
