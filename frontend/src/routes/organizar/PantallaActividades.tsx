// P16 · Gestión de actividades (RF04, RF05; RN-01, 02, 06, 07, 17; 03 §3). Wireframe: lista
// (horario, aforo), «Nueva actividad», «Editar», «Eliminar», asignación de responsable.
// La asignación de responsable llega en el paso 6. Eliminar: solo en borrador y sin
// inscripciones (02); en otro caso, se cancela.
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { rangoFechas } from '../../lib/catalogo';
import type { } from '../../lib/database.types';
import { traducirError } from '../../lib/errores';
import { estaSuspendido, validarEvento, type ErroresEvento, type FormularioEvento } from '../../lib/evento';
import { AvisoError, AvisoExito, useTituloDocumento } from '../cuenta/componentes';
import { EstadoEvento } from '../eventos/comunes';
import { AccionesEstado, aFormulario, CamposEvento, useEsOrganizador, useEvento, type Evento } from './comunes';
import { Icono } from '../../components/Icono';
import { actividadesDe } from '../../lib/api/eventos';
import { actualizarEvento, crearActividad, eliminarEvento } from '../../lib/api/eventos';

function useActividades(padreId: string) {
  return useQuery({
    queryKey: ['actividades', padreId],
    queryFn: async () => {
      const data = await actividadesDe(padreId);
      return data;
    },
  });
}

export function PantallaActividades() {
  const { id = '' } = useParams();
  const padre = useEvento(id);
  const esOrg = useEsOrganizador(id);
  useTituloDocumento(padre.data ? `Actividades · ${padre.data.nombre}` : 'Actividades');

  let contenido;
  if (padre.isPending || esOrg.isPending) contenido = <p role="status">Cargando…</p>;
  else if (padre.isError) contenido = <AvisoError>{traducirError(padre.error)}</AvisoError>;
  else if (!padre.data || !esOrg.data) contenido = <AvisoError>No tienes permiso para esta acción.</AvisoError>;
  else if (!padre.data.es_agrupador)
    contenido = (
      <p className="aviso aviso--neutro">
        <Icono glifo="i" />
        <span>
          «{padre.data.nombre}» no es agrupador. Para agregarle actividades, márcalo como agrupador en{' '}
          <Link className="enlace" to={`/organizar/${id}/editar`}>
            Editar
          </Link>
          .
        </span>
      </p>
    );
  else contenido = <Lista padre={padre.data} />;

  return (
    <main className="pantalla-app contenedor">
      <p className="pantalla-app__volver">
        <Link className="enlace" to={padre.data ? `/organizar/${id}/editar` : '/organizar'}>
          ← {padre.data?.nombre ?? 'Mis eventos'}
        </Link>
      </p>
      {contenido}
    </main>
  );
}

function Lista({ padre }: { padre: Evento }) {
  const actividades = useActividades(padre.id);
  const [nueva, setNueva] = useState(false);
  const [editando, setEditando] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const bloqueado = padre.estado === 'cancelado' || estaSuspendido(padre);

  return (
    <>
      <div className="pantalla-app__encabezado">
        <h1 className="pantalla-app__titulo">Actividades</h1>
        {!bloqueado && !nueva && (
          <button className="boton boton--compacto" type="button" onClick={() => { setNueva(true); setAviso(null); }}>
            Nueva actividad
          </button>
        )}
      </div>
      <p className="pantalla-app__nota">
        {padre.nombre} · {rangoFechas(padre.inicia_en, padre.termina_en)}
        {padre.aforo_maximo && ` · aforo ${padre.aforo_maximo}`}
      </p>
      {padre.estado !== 'publicado' && !bloqueado && (
        <p className="aviso aviso--neutro" role="note">
          <Icono glifo="i" />
          <span>Las actividades se publican cuando el evento está publicado.</span>
        </p>
      )}
      <AvisoExito>{aviso}</AvisoExito>
      {nueva && (
        <FormularioActividad
          padre={padre}
          alTerminar={(msg) => {
            setNueva(false);
            setAviso(msg);
          }}
        />
      )}
      {actividades.isPending && <p role="status">Cargando…</p>}
      {actividades.isError && <AvisoError>{traducirError(actividades.error)}</AvisoError>}
      {actividades.data?.length === 0 && !nueva && (
        <div className="tarjeta vacio">
          <p>Este evento aún no tiene actividades.</p>
          <p className="vacio__nota">Un agrupador necesita al menos una para publicarse.</p>
        </div>
      )}
      {actividades.data && actividades.data.length > 0 && (
        <ul className="lista-tarjetas">
          {actividades.data.map((a) =>
            editando === a.id ? (
              <li key={a.id}>
                <FormularioActividad
                  padre={padre}
                  actividad={a}
                  alTerminar={(msg) => {
                    setEditando(null);
                    setAviso(msg);
                  }}
                />
              </li>
            ) : (
              <li key={a.id} className="tarjeta solicitud">
                <div className="solicitud__cabeza">
                  <h2 className="solicitud__nombre">{a.nombre}</h2>
                  <EstadoEvento estado={a.estado} termina={a.termina_en} />
                </div>
                <p className="solicitud__meta">
                  {rangoFechas(a.inicia_en, a.termina_en)}
                  {a.lugar ? ` · ${a.lugar}` : ' · sin lugar'}
                  {` · ${a.aforo_maximo ? `aforo ${a.aforo_maximo}` : 'sin aforo propio'}`}
                </p>
                {!bloqueado && (
                  <>
                    <AccionesEstado evento={a} padreEstado={padre.estado} />
                    {a.estado !== 'cancelado' && (
                      <div className="acciones">
                        <button className="boton boton--secundario" type="button" onClick={() => { setEditando(a.id); setAviso(null); }}>
                          Editar<span className="solo-lector"> {a.nombre}</span>
                        </button>
                        <Link className="boton boton--secundario" to={`/organizar/${a.id}/sesiones`}>
                          Sesiones<span className="solo-lector"> de {a.nombre}</span>
                        </Link>
                        {a.estado === 'borrador' && <BotonEliminar actividad={a} alEliminar={setAviso} />}
                      </div>
                    )}
                  </>
                )}
              </li>
            ),
          )}
        </ul>
      )}
    </>
  );
}

