// P14 · Mis eventos (RF04). Wireframe: lista con estado, «Editar», «Administrar»,
// «Solicitar nuevo evento». Muestra los eventos donde el usuario tiene alguna membresía.
// «Administrar» se reparte en enlaces directos: Actividades (agrupador), Colaboradores (6) e
// Inscritos (7, para cualquier miembro: RESP en su actividad) y Control de acceso (8, P23:
// cualquier miembro registra asistencia, RN-51). Plantillas y Constancias (10: ORG del raíz;
// constancias solo cuando el evento pudo empezar, D62). Reportes (11, P21: ORG y RESP, no STAFF).
// P22 · Mis actividades asignadas (/mis-actividades) es esta misma lista, solo con las
// membresías de responsable: con Inscritos, Control de acceso, Reportes y «Editar descripción»
// (D67: el RESP solo cambia la descripción de su actividad; lo demás, el ORG).
// Bitácora (12, P32): ORG del raíz (RN-102).
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import { useSesion } from '../../app/sesion';
import { rangoFechas } from '../../lib/catalogo';
import { traducirError } from '../../lib/errores';
import { estaSuspendido } from '../../lib/evento';
import { AvisoError, useTituloDocumento } from '../cuenta/componentes';
import { EstadoEvento, tipoEvento } from '../eventos/comunes';
import { Icono } from '../../components/Icono';
import { misMembresias } from '../../lib/api/personal';

const ROLES: Record<string, string> = {
  organizador_principal: 'Organizador',
  responsable_actividad: 'Responsable',
  personal_apoyo: 'Personal de apoyo',
};

function useMisEventos(uid: string) {
  return useQuery({
    queryKey: ['mis-eventos', uid],
    queryFn: async () => {
      const data = await misMembresias(uid);
      // Un evento puede tener varias membresías del mismo usuario (RN-20): se agrupan.
      const porEvento = new Map<string, { evento: NonNullable<(typeof data)[number]['evento']>; roles: string[] }>();
      for (const m of data) {
        if (!m.evento) continue;
        const actual = porEvento.get(m.evento.id) ?? { evento: m.evento, roles: [] };
        actual.roles.push(m.rol);
        porEvento.set(m.evento.id, actual);
      }
      return [...porEvento.values()].sort((a, b) => Date.parse(a.evento.inicia_en) - Date.parse(b.evento.inicia_en));
    },
  });
}

type EventoTarjeta = {
  id: string;
  nombre: string;
  estado: string;
  evento_padre_id: string | null;
  es_agrupador: boolean;
  requiere_inscripcion: boolean;
};

/** Destinos de administración, en el orden del trabajo: preparar, equipo, puerta, revisar. */
function destinos(e: EventoTarjeta, esOrg: boolean, esResp: boolean, suspendido: boolean) {
  const raiz = !e.evento_padre_id;
  const enCurso = (e.estado === 'publicado' || e.estado === 'cerrado') && !suspendido;
  const lista: { a: string; texto: string; lector: string; si: boolean }[] = [
    { a: `/organizar/${e.id}/editar`, texto: 'Editar evento', lector: e.nombre, si: esOrg && raiz },
    { a: `/organizar/${e.id}/descripcion`, texto: 'Editar descripción', lector: e.nombre, si: esResp && !esOrg && !suspendido && e.estado !== 'cancelado' },
    { a: `/organizar/${e.id}/actividades`, texto: 'Actividades', lector: `de ${e.nombre}`, si: esOrg && e.es_agrupador },
    { a: `/organizar/${e.id}/sesiones`, texto: 'Sesiones', lector: `de ${e.nombre}`, si: esOrg && !e.es_agrupador && e.estado !== 'cancelado' && !suspendido },
    { a: `/organizar/${e.id}/colaboradores`, texto: 'Colaboradores', lector: `de ${e.nombre}`, si: esOrg && raiz },
    { a: `/organizar/${e.id}/inscritos`, texto: 'Inscritos', lector: `de ${e.nombre}`, si: e.es_agrupador || e.requiere_inscripcion },
    { a: `/acceso?de=${e.id}`, texto: 'Control de acceso', lector: `de ${e.nombre}`, si: enCurso },
    { a: `/organizar/${e.id}/conflictos`, texto: 'Conflictos', lector: `de asistencia de ${e.nombre}`, si: esOrg && raiz && enCurso },
    { a: `/organizar/${e.id}/plantillas`, texto: 'Plantillas', lector: `de gafete y constancia de ${e.nombre}`, si: esOrg && raiz && !suspendido && e.estado !== 'cancelado' },
    { a: `/organizar/${e.id}/reportes`, texto: 'Reportes', lector: `de ${e.nombre}`, si: (esOrg || esResp) && e.estado !== 'borrador' },
    { a: `/organizar/${e.id}/emision`, texto: 'Constancias', lector: `de ${e.nombre}`, si: esOrg && raiz && !suspendido && e.estado !== 'cancelado' && e.estado !== 'borrador' },
    { a: `/organizar/${e.id}/bitacora`, texto: 'Bitácora', lector: `de ${e.nombre}`, si: esOrg && raiz },
    { a: `/eventos/${e.id}`, texto: 'Ver en el catálogo', lector: `: ${e.nombre}`, si: enCurso },
  ];
  return lista.filter((d) => d.si);
}

