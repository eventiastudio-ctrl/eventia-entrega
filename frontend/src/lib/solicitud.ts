// P12 · Solicitar evento y P13 · Mis solicitudes (RF02, RF24, RF26; RN-13, RN-13a, RN-14, RN-15).
// Arma los parámetros de crear_solicitud / reenviar_solicitud (05). La BD vuelve a validar.
import { validarCorreoNuevo } from './validacion';

/** Mismo orden y valores que `solicitudes_tipo_ck` (la prueba lo comprueba). */
export const TIPOS_EVENTO = {
  semana_cultural: 'Semana cultural',
  feria: 'Feria',
  congreso: 'Congreso',
  conferencia: 'Conferencia',
  taller: 'Taller',
  concurso: 'Concurso',
  baile: 'Baile',
  otro: 'Otro',
} as const;

/** Mismo orden y valores que `organizaciones_tipo_ck`. */
export const TIPOS_ORGANIZACION = {
  universidad: 'Universidad',
  institucion: 'Institución',
  empresa: 'Empresa',
  independiente: 'Independiente',
} as const;

/** RNF10: color (clase `estado--…`) + ícono + texto. */
export const ESTADOS_SOLICITUD = {
  pendiente: { texto: 'Pendiente', icono: '◷', clase: 'aviso' },
  aprobada: { texto: 'Aprobada', icono: '✓', clase: 'exito' },
  rechazada: { texto: 'Rechazada', icono: '✕', clase: 'error' },
} as const;
export type EstadoSolicitud = keyof typeof ESTADOS_SOLICITUD;

export type OrganizacionNueva = { nombre: string; tipo: string; correo: string; sitioWeb: string };

export type FormularioSolicitud = {
  organizacionId: string | null;
  orgNueva: OrganizacionNueva | null;
  nombre: string;
  tipo: string;
  descripcion: string;
  justificacion: string;
  inicio: string; // AAAA-MM-DD
  fin: string;
};

export type ErroresSolicitud = Partial<
  Record<
    | 'organizacion' | 'orgNombre' | 'orgTipo' | 'orgCorreo' | 'orgSitioWeb'
    | 'nombre' | 'tipo' | 'descripcion' | 'justificacion' | 'inicio' | 'fin',
    string
  >
>;

export type ParametrosSolicitud = {
  p_nombre_evento: string;
  p_tipo_evento: string;
  p_descripcion: string;
  p_justificacion: string;
  p_fecha_inicio_estimada: string;
  p_fecha_fin_estimada: string;
  p_organizacion_id?: string;
  p_org_nombre?: string;
  p_org_tipo?: string;
  p_org_correo?: string;
  p_org_sitio_web?: string;
};

const LARGO_NOMBRE = 150; // varchar(150) de solicitudes_evento y organizaciones
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

function nombreValido(valor: string, vacio: string): string | undefined {
  if (!valor) return vacio;
  if (valor.length > LARGO_NOMBRE) return `Máximo ${LARGO_NOMBRE} caracteres.`;
  return undefined;
}

export function validarSolicitud(f: FormularioSolicitud): {
  errores: ErroresSolicitud;
  parametros: ParametrosSolicitud | null;
} {
  const e: ErroresSolicitud = {};
  const nombre = f.nombre.trim();
  const descripcion = f.descripcion.trim();
  const justificacion = f.justificacion.trim();

  let organizacion: Pick<ParametrosSolicitud, 'p_organizacion_id' | 'p_org_nombre' | 'p_org_tipo' | 'p_org_correo' | 'p_org_sitio_web'> = {};
  if (f.orgNueva) {
    const o = f.orgNueva;
    const orgNombre = o.nombre.trim();
    const sitio = o.sitioWeb.trim();
    const correo = validarCorreoNuevo(o.correo, '');
    const errNombre = nombreValido(orgNombre, 'Escribe el nombre de la organización.');
    if (errNombre) e.orgNombre = errNombre;
    if (!(o.tipo in TIPOS_ORGANIZACION)) e.orgTipo = 'Elige el tipo de organización.';
    if (correo.error) e.orgCorreo = correo.error;
    if (sitio && !/^https?:\/\/\S+\.\S+$/i.test(sitio)) e.orgSitioWeb = 'Escribe la dirección completa, con https://';
    organizacion = { p_org_nombre: orgNombre, p_org_tipo: o.tipo, p_org_correo: correo.correo, ...(sitio ? { p_org_sitio_web: sitio } : {}) };
  } else if (f.organizacionId) {
    organizacion = { p_organizacion_id: f.organizacionId };
  } else {
    e.organizacion = 'Elige una organización o registra una nueva.';
  }

  const errNombre = nombreValido(nombre, 'Escribe el nombre del evento.');
  if (errNombre) e.nombre = errNombre;
  if (!(f.tipo in TIPOS_EVENTO)) e.tipo = 'Elige el tipo de evento.';
  if (!descripcion) e.descripcion = 'Describe el evento.';
  if (!justificacion) e.justificacion = 'Explica por qué se solicita.';
  if (!FECHA.test(f.inicio)) e.inicio = 'Elige la fecha de inicio.';
  if (!FECHA.test(f.fin)) e.fin = 'Elige la fecha de término.';
  else if (FECHA.test(f.inicio) && f.fin < f.inicio) e.fin = 'El término no puede ser antes del inicio.';

  if (Object.keys(e).length > 0) return { errores: e, parametros: null };
  return {
    errores: {},
    parametros: {
      p_nombre_evento: nombre,
      p_tipo_evento: f.tipo,
      p_descripcion: descripcion,
      p_justificacion: justificacion,
      p_fecha_inicio_estimada: f.inicio,
      p_fecha_fin_estimada: f.fin,
      ...organizacion,
    },
  };
}

// ---------------------------------------------------------------------------------------
// P28, P29 · Resolver (RF03, RN-10…12). La BD decide (resolver_solicitud); esto solo evita
// ofrecer botones que fallarían y da el texto antes de llamar.
// ---------------------------------------------------------------------------------------

/** Motivo por el que el ADM actual no puede resolver, o null si puede. */
export function motivoNoResolver(s: { estado: string; solicitante_id: string }, uid: string): string | null {
  if (s.estado !== 'pendiente') return 'Esta solicitud ya fue resuelta.';
  if (s.solicitante_id === uid) return 'No puedes resolver tu propia solicitud: la debe revisar otro administrador.';
  return null;
}

export type Decision = 'aprobar' | 'rechazar';

export function validarResolucion(decision: Decision, texto: string): { error: string | null; observaciones: string | null } {
  const observaciones = texto.trim() || null;
  if (decision === 'rechazar' && !observaciones) {
    return { error: 'Escribe las observaciones para rechazar.', observaciones: null };
  }
  return { error: null, observaciones };
}
