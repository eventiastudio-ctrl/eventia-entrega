// Registro manual (RF29, RN-58).
import { rpc } from '../../../lib/api/rpc';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { traducirError } from '../../../lib/errores';
import { formatearHora } from '../../../lib/fechas';
import { buscarInscritos } from '../../../lib/inscripcion';
import { yaAsistioAhora, type ElementoCola, type Precarga } from '../../../lib/offline';
import { AvisoError, CampoTexto } from '../../cuenta/componentes';
import { Icono } from '../../../components/Icono';

export type Coincidencia = { perfil_id: string; nombre: string; correo: string; estado: string; registrado_en: string | null };

// Registro manual (RF29, RN-58); sin conexión busca en la precarga (O12)
export function RegistroManual({
  eventoId,
  enLinea,
  precarga,
  cola,
  ocupado,
  uid,
  alElegir,
}: {
  uid: string;
  eventoId: string;
  enLinea: boolean;
  precarga: Precarga | null;
  cola: ElementoCola[];
  ocupado: boolean;
  alElegir: (perfilId: string) => void;
}) {
  const [texto, setTexto] = useState('');
  const [buscado, setBuscado] = useState<string | null>(null);
  const [elegido, setElegido] = useState<string | null>(null);
  const resultados = useQuery({
    queryKey: ['acceso-buscar', eventoId, buscado],
    enabled: buscado !== null && enLinea,
    retry: false,
    queryFn: async (): Promise<Coincidencia[]> => {
      const data = await rpc('buscar_inscritos', { p_evento_id: eventoId, p_texto: buscado! });
      return data;
    },
  });
  const usaLocal = buscado !== null && precarga !== null && (!enLinea || resultados.isError);
  const locales: Coincidencia[] | undefined = usaLocal
    ? buscarInscritos(precarga.filas, buscado)
        .slice(0, 20)
        .map((f) => {
          const enCola = cola.find((e) => e.perfil_id === f.perfil_id && e.estado_local !== 'rechazada');
          return {
            perfil_id: f.perfil_id,
            nombre: f.nombre,
            correo: f.correo,
            estado: f.inscrito ? 'confirmada' : 'cancelada',
            registrado_en: enCola?.escaneado_en ?? (yaAsistioAhora(precarga, f) ? precarga.descargado_en : null),
          };
        })
    : undefined;
  // RN-51a: nadie se registra a sí mismo, así que no sale en su propia búsqueda.
  const lista = (locales ?? resultados.data)?.filter((x) => x.perfil_id !== uid);

  // RN-58a (D73): si nadie inscrito coincide y lo escrito es un correo completo, se puede
  // buscar esa cuenta fuera de los inscritos para autorizarle una entrada excepcional.
  const [correoFuera, setCorreoFuera] = useState<string | null>(null);
  const esCorreo = buscado !== null && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(buscado);
  const fuera = useQuery({
    queryKey: ['acceso-buscar-correo', eventoId, correoFuera],
    enabled: correoFuera !== null && enLinea,
    retry: false,
    queryFn: async () => {
      const data = await rpc('buscar_perfil_por_correo', { p_evento_id: eventoId, p_correo: correoFuera! });
      return data.filter((x) => x.perfil_id !== uid);
    },
  });

  return (
    <section className="escaner__manual" aria-labelledby="manual-titulo">
      <h2 id="manual-titulo" className="escaner__subtitulo">
        Registro manual
      </h2>
      {usaLocal && <p className="pantalla-app__nota">Sin conexión: se busca en la precarga.</p>}
      <form
        className="escaner__busqueda"
        onSubmit={(e) => {
          e.preventDefault();
          setElegido(null);
          setCorreoFuera(null);
          setBuscado(texto.trim());
        }}
      >
        <CampoTexto id="manual-texto" etiqueta="Nombre o correo" type="search" value={texto} onChange={(e) => setTexto(e.target.value)} />
        <button type="submit" className="boton boton--compacto">
          Buscar
        </button>
      </form>
      {!usaLocal && resultados.isFetching && <p role="status">Buscando…</p>}
      {!usaLocal && resultados.isError && <AvisoError>{traducirError(resultados.error)}</AvisoError>}
      {lista?.length === 0 && <p className="pantalla-app__nota">Nadie inscrito coincide con la búsqueda.</p>}
      {lista?.length === 0 && esCorreo && enLinea && !usaLocal && (
        <div className="tarjeta">
          <p>¿Es alguien sin inscripción? Si el evento permite entradas excepcionales, busca esa cuenta por su correo completo.</p>
          <button type="button" className="boton boton--secundario" onClick={() => setCorreoFuera(buscado)}>
            Buscar fuera de los inscritos
          </button>
          {fuera.isFetching && <p role="status">Buscando…</p>}
          {fuera.isError && <AvisoError>{traducirError(fuera.error)}</AvisoError>}
          {fuera.data?.length === 0 && (
            <p className="pantalla-app__nota">
              No hay una cuenta con ese correo, o este evento no permite entradas excepcionales.
            </p>
          )}
          {fuera.data?.map((x) => (
            <div key={x.perfil_id} className="solicitud">
              <h3 className="solicitud__nombre">{x.nombre}</h3>
              <p className="solicitud__meta">{x.correo} · No inscrito</p>
              <button type="button" className="boton" disabled={ocupado} onClick={() => alElegir(x.perfil_id)}>
                {ocupado ? 'Registrando…' : 'Autorizar entrada excepcional'}
              </button>
            </div>
          ))}
        </div>
      )}
      {lista && lista.length > 0 && (
        <ul className="lista-tarjetas">
          {lista.map((x) => (
            <li key={x.perfil_id} className="tarjeta solicitud">
              <div className="solicitud__cabeza">
                <h3 className="solicitud__nombre">{x.nombre}</h3>
                {x.registrado_en ? (
                  <span className="estado estado--neutro">
                    <Icono glifo="◷" /> {usaLocal ? 'Ya registrado' : `Entró ${formatearHora(x.registrado_en)}`}
                  </span>
                ) : x.estado === 'confirmada' ? (
                  <span className="estado estado--exito">
                    <Icono glifo="✓" /> Inscrito
                  </span>
                ) : (
                  <span className="estado estado--aviso">
                    <Icono glifo="!" /> Canceló
                  </span>
                )}
              </div>
              <p className="solicitud__meta">{x.correo}</p>
              {!x.registrado_en &&
                (elegido === x.perfil_id ? (
                  <div className="acciones">
                    <button type="button" className="boton" disabled={ocupado} onClick={() => alElegir(x.perfil_id)}>
                      {ocupado ? 'Registrando…' : 'Sí, registrar'}
                    </button>
                    <button type="button" className="boton boton--secundario" onClick={() => setElegido(null)}>
                      No
                    </button>
                  </div>
                ) : (
                  <button type="button" className="boton boton--secundario" onClick={() => setElegido(x.perfil_id)}>
                    Registrar entrada<span className="solo-lector"> de {x.nombre}</span>
                  </button>
                ))}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