export function PantallaMisEventos({ soloResponsable = false }: { soloResponsable?: boolean }) {
  const titulo = soloResponsable ? 'Mis actividades asignadas' : 'Mis eventos';
  useTituloDocumento(titulo);
  const { sesion } = useSesion();
  const todos = useMisEventos(sesion!.user.id);
  const asignadas = todos.data?.filter((x) => x.roles.includes('responsable_actividad')) ?? [];
  const lista = todos.data && (soloResponsable ? asignadas : todos.data);

  return (
    <main className="pantalla-app contenedor">
      <div className="pantalla-app__encabezado">
        <h1 className="pantalla-app__titulo">{titulo}</h1>
        {!soloResponsable && (
          <Link className="boton boton--compacto" to="/solicitar-evento">
            Solicitar nuevo evento
          </Link>
        )}
      </div>
      {soloResponsable ? (
        <p className="pantalla-app__volver">
          <Link className="enlace" to="/organizar">
            ← Todos mis eventos
          </Link>
        </p>
      ) : (
        asignadas.length > 0 &&
        asignadas.length < (todos.data?.length ?? 0) && (
          <p className="pantalla-app__nota">
            <Link className="enlace" to="/mis-actividades">
              Ver solo mis actividades asignadas ({asignadas.length})
            </Link>
          </p>
        )
      )}
      {todos.isPending && <p role="status">Cargando…</p>}
      {todos.isError && <AvisoError>{traducirError(todos.error)}</AvisoError>}
      {lista?.length === 0 &&
        (soloResponsable ? (
          <div className="tarjeta vacio">
            <p>No tienes actividades asignadas.</p>
            <p className="vacio__nota">Cuando un organizador te designe responsable de una actividad, aparecerá aquí.</p>
          </div>
        ) : (
          <div className="tarjeta vacio">
            <p>Aún no organizas ningún evento.</p>
            <p className="vacio__nota">Solicita uno; cuando un administrador lo apruebe, aparecerá aquí en borrador.</p>
          </div>
        ))}
      {lista && lista.length > 0 && (
        <ul className="lista-tarjetas">
          {lista.map(({ evento: e, roles }) => {
            const esOrg = roles.includes('organizador_principal');
            const esResp = roles.includes('responsable_actividad');
            const suspendido = estaSuspendido(e);
            return (
              <li key={e.id} className="tarjeta solicitud">
                <div className="solicitud__cabeza">
                  <h2 className="solicitud__nombre">{e.nombre}</h2>
                  {suspendido ? (
                    <span className="estado estado--error">
                      <Icono glifo="!" /> Suspendido
                    </span>
                  ) : (
                    <EstadoEvento estado={e.estado} termina={e.termina_en} />
                  )}
                </div>
                <p className="solicitud__meta">
                  {tipoEvento(e.tipo)} · {e.evento_padre_id ? 'Actividad' : e.es_agrupador ? 'Agrupador' : 'Independiente'} ·{' '}
                  {roles.map((r) => ROLES[r] ?? r).join(', ')}
                </p>
                <p className="solicitud__meta">{rangoFechas(e.inicia_en, e.termina_en)}</p>
                <nav aria-label={`Administrar ${e.nombre}`}>
                  <ul className="menu-evento">
                    {destinos(e, esOrg, esResp, suspendido).map((d) => (
                      <li key={d.a}>
                        <Link className="menu-evento__enlace" to={d.a}>
                          <span>
                            {d.texto}
                            <span className="solo-lector"> {d.lector}</span>
                          </span>
                          <Icono glifo="›" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
