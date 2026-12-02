// P15 · Editar evento (RF04, RF05; 03 §3, §15) con P33 · Operación (RF27; RN-54, RN-62).
// Wireframe: nombre, tipo, descripción, sede, fechas, aforo, portada, casillas, estado,
// «Guardar». El estado se cambia con botones (cambiar_estado_evento), no con un selector:
// cada transición tiene reglas (RN-04). «Permite entrada excepcional» y el porcentaje para
// constancia van en «Operación» (configurar_evento, auditado). Solo eventos raíz: las
// actividades se editan en P16.
import { useQueryClient } from '@tanstack/react-query';
import { useId, useState, type ChangeEvent, type FormEvent } from 'react';
import { Link, useParams } from 'react-router';
import { reducirImagen, validarImagen } from '../../lib/avatar';
import { traducirError } from '../../lib/errores';
import { estaSuspendido, validarEvento, type ErroresEvento } from '../../lib/evento';
import { AvisoError, AvisoExito, CampoCasilla, CampoTexto, useTituloDocumento } from '../cuenta/componentes';
import { EstadoEvento, Portada } from '../eventos/comunes';
import { AccionesEstado, aFormulario, CamposEvento, useEsOrganizador, useEvento, type Evento } from './comunes';
import { Icono } from '../../components/Icono';
import { useAhora } from '../../lib/ahora';
import { rpc } from '../../lib/api/rpc';
import { borrarArchivo, subirArchivo } from '../../lib/api/almacenamiento';
import { actualizarEvento, guardarRutaPortada } from '../../lib/api/eventos';

const PORTADA_LADO_MAX = 1600;
const PORTADA_MAX_BYTES = 2 * 1024 * 1024; // límite del bucket (migración 011)

export function PantallaEditarEvento() {
  const { id = '' } = useParams();
  const evento = useEvento(id);
  const esOrg = useEsOrganizador(id);
  useTituloDocumento(evento.data ? `Editar · ${evento.data.nombre}` : 'Editar evento');

  let contenido;
  if (evento.isPending || esOrg.isPending) contenido = <p role="status">Cargando…</p>;
  else if (evento.isError) contenido = <AvisoError>{traducirError(evento.error)}</AvisoError>;
  else if (!evento.data || !esOrg.data) contenido = <AvisoError>No tienes permiso para esta acción.</AvisoError>;
  else if (evento.data.evento_padre_id)
    contenido = (
      <p className="aviso aviso--neutro">
        <Icono glifo="i" />
        <span>
          Es una actividad: se edita en{' '}
          <Link className="enlace" to={`/organizar/${evento.data.evento_padre_id}/actividades`}>
            las actividades de su evento
          </Link>
          .
        </span>
      </p>
    );
  else contenido = <Editor key={evento.data.id} e={evento.data} />;

  return (
    <main className="pantalla-app contenedor-formulario">
      <p className="pantalla-app__volver">
        <Link className="enlace" to="/organizar">
          ← Mis eventos
        </Link>
      </p>
      {contenido}
    </main>
  );
}

