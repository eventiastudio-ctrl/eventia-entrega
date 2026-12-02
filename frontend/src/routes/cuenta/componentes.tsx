// Piezas compartidas de los formularios (cuenta, perfil, solicitudes). Estilos en styles.css (14).
import {
  useEffect,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { Link, useLocation } from 'react-router';
import { LogoVisor } from '../../components/LogoVisor';
import { origenVolver, type Origen } from '../../lib/volver';
import { Icono } from '../../components/Icono';

export function useTituloDocumento(titulo: string) {
  useEffect(() => {
    document.title = `${titulo} · Eventia`;
  }, [titulo]);
}

export function EncabezadoCuenta() {
  return (
    <header className="pantalla-cuenta__encabezado">
      <div className="marca__logo">
        <LogoVisor decorativo tamano={52} />
      </div>
      <h1 className="marca__titulo">Eventia</h1>
    </header>
  );
}

type PropsCampo = {
  id: string;
  etiqueta: string;
  error?: string | undefined;
  ayuda?: string;
} & Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'className'>;

export function CampoTexto({ id, etiqueta, error, ayuda, ...entrada }: PropsCampo) {
  const idError = `${id}-error`;
  const idAyuda = `${id}-ayuda`;
  const describe = [error ? idError : null, ayuda ? idAyuda : null].filter(Boolean).join(' ') || undefined;
  return (
    <div className="campo">
      <label className="campo__etiqueta" htmlFor={id}>
        {etiqueta}
      </label>
      <input
        id={id}
        className="campo__entrada"
        aria-invalid={error ? true : undefined}
        aria-describedby={describe}
        {...entrada}
      />
      {ayuda && !error && (
        <p id={idAyuda} className="campo__ayuda">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={idError} className="campo__error">
          <Icono glifo="✕" />
          {error}
        </p>
      )}
    </div>
  );
}

/** Error general del formulario: color + ícono + texto (RNF10), anunciado al lector. */
export function AvisoError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p className="aviso aviso--error" role="alert">
      <Icono glifo="✕" />
      <span>{children}</span>
    </p>
  );
}

/** Aviso de éxito: color + ícono + texto (RNF10). */
export function AvisoExito({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <p className="aviso aviso--exito" role="status">
      <Icono glifo="✓" />
      <span>{children}</span>
    </p>
  );
}

type Envoltura = { id: string; etiqueta: string; error?: string | undefined; ayuda?: string | undefined };

function describir({ id, error, ayuda }: Envoltura) {
  return [error ? `${id}-error` : null, ayuda ? `${id}-ayuda` : null].filter(Boolean).join(' ') || undefined;
}

function EnvolturaCampo({ id, etiqueta, error, ayuda, children }: Envoltura & { children: ReactNode }) {
  return (
    <div className="campo">
      <label className="campo__etiqueta" htmlFor={id}>
        {etiqueta}
      </label>
      {children}
      {ayuda && !error && (
        <p id={`${id}-ayuda`} className="campo__ayuda">
          {ayuda}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className="campo__error">
          <Icono glifo="✕" />
          {error}
        </p>
      )}
    </div>
  );
}

export function CampoArea({
  id,
  etiqueta,
  error,
  ayuda,
  ...entrada
}: Envoltura & Omit<TextareaHTMLAttributes<HTMLTextAreaElement>, 'id' | 'className'>) {
  return (
    <EnvolturaCampo id={id} etiqueta={etiqueta} error={error} ayuda={ayuda}>
      <textarea
        id={id}
        className="campo__entrada campo__entrada--area"
        aria-invalid={error ? true : undefined}
        aria-describedby={describir({ id, etiqueta, error, ayuda })}
        rows={4}
        {...entrada}
      />
    </EnvolturaCampo>
  );
}

export function CampoSeleccion({
  id,
  etiqueta,
  error,
  ayuda,
  opciones,
  vacia,
  ...entrada
}: Envoltura & {
  opciones: Record<string, string>;
  /** Texto de la opción vacía; sin él, no hay opción vacía. */
  vacia?: string;
} & Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id' | 'className' | 'children'>) {
  return (
    <EnvolturaCampo id={id} etiqueta={etiqueta} error={error} ayuda={ayuda}>
      <select
        id={id}
        className="campo__entrada campo__entrada--seleccion"
        aria-invalid={error ? true : undefined}
        aria-describedby={describir({ id, etiqueta, error, ayuda })}
        {...entrada}
      >
        {vacia !== undefined && <option value="">{vacia}</option>}
        {Object.entries(opciones).map(([valor, texto]) => (
          <option key={valor} value={valor}>
            {texto}
          </option>
        ))}
      </select>
    </EnvolturaCampo>
  );
}

/** Casilla con texto y ayuda opcional; toda la fila es clicable (objetivo táctil ≥ 44 px). */
export function CampoCasilla({
  id,
  etiqueta,
  ayuda,
  ...entrada
}: { id: string; etiqueta: string; ayuda?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, 'id' | 'type' | 'className'>) {
  return (
    <div className="casilla">
      <input id={id} type="checkbox" className="casilla__entrada" aria-describedby={ayuda ? `${id}-ayuda` : undefined} {...entrada} />
      <label htmlFor={id} className="casilla__texto">
        {etiqueta}
        {ayuda && (
          <small id={`${id}-ayuda`} className="campo__ayuda">
            {ayuda}
          </small>
        )}
      </label>
    </div>
  );
}

/**
 * «← …» al inicio de una vista secundaria: vuelve al origen conocido o a `porDefecto`.
 * Sin `porDefecto` solo aparece si se llegó desde un origen conocido (p. ej. /calendario,
 * que para un participante es pestaña propia y no necesita regreso).
 */
export function EnlaceVolver({ porDefecto }: { porDefecto?: Origen }) {
  const { state } = useLocation();
  const o = origenVolver(state, porDefecto ?? { a: '', etiqueta: '' });
  if (!o.a) return null;
  return (
    <p className="pantalla-app__volver">
      <Link className="enlace" to={o.a}>
        ← {o.etiqueta}
      </Link>
    </p>
  );
}
