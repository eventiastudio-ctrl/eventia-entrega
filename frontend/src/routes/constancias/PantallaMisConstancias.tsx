// P11 · Mis constancias (RF25; RN-61, RN-65) · 03 §12. Wireframe: evento o actividad, folio,
// fecha y «Descargar PDF». La descarga usa una URL firmada de 60 s (K6). Si el organizador
// emitió la constancia pero su PDF aún no se genera, se dice «PDF en preparación». Cada
// constancia enlaza con su verificación pública (D23).
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { Link } from 'react-router';
import { useSesion } from '../../app/sesion';
import { traducirError } from '../../lib/errores';
import { formatearFecha } from '../../lib/fechas';
import { AvisoError, useTituloDocumento } from '../cuenta/componentes';
import { Icono } from '../../components/Icono';
import { rpc } from '../../lib/api/rpc';
import { urlFirmada } from '../../lib/api/almacenamiento';

export const CONCEPTOS: Record<string, string> = {
  participante: 'Participante',
  responsable: 'Responsable de actividad',
};

function useMisConstancias(uid: string) {
  return useQuery({
    queryKey: ['mis-constancias', uid],
    queryFn: async () => {
      const data = await rpc('mis_constancias');
      return data;
    },
  });
}
type Constancia = NonNullable<ReturnType<typeof useMisConstancias>['data']>[number];

export function PantallaMisConstancias() {
  useTituloDocumento('Mis constancias');
  const { sesion } = useSesion();
  const constancias = useMisConstancias(sesion!.user.id);

  return (
    <main className="pantalla-app contenedor">
      <p className="pantalla-app__volver">
        <Link className="enlace" to="/perfil">
          ← Perfil
        </Link>
      </p>
      <h1 className="pantalla-app__titulo">Mis constancias</h1>
      {constancias.isPending && <p role="status">Cargando…</p>}
      {constancias.isError && <AvisoError>{traducirError(constancias.error)}</AvisoError>}
      {constancias.data?.length === 0 && (
        <div className="tarjeta vacio">
          <p>Aún no tienes constancias.</p>
          <p className="vacio__nota">El organizador las emite cuando el evento termina; te llegará un aviso.</p>
        </div>
      )}
      {constancias.data && constancias.data.length > 0 && (
        <>
          <p className="pantalla-app__nota">Cualquiera puede comprobar una constancia con su folio, sin cuenta.</p>
          <ul className="lista-tarjetas">
            {constancias.data.map((c) => (
              <TarjetaConstancia key={c.constancia_id} c={c} />
            ))}
          </ul>
        </>
      )}
    </main>
  );
}

function TarjetaConstancia({ c }: { c: Constancia }) {
  const [descargando, setDescargando] = useState(false);
  const [error, setError] = useState('');

  async function descargar() {
    if (!c.archivo_url) return;
    setDescargando(true);
    setError('');
    let url: string;
    try {
      url = await urlFirmada('constancias', c.archivo_url, 60, `constancia-${c.folio}.pdf`);
    } catch {
      setDescargando(false);
      return setError('No se pudo descargar. Inténtalo de nuevo.');
    }
    setDescargando(false);
    window.location.assign(url);
  }

  return (
    <li className="tarjeta solicitud">
      <div className="solicitud__cabeza">
        <h2 className="solicitud__nombre">{c.evento}</h2>
        <span className="estado estado--exito">
          <Icono glifo="✓" /> Emitida
        </span>
      </div>
      {c.evento_principal && <p className="solicitud__meta">{c.evento_principal}</p>}
      <p className="solicitud__meta">
        {CONCEPTOS[c.concepto] ?? c.concepto} · {formatearFecha(c.emitida_en)}
      </p>
      <p className="constancia__folio">
        Folio <span translate="no">{c.folio}</span>
      </p>
      {error && <AvisoError>{error}</AvisoError>}
      <div className="acciones">
        {c.archivo_url ? (
          <button type="button" className="boton" disabled={descargando} onClick={descargar}>
            {descargando ? 'Descargando…' : 'Descargar PDF'}
            <span className="solo-lector"> de {c.evento}</span>
          </button>
        ) : (
          <p className="estado estado--neutro" role="status">
            <Icono glifo="◷" /> PDF en preparación
          </p>
        )}
        <Link className="enlace" to={`/verificar/${c.folio}`}>
          Ver verificación<span className="solo-lector"> del folio {c.folio}</span>
        </Link>
      </div>
    </li>
  );
}