function Editor({ e }: { e: Evento }) {
  const suspendido = estaSuspendido(e);
  const terminado = Date.parse(e.termina_en) <= useAhora();
  const soloLectura = e.estado === 'cancelado' || suspendido;
  return (
    <>
      <div className="solicitud__cabeza">
        <h1 className="pantalla-app__titulo">{e.nombre}</h1>
        <EstadoEvento estado={e.estado} termina={e.termina_en} />
      </div>
      {suspendido && (
        <p className="aviso aviso--aviso" role="status">
          <Icono glifo="!" />
          <span>Este evento está suspendido: puedes verlo, pero no cambiarlo.</span>
        </p>
      )}
      {e.estado === 'cancelado' && (
        <p className="aviso aviso--neutro" role="status">
          <Icono glifo="i" />
          <span>El evento está cancelado. Ya no se puede modificar.</span>
        </p>
      )}

      <section className="tarjeta formulario" aria-labelledby="titulo-estado">
        <h2 id="titulo-estado" className="formulario__titulo">
          Estado
        </h2>
        <p className="formulario__nota">
          {e.estado === 'borrador' && 'Solo lo ven tú y tu equipo. Para publicarlo hace falta el lugar' + (e.es_agrupador ? ' y al menos una actividad.' : '.')}
          {terminado && e.estado !== 'borrador' && e.estado !== 'cancelado'
            ? 'Ya terminó: sale en el catálogo como «Finalizado» hasta 15 días después de terminar.'
            : <>
                {e.estado === 'publicado' && 'Aparece en el catálogo y admite inscripciones.'}
                {e.estado === 'cerrado' && 'Sigue en el catálogo, pero ya no admite inscripciones.'}
              </>}
          {e.estado === 'cancelado' && 'Salió del catálogo; los inscritos recibieron un aviso.'}
        </p>
        <AccionesEstado evento={e} />
        {(e.estado === 'publicado' || e.estado === 'cerrado') && !suspendido && (
          <Link className="enlace pantalla-app__accion" to={`/eventos/${e.id}`}>
            Ver en el catálogo
          </Link>
        )}
        {e.es_agrupador && (
          <Link className="boton boton--secundario" to={`/organizar/${e.id}/actividades`}>
            Actividades
          </Link>
        )}
      </section>

      <SeccionPortada e={e} bloqueado={soloLectura} />
      <FormularioDatos e={e} bloqueado={soloLectura} />
      <SeccionOperacion e={e} bloqueado={soloLectura} />
    </>
  );
}

