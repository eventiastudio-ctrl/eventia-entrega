// P30 · Supervisión (RF18, RF32; RN-91, RN-93…95; 03 §18). Wireframe: pestañas
// Organizaciones · Eventos · Usuarios, buscador y lista con nombre, tipo y estado. La pregunta
// del wireframe («¿solo lectura o también bloquear?») la responde RN-93: suspender y reactivar
// con motivo. Datos mínimos (RN-91): nunca teléfono ni credencial. Pestaña y búsqueda van en la
// URL (?ver=&q=). Se muestran hasta 50 resultados por búsqueda.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { Link, useSearchParams } from 'react-router';
import { useSesion } from '../../app/sesion';
import { Icono } from '../../components/Icono';
import { estadoSuspensionEvento, limpiarBusqueda } from '../../lib/administracion';
import { codigoDeError, traducirError } from '../../lib/errores';
import { formatearFechaHora } from '../../lib/fechas';
import { TIPOS_ORGANIZACION } from '../../lib/solicitud';
import { AvisoError, AvisoExito, CampoArea, CampoTexto, useTituloDocumento } from '../cuenta/componentes';
import { EstadoEvento, tipoEvento } from '../eventos/comunes';
import { MenuAdmin } from './MenuAdmin';
import { rpc } from '../../lib/api/rpc';
import { buscarEventos, buscarOrganizaciones, buscarPerfiles } from '../../lib/api/administracion';

type Entidad = 'organizacion' | 'evento' | 'usuario';
const PESTANAS: { ver: Entidad; texto: string }[] = [
  { ver: 'organizacion', texto: 'Organizaciones' },
  { ver: 'evento', texto: 'Eventos' },
  { ver: 'usuario', texto: 'Usuarios' },
];
const LIMITE = 50;

type Fila = {
  id: string;
  nombre: string;
  meta: string[];
  suspension: { motivo: string | null; desde: string } | null;
  /** Suspendido por otra entidad (RN-94): se reactiva allá. */
  heredada?: string;
  estado?: { estado: string; termina: string };
  enlace?: string;
};

async function buscar(ver: Entidad, q: string): Promise<{ filas: Fila[]; total: number }> {
  const patron = q ? `%${q}%` : null;
  if (ver === 'organizacion') {
    const { filas: data, total } = await buscarOrganizaciones(patron, LIMITE);
    return {
      total,
      filas: data.map((o) => ({
        id: o.id,
        nombre: o.nombre,
        meta: [TIPOS_ORGANIZACION[o.tipo as keyof typeof TIPOS_ORGANIZACION] ?? o.tipo, o.correo_contacto],
        suspension: o.suspendido_en ? { motivo: o.motivo_suspension, desde: o.suspendido_en } : null,
      })),
    };
  }
  if (ver === 'evento') {
    const { filas: data, total } = await buscarEventos(patron, LIMITE);
    return {
      total,
      filas: data.map((e) => {
        const s = estadoSuspensionEvento(e);
        return {
          id: e.id,
          nombre: e.nombre,
          meta: [
            tipoEvento(e.tipo),
            e.padre ? `Actividad de «${e.padre.nombre}»` : (e.organizacion?.nombre ?? ''),
            formatearFechaHora(e.inicia_en),
          ],
          suspension: s.tipo === 'propio' ? { motivo: s.motivo, desde: s.desde } : null,
          heredada:
            s.tipo === 'raiz' ? 'Suspendido por su evento principal' : s.tipo === 'organizacion' ? 'Suspendido por su organización' : undefined,
          estado: { estado: e.estado, termina: e.termina_en },
          enlace: `/eventos/${e.id}`,
        };
      }),
    };
  }
  const { filas: data, total } = await buscarPerfiles(q, LIMITE);
  return {
    total,
    filas: data.map((p) => ({
      id: p.id,
      nombre: p.nombre_completo,
      meta: [p.correo, ...(p.rol_plataforma === 'administrador' ? ['Administrador'] : [])],
      suspension: p.suspendido_en ? { motivo: p.motivo_suspension, desde: p.suspendido_en } : null,
    })),
  };
}

