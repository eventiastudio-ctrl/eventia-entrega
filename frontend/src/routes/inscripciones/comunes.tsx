// Piezas de inscripción compartidas por P6/P7, P8 y P9 (RF07, RF08; 03 §5, §6).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useLocation } from 'react-router';
import { useSesion } from '../../app/sesion';
import { traducirError } from '../../lib/errores';
import { formatearFechaHora } from '../../lib/fechas';
import { accionInscripcion, cuposLibres, traslapeCon, type MiInscripcion } from '../../lib/inscripcion';
import { AvisoError, AvisoExito } from '../cuenta/componentes';
import type { useEventosPublicos } from '../eventos/comunes';
import { Icono } from '../../components/Icono';
import { rpc } from '../../lib/api/rpc';
import { misInscripciones } from '../../lib/api/personal';

export type EventoPublico = NonNullable<ReturnType<typeof useEventosPublicos>['data']>[number];

export type Inscripcion = MiInscripcion & {
  id: string;
  lugar: string | null;
  evento_padre_id: string | null;
  padre_nombre: string | null;
  inscrita_en: string;
};

/** Las inscripciones propias, con su evento (RLS: el inscrito lee el evento, E9). */
export function useMisInscripciones() {
  const { sesion } = useSesion();
  const uid = sesion?.user.id;
  return useQuery({
    queryKey: ['mis-inscripciones', uid],
    enabled: !!uid,
    queryFn: async (): Promise<Inscripcion[]> => {
      const data = await misInscripciones(uid!);
      return data
        .filter((i) => i.evento)
        .map((i) => ({
          id: i.id,
          evento_id: i.evento_id,
          estado: i.estado,
          inscrita_en: i.inscrita_en,
          nombre: i.evento!.nombre,
          inicia_en: i.evento!.inicia_en,
          termina_en: i.evento!.termina_en,
          lugar: i.evento!.lugar,
          evento_estado: i.evento!.estado,
          evento_padre_id: i.evento!.evento_padre_id,
          padre_nombre: i.evento!.padre?.nombre ?? null,
        }))
        .sort((a, b) => Date.parse(a.inicia_en) - Date.parse(b.inicia_en));
    },
  });
}

/** Tras inscribirse o cancelar: cupos del catálogo y lista propia. */
export function useRefrescarInscripciones() {
  const cliente = useQueryClient();
  return () =>
    Promise.all([
      cliente.invalidateQueries({ queryKey: ['mis-inscripciones'] }),
      cliente.invalidateQueries({ queryKey: ['eventos-publicos'] }),
    ]);
}

/** Botón de cancelar con confirmación en línea (03 §6). */
export function BotonCancelarInscripcion({
  eventoId,
  nombre,
  alCancelar,
  corto = false,
}: {
  eventoId: string;
  nombre: string;
  alCancelar?: () => void;
  corto?: boolean;
}) {
  const refrescar = useRefrescarInscripciones();
  const [confirmando, setConfirmando] = useState(false);
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function cancelar() {
    setError(null);
    setTrabajando(true);
    try {
      await rpc('cancelar_inscripcion', { p_evento_id: eventoId });
    } catch (e) {
      return setError(traducirError(e));
    } finally {
      setTrabajando(false);
    }
    setConfirmando(false);
    await refrescar();
    alCancelar?.();
  }

  if (!confirmando)
    return (
      <>
        <button className="boton boton--secundario" type="button" onClick={() => setConfirmando(true)}>
          {corto ? 'Cancelar' : 'Cancelar inscripción'}
          <span className="solo-lector">{corto ? ' inscripción' : ''} a {nombre}</span>
        </button>
        <AvisoError>{error}</AvisoError>
      </>
    );
  return (
    <div className="confirmacion" role="alertdialog" aria-labelledby={`canc-${eventoId}`}>
      <p id={`canc-${eventoId}`}>¿Cancelar tu inscripción a «{nombre}»? Tu lugar queda libre para otra persona.</p>
      <div className="acciones">
        <button className="boton boton--peligro" type="button" disabled={trabajando} onClick={cancelar}>
          {trabajando ? 'Cancelando…' : 'Sí, cancelar'}
        </button>
        <button className="boton boton--secundario" type="button" disabled={trabajando} onClick={() => setConfirmando(false)}>
          No
        </button>
      </div>
      <AvisoError>{error}</AvisoError>
    </div>
  );
}