function FormularioActividad({
  padre,
  actividad,
  alTerminar,
}: {
  padre: Evento;
  actividad?: Evento;
  alTerminar: (mensaje: string | null) => void;
}) {
  const cliente = useQueryClient();
  // Una actividad nueva empieza con las fechas del evento, para ajustar desde ahí.
  const [f, setF] = useState<FormularioEvento>(() =>
    aFormulario(actividad ?? { inicia_en: padre.inicia_en, termina_en: padre.termina_en, tipo: '', requiere_inscripcion: true }),
  );
  const [errores, setErrores] = useState<ErroresEvento>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    setErrorGeneral(null);
    const v = validarEvento(f, padre);
    setErrores(v.errores);
    if (!v.datos) return;
    setEnviando(true);
    try {
      const data = actividad ? await actualizarEvento(actividad.id, v.datos) : await crearActividad(padre.id, v.datos);
      if (data.length === 0) throw new Error('SIN_PERMISO');
      await cliente.invalidateQueries({ queryKey: ['actividades', padre.id] });
      await cliente.invalidateQueries({ queryKey: ['eventos-publicos'] });
      alTerminar(actividad ? 'Actividad guardada.' : 'Actividad creada en borrador.');
    } catch (err) {
      setErrorGeneral(traducirError(err));
    } finally {
      setEnviando(false);
    }
  }

  const prefijo = actividad ? `act-${actividad.id.slice(0, 8)}` : 'act-nueva';
  return (
    <form className="tarjeta formulario" onSubmit={guardar} noValidate aria-labelledby={`${prefijo}-titulo`}>
      <h2 id={`${prefijo}-titulo`} className="formulario__titulo">
        {actividad ? `Editar «${actividad.nombre}»` : 'Nueva actividad'}
      </h2>
      <CamposEvento prefijo={prefijo} f={f} setF={setF} errores={errores} esActividad bloqueado={false} />
      <AvisoError>{errorGeneral}</AvisoError>
      <div className="acciones">
        <button className="boton" type="submit" disabled={enviando}>
          {enviando ? 'Guardando…' : actividad ? 'Guardar' : 'Crear actividad'}
        </button>
        <button className="boton boton--secundario" type="button" onClick={() => alTerminar(null)} disabled={enviando}>
          Cancelar
        </button>
      </div>
    </form>
  );
}

function BotonEliminar({ actividad, alEliminar }: { actividad: Evento; alEliminar: (m: string) => void }) {
  const cliente = useQueryClient();
  const [confirmando, setConfirmando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function eliminar() {
    setError(null);
    let data;
    try {
      data = await eliminarEvento(actividad.id);
    } catch (e) {
      return setError(traducirError(e));
    }
    if (data.length === 0) return setError('No se puede eliminar: tiene inscripciones. Cancélala en su lugar.');
    await cliente.invalidateQueries({ queryKey: ['actividades', actividad.evento_padre_id] });
    alEliminar(`Se eliminó «${actividad.nombre}».`);
  }

  if (!confirmando)
    return (
      <>
        <button className="boton boton--peligro" type="button" onClick={() => setConfirmando(true)}>
          Eliminar<span className="solo-lector"> {actividad.nombre}</span>
        </button>
        <AvisoError>{error}</AvisoError>
      </>
    );
  return (
    <div className="confirmacion" role="alertdialog" aria-labelledby={`elim-${actividad.id}`}>
      <p id={`elim-${actividad.id}`}>¿Eliminar «{actividad.nombre}»? No se puede deshacer.</p>
      <div className="acciones">
        <button className="boton boton--peligro" type="button" onClick={eliminar}>
          Sí, eliminar
        </button>
        <button className="boton boton--secundario" type="button" onClick={() => setConfirmando(false)}>
          No
        </button>
      </div>
      <AvisoError>{error}</AvisoError>
    </div>
  );
}