function TarjetaEntidad({ ver, fila, esYo, onHecho }: { ver: Entidad; fila: Fila; esYo: boolean; onHecho: (texto: string) => void }) {
  const [abierto, setAbierto] = useState(false);
  const [motivo, setMotivo] = useState('');
  const [errorMotivo, setErrorMotivo] = useState<string | null>(null);
  const cliente = useQueryClient();
  const accion = useMutation({
    mutationFn: async (tipo: 'suspender' | 'reactivar') => {
      if (tipo === 'suspender') await rpc('suspender', { p_entidad: ver, p_id: fila.id, p_motivo: motivo });
      else await rpc('reactivar', { p_entidad: ver, p_id: fila.id });
      return tipo;
    },
    onSuccess: (tipo) => {
      setAbierto(false);
      setMotivo('');
      void cliente.invalidateQueries({ queryKey: ['supervision'] });
      onHecho(`«${fila.nombre}» ${tipo === 'suspender' ? 'quedó suspendido' : 'se reactivó'}.`);
    },
    onError: (e) => {
      if (codigoDeError(e) === 'MOTIVO_REQUERIDO') setErrorMotivo(traducirError(e));
    },
  });

  function enviar(ev: FormEvent) {
    ev.preventDefault();
    if (!motivo.trim()) {
      setErrorMotivo('Escribe el motivo: es obligatorio.');
      return;
    }
    setErrorMotivo(null);
    accion.mutate('suspender');
  }

  const idMotivo = `motivo-${fila.id}`;
  return (
    <li className="tarjeta solicitud supervision__fila">
      <div className="solicitud__cabeza">
        <h2 className="solicitud__nombre">{fila.enlace ? <Link className="supervision__enlace" to={fila.enlace}>{fila.nombre}</Link> : fila.nombre}</h2>
        {fila.suspension ? (
          <span className="estado estado--error">
            <Icono glifo="!" /> Suspendido
          </span>
        ) : fila.heredada ? (
          <span className="estado estado--aviso">
            <Icono glifo="!" /> Suspendido
          </span>
        ) : fila.estado ? (
          <EstadoEvento estado={fila.estado.estado} termina={fila.estado.termina} />
        ) : (
          <span className="estado estado--exito">
            <Icono glifo="✓" /> Activo
          </span>
        )}
      </div>
      <p className="solicitud__meta supervision__meta">{fila.meta.filter(Boolean).join(' · ')}</p>
      {fila.suspension && (
        <p className="supervision__motivo">
          Desde el {formatearFechaHora(fila.suspension.desde)}. Motivo: {fila.suspension.motivo}
        </p>
      )}
      {fila.heredada && <p className="supervision__motivo">{fila.heredada}: se reactiva desde allá.</p>}
      {accion.isError && codigoDeError(accion.error) !== 'MOTIVO_REQUERIDO' && <AvisoError>{traducirError(accion.error)}</AvisoError>}
      {fila.suspension ? (
        <div className="acciones">
          <button type="button" className="boton boton--compacto boton--secundario" disabled={accion.isPending} onClick={() => accion.mutate('reactivar')}>
            {accion.isPending ? 'Reactivando…' : 'Reactivar'}
            <span className="solo-lector"> {fila.nombre}</span>
          </button>
        </div>
      ) : esYo ? (
        <p className="supervision__motivo">Es tu cuenta: no puedes suspenderte.</p>
      ) : abierto ? (
        <form className="confirmacion" onSubmit={enviar} aria-label={`Suspender ${fila.nombre}`}>
          <p>
            {ver === 'usuario'
              ? 'Podrá entrar y ver sus datos, pero no podrá inscribirse ni hacer cambios, y su credencial no abrirá accesos.'
              : ver === 'evento'
                ? 'Sale del catálogo y no admite inscripciones ni escaneos. Su equipo lo verá en solo lectura. No se borra nada.'
                : 'Todos sus eventos salen del catálogo y no admiten inscripciones ni escaneos. No se borra nada.'}
          </p>
          <CampoArea
            id={idMotivo}
            etiqueta="Motivo"
            ayuda="Obligatorio. Queda en la bitácora y lo ve el equipo del evento."
            rows={2}
            value={motivo}
            onChange={(e) => setMotivo(e.target.value)}
            error={errorMotivo ?? undefined}
          />
          <div className="acciones">
            <button type="submit" className="boton boton--compacto boton--peligro" disabled={accion.isPending}>
              {accion.isPending ? 'Suspendiendo…' : 'Suspender'}
            </button>
            <button type="button" className="boton boton--compacto boton--secundario" onClick={() => setAbierto(false)}>
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        !fila.heredada && (
          <div className="acciones">
            <button type="button" className="boton boton--compacto boton--secundario" onClick={() => setAbierto(true)}>
              Suspender…<span className="solo-lector"> {fila.nombre}</span>
            </button>
          </div>
        )
      )}
    </li>
  );
}