function FormularioDatos({ e, bloqueado }: { e: Evento; bloqueado: boolean }) {
  const cliente = useQueryClient();
  const [f, setF] = useState(() => aFormulario(e));
  const [errores, setErrores] = useState<ErroresEvento>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    setErrorGeneral(null);
    setExito(null);
    const v = validarEvento(f);
    setErrores(v.errores);
    if (!v.datos) return;
    setEnviando(true);
    try {
      const data = await actualizarEvento(e.id, v.datos);
      if (data.length === 0) throw new Error('SIN_PERMISO'); // la RLS no actualizó la fila
      setExito('Cambios guardados.');
      await cliente.invalidateQueries({ queryKey: ['evento', e.id] });
      await cliente.invalidateQueries({ queryKey: ['mis-eventos'] });
      await cliente.invalidateQueries({ queryKey: ['eventos-publicos'] });
    } catch (err) {
      setErrorGeneral(traducirError(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="tarjeta formulario" onSubmit={guardar} noValidate aria-labelledby="titulo-datos">
      <h2 id="titulo-datos" className="formulario__titulo">
        Datos del evento
      </h2>
      {(e.estado === 'publicado' || e.estado === 'cerrado') && (
        <p className="formulario__nota">Si cambias la fecha, la hora o el lugar, se avisa a los inscritos.</p>
      )}
      <CamposEvento prefijo="evento" f={f} setF={setF} errores={errores} esActividad={false} bloqueado={bloqueado} />
      <AvisoError>{errorGeneral}</AvisoError>
      <AvisoExito>{exito}</AvisoExito>
      <button className="boton" type="submit" disabled={enviando || bloqueado}>
        {enviando ? 'Guardando…' : 'Guardar'}
      </button>
    </form>
  );
}

function SeccionPortada({ e, bloqueado }: { e: Evento; bloqueado: boolean }) {
  const cliente = useQueryClient();
  const idArchivo = useId();
  const [error, setError] = useState<string | null>(null);
  const [trabajando, setTrabajando] = useState(false);

  async function guardarRuta(ruta: string | null) {
    const data = await guardarRutaPortada(e.id, ruta);
    if (data.length === 0) throw new Error('SIN_PERMISO');
    await cliente.invalidateQueries({ queryKey: ['evento', e.id] });
    await cliente.invalidateQueries({ queryKey: ['eventos-publicos'] });
  }

  async function elegir(ev: ChangeEvent<HTMLInputElement>) {
    const archivo = ev.target.files?.[0];
    ev.target.value = '';
    if (!archivo) return;
    setError(null);
    const invalida = validarImagen(archivo);
    if (invalida) return setError(invalida);
    setTrabajando(true);
    try {
      const blob = await reducirImagen(archivo, PORTADA_LADO_MAX, PORTADA_MAX_BYTES);
      const ruta = `${e.id}/portada.jpg`;
      await subirArchivo('portadas', ruta, blob, { contentType: 'image/jpeg', reemplazar: true });
      await guardarRuta(ruta);
    } catch (err) {
      setError(err instanceof Error && err.message.startsWith('La imagen') ? err.message : traducirError(err));
    } finally {
      setTrabajando(false);
    }
  }

  async function quitar() {
    if (!e.portada_url) return;
    setError(null);
    setTrabajando(true);
    try {
      await borrarArchivo('portadas', e.portada_url);
      await guardarRuta(null);
    } catch (err) {
      setError(traducirError(err));
    } finally {
      setTrabajando(false);
    }
  }

  return (
    <section className="tarjeta formulario" aria-labelledby="titulo-portada">
      <h2 id="titulo-portada" className="formulario__titulo">
        Portada
      </h2>
      <Portada ruta={e.portada_url} tipo={e.tipo} version={e.actualizado_en} grande />
      <div className="perfil-foto__acciones">
        <label className={`enlace perfil-foto__elegir${bloqueado || trabajando ? ' es-inactivo' : ''}`} htmlFor={idArchivo}>
          {trabajando ? 'Subiendo…' : e.portada_url ? 'Cambiar portada' : 'Subir portada'}
        </label>
        <input
          id={idArchivo}
          className="solo-lector"
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={elegir}
          disabled={bloqueado || trabajando}
        />
        {e.portada_url && (
          <button className="enlace perfil-foto__quitar" type="button" onClick={quitar} disabled={bloqueado || trabajando}>
            Quitar portada
          </button>
        )}
      </div>
      <p className="formulario__nota">JPG, PNG o WebP. Se reduce a 1600 px.</p>
      <AvisoError>{error}</AvisoError>
    </section>
  );
}

function SeccionOperacion({ e, bloqueado }: { e: Evento; bloqueado: boolean }) {
  const cliente = useQueryClient();
  const [excepcional, setExcepcional] = useState(e.permite_entrada_excepcional);
  const [porcentaje, setPorcentaje] = useState(String(e.porcentaje_minimo_constancia));
  const [error, setError] = useState<string | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [exito, setExito] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function guardar(ev: FormEvent) {
    ev.preventDefault();
    setErrorGeneral(null);
    setExito(null);
    const n = Number(porcentaje);
    if (!Number.isInteger(n) || n < 0 || n > 100) return setError('Escribe un número entero de 0 a 100.');
    setError(null);
    setEnviando(true);
    try {
      await rpc('configurar_evento', {
        p_evento_id: e.id,
        p_permite_entrada_excepcional: excepcional,
        p_porcentaje_minimo_constancia: n,
      });
      setExito('Configuración guardada.');
      await cliente.invalidateQueries({ queryKey: ['evento', e.id] });
    } catch (err) {
      setErrorGeneral(traducirError(err));
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form id="operacion" className="tarjeta formulario" onSubmit={guardar} noValidate aria-labelledby="titulo-operacion">
      <h2 id="titulo-operacion" className="formulario__titulo">
        Operación
      </h2>
      <fieldset className="formulario__grupo" disabled={bloqueado}>
        <CampoCasilla
          id="excepcional"
          etiqueta="Permitir entrada excepcional"
          ayuda="En el acceso, deja registrar a alguien sin inscripción si hay cupo, con motivo."
          checked={excepcional}
          onChange={(ev) => setExcepcional(ev.target.checked)}
        />
        <CampoTexto
          id="porcentaje"
          etiqueta="Asistencia mínima para constancia (%)"
          type="number"
          inputMode="numeric"
          min={0}
          max={100}
          step={1}
          ayuda={e.es_agrupador ? 'Porcentaje de actividades a las que debe asistir.' : 'Solo aplica a eventos agrupadores.'}
          value={porcentaje}
          onChange={(ev) => setPorcentaje(ev.target.value)}
          error={error ?? undefined}
        />
      </fieldset>
      <AvisoError>{errorGeneral}</AvisoError>
      <AvisoExito>{exito}</AvisoExito>
      <button className="boton boton--secundario" type="submit" disabled={enviando || bloqueado}>
        {enviando ? 'Guardando…' : 'Guardar configuración'}
      </button>
    </form>
  );
}