/** Cupos legibles: «12 de 40 lugares libres», «Sin cupo», o nada si no hay aforo. */
export function textoCupos(aforo: number | null, inscritos: number): string | null {
  const libres = cuposLibres(aforo, inscritos);
  if (libres === null) return null;
  return libres === 0 ? 'Sin cupo' : `${libres} de ${aforo} lugares libres`;
}

/** P7 dentro de P6: cupos, mi inscripción y el botón (RF07, RF08; D53, D54). */
export function BloqueInscripcion({ evento, padre }: { evento: EventoPublico; padre?: EventoPublico | undefined }) {
  const { sesion } = useSesion();
  const ubicacion = useLocation();
  const mias = useMisInscripciones();
  const refrescar = useRefrescarInscripciones();
  const [trabajando, setTrabajando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const mia = mias.data?.find((m) => m.evento_id === evento.id);
  const yoCuento = !!padre && !!mias.data?.some((m) => m.evento_padre_id === padre.id && m.estado === 'confirmada');
  const accion = accionInscripcion(evento, {
    sesion: !!sesion,
    miEstado: mia?.estado ?? null,
    padre: padre ? { aforo_maximo: padre.aforo_maximo, inscritos: padre.inscritos, yoCuento } : null,
  });
  const choque = accion === 'inscribirme' && mias.data ? traslapeCon(evento, mias.data) : null;
  if (accion === 'ninguna') return null;

  async function inscribirme() {
    setError(null);
    setAviso(null);
    setTrabajando(true);
    try {
      await rpc('inscribirse', { p_evento_id: evento.id });
    } catch (e) {
      setError(traducirError(e));
      setTrabajando(false);
      await refrescar(); // el cupo pudo cambiar mientras tanto
      return;
    }
    setTrabajando(false);
    setAviso('Listo: quedaste inscrito. Lo verás en Mis inscripciones y en tu calendario.');
    await refrescar();
  }

  const cupos = textoCupos(evento.aforo_maximo, evento.inscritos);
  const estado =
    mia?.estado === 'confirmada' ? (
      <span className="estado estado--exito">
        <Icono glifo="✓" /> Inscrito
      </span>
    ) : (
      <span className="estado estado--neutro">
        <Icono glifo="○" /> No inscrito
      </span>
    );

  return (
    <section className="tarjeta inscripcion" aria-labelledby="insc-titulo">
      <h2 id="insc-titulo" className="solo-lector">
        Inscripción
      </h2>
      {accion === 'libre' ? (
        <p className="inscripcion__nota">Entrada libre: no necesitas inscribirte, presenta tu gafete en la entrada.</p>
      ) : (
        <>
          <div className="inscripcion__fila">
            {cupos ? <p className="inscripcion__cupos">{cupos}</p> : <p className="inscripcion__cupos">Sin límite de lugares</p>}
            {sesion && estado}
          </div>
          {accion === 'iniciar-sesion' && (
            <Link className="boton" to={`/login?siguiente=${encodeURIComponent(ubicacion.pathname)}`}>
              Inicia sesión para inscribirte
            </Link>
          )}
          {accion === 'inscribirme' &&
            (choque ? (
              <p className="aviso aviso--neutro" role="note">
                <Icono glifo="!" />
                <span>
                  Se traslapa con «{choque.nombre}» ({formatearFechaHora(choque.inicia_en)}), en la que ya estás inscrito.
                  Cancela esa para inscribirte aquí.
                </span>
              </p>
            ) : (
              <button className="boton" type="button" disabled={trabajando} onClick={inscribirme}>
                {trabajando ? 'Inscribiendo…' : 'Inscribirme'}
              </button>
            ))}
          {accion === 'cancelar' && <BotonCancelarInscripcion eventoId={evento.id} nombre={evento.nombre} alCancelar={() => setAviso(null)} />}
          {accion === 'inscrito' && <p className="inscripcion__nota">Ya empezó: presenta tu gafete en la entrada.</p>}
          {accion === 'sin-cupo' && (
            <button className="boton" type="button" disabled>
              Sin cupo
            </button>
          )}
          {accion === 'evento-lleno' && (
            <p className="inscripcion__nota">El evento alcanzó su aforo general: ya no admite participantes nuevos.</p>
          )}
          {accion === 'cerrada' && <p className="inscripcion__nota">Las inscripciones están cerradas.</p>}
          {accion === 'en-curso' && (
            <p className="inscripcion__nota">
              Ya empezó: las inscripciones cerraron al inicio. Si llegas, pide al personal una entrada excepcional (si el evento la permite).
            </p>
          )}
          <AvisoExito>{aviso}</AvisoExito>
          <AvisoError>{error}</AvisoError>
        </>
      )}
    </section>
  );
}