export function PantallaSupervision() {
  useTituloDocumento('Supervisión');
  const { sesion } = useSesion();
  const [parametros, setParametros] = useSearchParams();
  const ver = (PESTANAS.find((p) => p.ver === parametros.get('ver'))?.ver ?? 'organizacion') as Entidad;
  const q = limpiarBusqueda(parametros.get('q') ?? '');
  const [texto, setTexto] = useState(parametros.get('q') ?? '');
  const [hecho, setHecho] = useState<string | null>(null);

  const resultado = useQuery({
    queryKey: ['supervision', ver, q],
    queryFn: () => buscar(ver, q),
  });

  function cambiar(nuevo: { ver?: Entidad; q?: string }) {
    const v = nuevo.ver ?? ver;
    const t = nuevo.q ?? q;
    setHecho(null);
    setParametros({ ...(v !== 'organizacion' && { ver: v }), ...(t && { q: t }) }, { replace: true });
  }

  return (
    <main className="pantalla-app contenedor">
      <MenuAdmin />
      <h1 className="pantalla-app__titulo">Supervisión</h1>
      <div className="filtros" role="group" aria-label="Qué supervisar">
        {PESTANAS.map((p) => (
          <button
            key={p.ver}
            type="button"
            className="filtro"
            aria-pressed={ver === p.ver}
            onClick={() => {
              setTexto('');
              cambiar({ ver: p.ver, q: '' });
            }}
          >
            {p.texto}
          </button>
        ))}
      </div>
      <form
        role="search"
        className="supervision__buscar"
        onSubmit={(e) => {
          e.preventDefault();
          cambiar({ q: limpiarBusqueda(texto) });
        }}
      >
        <CampoTexto
          id="sup-buscar"
          etiqueta="Buscar"
          type="search"
          placeholder={ver === 'usuario' ? 'Nombre o correo' : 'Nombre'}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        <button type="submit" className="boton boton--compacto">
          Buscar
        </button>
      </form>
      {hecho && <AvisoExito>{hecho}</AvisoExito>}
      {resultado.isPending && <p role="status">Cargando…</p>}
      {resultado.isError && <AvisoError>{traducirError(resultado.error)}</AvisoError>}
      {resultado.data && (
        <p className="pantalla-app__nota" role="status">
          {resultado.data.total === 0
            ? q
              ? 'Nada coincide con la búsqueda.'
              : 'No hay registros.'
            : resultado.data.total > resultado.data.filas.length
              ? `Se muestran ${resultado.data.filas.length} de ${resultado.data.total}. Afina la búsqueda para ver otros.`
              : `${resultado.data.total} ${resultado.data.total === 1 ? 'resultado' : 'resultados'}.`}
        </p>
      )}
      {resultado.data && resultado.data.filas.length > 0 && (
        <ul className="lista-tarjetas lista-tarjetas--rejilla">
          {resultado.data.filas.map((f) => (
            <TarjetaEntidad key={f.id} ver={ver} fila={f} esYo={ver === 'usuario' && f.id === sesion?.user.id} onHecho={setHecho} />
          ))}
        </ul>
      )}
    </main>
  );
}
