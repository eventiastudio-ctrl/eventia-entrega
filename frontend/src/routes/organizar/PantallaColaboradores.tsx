// P17 · Colaboradores e invitaciones (RF06, RF21, RF17; RN-20…27; 03 §4, §17; D50–D52).
// Wireframe: «Generar código» (rol, usos, vencimiento), lista de códigos con estado y
// «Revocar», colaboradores que canjearon. Se agregan «Designar responsable» (RF21) y
// «Retirar» (RF17), que el wireframe dejaba como pregunta abierta.
// Todo pasa por RPC: la BD exige ORG, evento no suspendido y, para sumar gente, no cancelado.
import { Link, useParams } from 'react-router';
import { traducirError } from '../../lib/errores';
import { estaSuspendido } from '../../lib/evento';
import { AvisoError, useTituloDocumento } from '../cuenta/componentes';
import { useEsOrganizador, useEvento, type Evento } from './comunes';
import { Icono } from '../../components/Icono';
import { GenerarCodigo } from './colaboradores/GenerarCodigo';
import { DesignarResponsable } from './colaboradores/DesignarResponsable';
import { ListaCodigos } from './colaboradores/ListaCodigos';
import { ListaEquipo } from './colaboradores/ListaEquipo';
import { useActividadesAbiertas } from './colaboradores/comunes';

export function PantallaColaboradores() {
  const { id = '' } = useParams();
  const evento = useEvento(id);
  const esOrg = useEsOrganizador(id);
  useTituloDocumento(evento.data ? `Colaboradores · ${evento.data.nombre}` : 'Colaboradores');

  let contenido;
  if (evento.isPending || esOrg.isPending) contenido = <p role="status">Cargando…</p>;
  else if (evento.isError) contenido = <AvisoError>{traducirError(evento.error)}</AvisoError>;
  else if (!evento.data || !esOrg.data || evento.data.evento_padre_id)
    contenido = <AvisoError>No tienes permiso para esta acción.</AvisoError>;
  else contenido = <Contenido evento={evento.data} />;

  return (
    <main className="pantalla-app contenedor">
      <p className="pantalla-app__volver">
        <Link className="enlace" to="/organizar">
          ← Mis eventos
        </Link>
      </p>
      {contenido}
    </main>
  );
}

function Contenido({ evento }: { evento: Evento }) {
  const actividades = useActividadesAbiertas(evento);
  const suspendido = estaSuspendido(evento);
  const cancelado = evento.estado === 'cancelado';
  // Destinos de un responsable (RN-25): las actividades de un agrupador o el evento autónomo.
  const destinos: Record<string, string> = evento.es_agrupador
    ? Object.fromEntries((actividades.data ?? []).map((a) => [a.id, a.nombre]))
    : { [evento.id]: evento.nombre };

  return (
    <>
      <h1 className="pantalla-app__titulo">Colaboradores</h1>
      <p className="pantalla-app__nota">
        {evento.nombre}. El personal de apoyo registra asistencia en todo el evento; un responsable, solo en su actividad.
      </p>
      {suspendido && (
        <p className="aviso aviso--error" role="note">
          <Icono glifo="!" />
          <span>Este evento está suspendido: el equipo no se puede cambiar.</span>
        </p>
      )}
      {cancelado && !suspendido && (
        <p className="aviso aviso--neutro" role="note">
          <Icono glifo="i" />
          <span>El evento fue cancelado: ya no admite colaboradores nuevos. Puedes retirar a los que tiene.</span>
        </p>
      )}
      {!suspendido && !cancelado && (
        <div className="equipo__formularios">
          <GenerarCodigo evento={evento} destinos={destinos} />
          <DesignarResponsable evento={evento} destinos={destinos} />
        </div>
      )}
      <ListaCodigos evento={evento} bloqueado={suspendido} />
      <ListaEquipo evento={evento} bloqueado={suspendido} />
    </>
  );
}
