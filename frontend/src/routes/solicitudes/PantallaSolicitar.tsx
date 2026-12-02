// P12 · Solicitar evento (RF02, RF24; RN-13, RN-13a, RN-14; 03 §2). Wireframe: organización,
// «+ Registrar nueva organización», nombre, tipo, descripción, justificación (D37), fechas
// estimadas, «Enviar solicitud». Con ?reenviar=<id> corrige y reenvía una rechazada (RF26, RN-15).
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useDeferredValue, useState, type FormEvent } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { traducirError } from '../../lib/errores';
import {
  TIPOS_EVENTO,
  TIPOS_ORGANIZACION,
  validarSolicitud,
  type ErroresSolicitud,
  type OrganizacionNueva,
} from '../../lib/solicitud';
import { AvisoError, CampoArea, CampoSeleccion, CampoTexto, useTituloDocumento } from '../cuenta/componentes';
import { Icono } from '../../components/Icono';
import { rpc } from '../../lib/api/rpc';
import { solicitudParaReenviar, organizacionesDisponibles } from '../../lib/api/solicitudes';

type Organizacion = { id: string; nombre: string; tipo: string };

const ORG_VACIA: OrganizacionNueva = { nombre: '', tipo: '', correo: '', sitioWeb: '' };

/** Escapa los comodines de ILIKE para buscar el texto tal cual. */
const patron = (texto: string) => `%${texto.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

function useSolicitudAReenviar(id: string | null) {
  return useQuery({
    queryKey: ['solicitud', id],
    enabled: id !== null,
    queryFn: async () => {
      const data = await solicitudParaReenviar(id!);
      return data;
    },
  });
}

export function PantallaSolicitar() {
  const [busqueda] = useSearchParams();
  const idReenvio = busqueda.get('reenviar');
  const original = useSolicitudAReenviar(idReenvio);
  useTituloDocumento(idReenvio ? 'Corregir solicitud' : 'Solicitar evento');

  return (
    <main className="pantalla-app contenedor-formulario">
      <p className="pantalla-app__volver">
        <Link className="enlace" to="/mis-solicitudes">
          ← Mis solicitudes
        </Link>
      </p>
      <h1 className="pantalla-app__titulo">{idReenvio ? 'Corregir y reenviar' : 'Solicitar evento'}</h1>
      {!idReenvio && (
        <p className="pantalla-app__nota">
          Pide autorización para organizar un evento. Un administrador la revisa y, si la aprueba, el evento queda
          en borrador para que lo configures.
        </p>
      )}
      {idReenvio && original.isPending && <p role="status">Cargando…</p>}
      {idReenvio && original.isError && <AvisoError>{traducirError(original.error)}</AvisoError>}
      {idReenvio && original.data?.estado !== undefined && original.data.estado !== 'rechazada' && (
        <AvisoError>Solo puedes reenviar una solicitud rechazada.</AvisoError>
      )}
      {(!idReenvio || original.data?.estado === 'rechazada') && (
        <FormularioSolicitud key={original.data?.id ?? 'nueva'} reenvio={original.data ?? null} />
      )}
    </main>
  );
}

type Original = NonNullable<ReturnType<typeof useSolicitudAReenviar>['data']>;

function FormularioSolicitud({ reenvio }: { reenvio: Original | null }) {
  const navegar = useNavigate();
  const cliente = useQueryClient();
  const [organizacion, setOrganizacion] = useState<Organizacion | null>(reenvio?.organizaciones ?? null);
  const [orgNueva, setOrgNueva] = useState<OrganizacionNueva | null>(null);
  const [nombre, setNombre] = useState(reenvio?.nombre_evento ?? '');
  const [tipo, setTipo] = useState(reenvio?.tipo_evento ?? '');
  const [descripcion, setDescripcion] = useState(reenvio?.descripcion ?? '');
  const [justificacion, setJustificacion] = useState(reenvio?.justificacion ?? '');
  const [inicio, setInicio] = useState(reenvio?.fecha_inicio_estimada ?? '');
  const [fin, setFin] = useState(reenvio?.fecha_fin_estimada ?? '');
  const [errores, setErrores] = useState<ErroresSolicitud>({});
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErrorGeneral(null);
    const v = validarSolicitud({
      organizacionId: organizacion?.id ?? null,
      orgNueva,
      nombre,
      tipo,
      descripcion,
      justificacion,
      inicio,
      fin,
    });
    setErrores(v.errores);
    if (!v.parametros) return;
    setEnviando(true);
    try {
      if (reenvio) await rpc('reenviar_solicitud', { p_solicitud_id: reenvio.id, ...v.parametros });
      else await rpc('crear_solicitud', v.parametros);
      await cliente.invalidateQueries({ queryKey: ['solicitudes'] });
      await cliente.invalidateQueries({ queryKey: ['solicitud'] });
      navegar('/mis-solicitudes', {
        state: { aviso: reenvio ? 'Reenviaste la solicitud. Está pendiente de revisión.' : 'Enviaste la solicitud. Está pendiente de revisión.' },
      });
    } catch (err) {
      const mensaje = traducirError(err);
      setErrorGeneral(mensaje);
    } finally {
      setEnviando(false);
    }
  }

  return (
    <form className="tarjeta formulario" onSubmit={enviar} noValidate aria-label="Datos de la solicitud">
      {reenvio?.observaciones && (
        <p className="aviso aviso--error" role="note">
          <Icono glifo="✕" />
          <span>
            <strong>Observaciones del administrador:</strong> {reenvio.observaciones}
          </span>
        </p>
      )}

      <fieldset className="formulario__grupo">
        <legend className="formulario__subtitulo">Organización</legend>
        {orgNueva ? (
          <>
            <CampoTexto
              id="org-nombre"
              etiqueta="Nombre de la organización"
              maxLength={150}
              value={orgNueva.nombre}
              onChange={(e) => setOrgNueva({ ...orgNueva, nombre: e.target.value })}
              error={errores.orgNombre}
              required
            />
            <CampoSeleccion
              id="org-tipo"
              etiqueta="Tipo de organización"
              opciones={TIPOS_ORGANIZACION}
              vacia="Elige un tipo"
              value={orgNueva.tipo}
              onChange={(e) => setOrgNueva({ ...orgNueva, tipo: e.target.value })}
              error={errores.orgTipo}
              required
            />
            <CampoTexto
              id="org-correo"
              etiqueta="Correo de contacto"
              type="email"
              inputMode="email"
              autoComplete="email"
              value={orgNueva.correo}
              onChange={(e) => setOrgNueva({ ...orgNueva, correo: e.target.value })}
              error={errores.orgCorreo}
              required
            />
            <CampoTexto
              id="org-sitio"
              etiqueta="Sitio web (opcional)"
              type="url"
              inputMode="url"
              placeholder="https://"
              value={orgNueva.sitioWeb}
              onChange={(e) => setOrgNueva({ ...orgNueva, sitioWeb: e.target.value })}
              error={errores.orgSitioWeb}
            />
            <button className="enlace pantalla-app__accion" type="button" onClick={() => setOrgNueva(null)}>
              Elegir una organización existente
            </button>
          </>
        ) : (
          <>
            <BuscadorOrganizacion elegida={organizacion} onElegir={setOrganizacion} error={errores.organizacion} />
            <button
              className="enlace pantalla-app__accion"
              type="button"
              onClick={() => {
                setOrganizacion(null);
                setOrgNueva(ORG_VACIA);
              }}
            >
              + Registrar nueva organización
            </button>
          </>
        )}
      </fieldset>

      <fieldset className="formulario__grupo">
        <legend className="formulario__subtitulo">Evento</legend>
        <CampoTexto
          id="nombre"
          etiqueta="Nombre del evento"
          maxLength={150}
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          error={errores.nombre}
          required
        />
        <CampoSeleccion
          id="tipo"
          etiqueta="Tipo"
          opciones={TIPOS_EVENTO}
          vacia="Elige un tipo"
          value={tipo}
          onChange={(e) => setTipo(e.target.value)}
          error={errores.tipo}
          required
        />
        <CampoArea
          id="descripcion"
          etiqueta="Descripción"
          ayuda="Qué es el evento y a quién va dirigido."
          value={descripcion}
          onChange={(e) => setDescripcion(e.target.value)}
          error={errores.descripcion}
          required
        />
        <CampoArea
          id="justificacion"
          etiqueta="Justificación"
          ayuda="Por qué se solicita y quién lo respalda."
          value={justificacion}
          onChange={(e) => setJustificacion(e.target.value)}
          error={errores.justificacion}
          required
        />
        <div className="formulario__fila">
          <CampoTexto
            id="inicio"
            etiqueta="Inicio estimado"
            type="date"
            value={inicio}
            onChange={(e) => setInicio(e.target.value)}
            error={errores.inicio}
            required
          />
          <CampoTexto
            id="fin"
            etiqueta="Término estimado"
            type="date"
            min={inicio || undefined}
            value={fin}
            onChange={(e) => setFin(e.target.value)}
            error={errores.fin}
            required
          />
        </div>
      </fieldset>

      <AvisoError>{errorGeneral}</AvisoError>
      <button className="boton" type="submit" disabled={enviando}>
        {enviando ? 'Enviando…' : reenvio ? 'Reenviar solicitud' : 'Enviar solicitud'}
      </button>
    </form>
  );
}

/** Buscador de organizaciones activas (D36, vista `organizaciones_disponibles`). */
function BuscadorOrganizacion({
  elegida,
  onElegir,
  error,
}: {
  elegida: Organizacion | null;
  onElegir: (o: Organizacion | null) => void;
  error: string | undefined;
}) {
  const [texto, setTexto] = useState('');
  const buscada = useDeferredValue(texto.trim());
  const resultados = useQuery({
    queryKey: ['organizaciones-disponibles', buscada],
    enabled: buscada.length >= 2,
    staleTime: 60_000,
    queryFn: async (): Promise<Organizacion[]> => {
      const data = await organizacionesDisponibles(patron(buscada));
      return data.filter((o): o is Organizacion => o.id !== null && o.nombre !== null && o.tipo !== null);
    },
  });

  if (elegida) {
    return (
      <div className="organizacion-elegida">
        <div>
          <strong>{elegida.nombre}</strong>
          <small>{TIPOS_ORGANIZACION[elegida.tipo as keyof typeof TIPOS_ORGANIZACION] ?? elegida.tipo}</small>
        </div>
        <button className="enlace" type="button" onClick={() => onElegir(null)}>
          Cambiar
        </button>
      </div>
    );
  }

  return (
    <div className="buscador">
      <CampoTexto
        id="org-buscar"
        etiqueta="Buscar organización"
        type="search"
        placeholder="Escribe al menos 2 letras"
        autoComplete="off"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        error={error}
        aria-controls="org-resultados"
      />
      <div id="org-resultados" className="buscador__resultados" aria-live="polite">
        {buscada.length >= 2 && resultados.isError && <AvisoError>{traducirError(resultados.error)}</AvisoError>}
        {buscada.length >= 2 && resultados.data?.length === 0 && (
          <p className="buscador__vacio">No hay organizaciones con ese nombre. Puedes registrarla.</p>
        )}
        {resultados.data && resultados.data.length > 0 && buscada.length >= 2 && (
          <ul className="buscador__lista" aria-label="Organizaciones encontradas">
            {resultados.data.map((o) => (
              <li key={o.id}>
                <button className="buscador__opcion" type="button" onClick={() => onElegir(o)}>
                  <span>{o.nombre}</span>
                  <small>{TIPOS_ORGANIZACION[o.tipo as keyof typeof TIPOS_ORGANIZACION] ?? o.tipo}</small>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
