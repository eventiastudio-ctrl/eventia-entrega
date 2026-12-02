// Control de acceso (RF10, RF11, RF29): reglas del cliente para P23–P26. La BD decide
// (registrar_asistencia); esto solo evita llamadas inútiles y presenta el resultado.
import { formatearHora } from './fechas';
import { proximaApertura, ventanaPorSesiones } from './sesiones';

// RN-41: el QR contiene solo credenciales.codigo (32 bytes en base64url = 43 caracteres).
const CODIGO = /^[A-Za-z0-9_-]{43}$/;
export function codigoValido(leido: string): string | null {
  const c = leido.trim();
  return CODIGO.test(c) ? c : null;
}

// RN-53: ventana de acceso desde inicia_en − 2 h (VENTANA_ACCESO_MIN, D5) hasta termina_en.
export const VENTANA_ACCESO_MIN = 120;
type EventoAcceso = {
  estado: string;
  es_agrupador: boolean;
  inicia_en: string;
  termina_en: string;
  /** D77: con sesiones, la ventana es la de cada sesión y no la del rango del evento. */
  sesiones?: { inicia_en: string; termina_en: string }[];
};
export type Ventana = 'abierta' | 'pronto' | 'terminada' | 'no-disponible';

export function estadoVentana(e: EventoAcceso, ahora = Date.now()): Ventana {
  if (e.es_agrupador || (e.estado !== 'publicado' && e.estado !== 'cerrado')) return 'no-disponible';
  const porSesion = ventanaPorSesiones(e.sesiones, ahora);
  if (porSesion) return porSesion;
  if (ahora > Date.parse(e.termina_en)) return 'terminada';
  if (ahora < Date.parse(e.inicia_en) - VENTANA_ACCESO_MIN * 60_000) return 'pronto';
  return 'abierta';
}

export const abreA = (e: { inicia_en: string; sesiones?: { inicia_en: string }[] }, ahora = Date.now()) =>
  (e.sesiones && e.sesiones.length > 0 ? proximaApertura(e.sesiones, ahora) : null) ??
  new Date(Date.parse(e.inicia_en) - VENTANA_ACCESO_MIN * 60_000);

const ORDEN: Record<Ventana, number> = { abierta: 0, pronto: 1, terminada: 2, 'no-disponible': 3 };
export function ordenarParaAcceso<T extends EventoAcceso>(lista: T[], ahora = Date.now()): T[] {
  return [...lista].sort(
    (a, b) =>
      ORDEN[estadoVentana(a, ahora)] - ORDEN[estadoVentana(b, ahora)] ||
      Date.parse(a.inicia_en) - Date.parse(b.inicia_en),
  );
}

/** Hallazgo 09: «Control de acceso» de un evento enseña solo ese evento (o esa actividad). */
export function filtrarPorEvento<T extends { id: string; evento_padre_id: string | null }>(lista: T[], de: string | null): T[] {
  return de ? lista.filter((u) => u.id === de || u.evento_padre_id === de) : lista;
}

// Resultado de registrar_asistencia (05 §Resultado).
export type CodigoResultado =
  | 'OK'
  | 'QR_INVALIDO'
  | 'CREDENCIAL_REVOCADA'
  | 'YA_REGISTRADO'
  | 'SIN_INSCRIPCION'
  | 'EVENTO_NO_ACTIVO'
  | 'SIN_CAPACIDAD'
  | 'NO_AUTORIZADO'
  | 'DEMASIADOS_INTENTOS';

export type RespuestaEscaneo = {
  resultado: CodigoResultado;
  perfil_nombre?: string | null;
  perfil_correo?: string | null;
  puede_excepcional?: boolean;
  registrado_en?: string | null;
  tipo_registro?: string;
  /** `AUTORREGISTRO` con `NO_AUTORIZADO`: quiso registrar su propia asistencia (RN-51a). */
  motivo?: string;
};

export type Tono = 'exito' | 'aviso' | 'error' | 'neutro';
export type Presentacion = {
  tono: Tono;
  icono: string;
  titulo: string;
  detalle?: string;
  persona?: string;
  autoCierre: boolean; // D55: verde y gris se cierran solos; rojo y amarillo esperan el botón
  excepcional: boolean;
};

const ROJOS: Record<string, [string, string]> = {
  QR_INVALIDO: ['QR inválido', 'El código no existe o fue reemplazado por uno nuevo.'],
  CREDENCIAL_REVOCADA: ['Credencial revocada', 'Esta credencial no permite el acceso.'],
  EVENTO_NO_ACTIVO: ['Fuera de horario', 'La actividad no admite accesos en este momento.'],
  SIN_CAPACIDAD: ['Sin capacidad', 'Ya no hay lugares para una entrada excepcional.'],
  NO_AUTORIZADO: ['Sin autorización', 'No formas parte del personal de esta actividad.'],
  DEMASIADOS_INTENTOS: ['Demasiados intentos', 'Espera un minuto antes de volver a escanear.'],
};

const GUARDADO = 'Guardado sin conexión: se enviará al volver la señal.';

/** opciones.local: validado con la precarga (06); provisional: no estaba en ella (D56). */
export function presentarResultado(r: RespuestaEscaneo, opciones: { local?: boolean; provisional?: boolean } = {}): Presentacion {
  const p = presentarServidor(r);
  if (!opciones.local) return p;
  if (r.resultado === 'OK')
    return {
      ...p,
      titulo: opciones.provisional ? 'Registrado sin verificar' : p.titulo,
      detalle: opciones.provisional ? `Código fuera de la precarga. ${GUARDADO}` : GUARDADO,
    };
  if (r.resultado === 'SIN_INSCRIPCION' && opciones.provisional)
    return {
      ...p,
      titulo: 'No está en la precarga',
      detalle: r.puede_excepcional
        ? 'Sin conexión no se puede confirmar su inscripción. Puedes autorizar una entrada excepcional; se revisará al sincronizar.'
        : 'Sin conexión no se puede confirmar su inscripción. Vuelve a escanear cuando haya señal.',
    };
  return p;
}

function presentarServidor(r: RespuestaEscaneo): Presentacion {
  const persona = r.perfil_nombre ?? undefined;
  switch (r.resultado) {
    case 'OK':
      return {
        tono: 'exito',
        icono: '✓',
        titulo: r.tipo_registro === 'excepcional' ? 'Entrada excepcional registrada' : 'Acceso registrado',
        persona,
        autoCierre: true,
        excepcional: false,
      };
    case 'YA_REGISTRADO':
      return {
        tono: 'neutro',
        icono: '◷',
        titulo: 'Ya registrado',
        detalle: r.registrado_en ? `Entró a las ${formatearHora(r.registrado_en)}.` : 'Ya tiene asistencia en esta actividad.',
        persona,
        autoCierre: true,
        excepcional: false,
      };
    case 'SIN_INSCRIPCION':
      return {
        tono: 'aviso',
        icono: '!',
        titulo: 'Sin inscripción',
        detalle: r.puede_excepcional
          ? 'No está inscrito en esta actividad. Puedes autorizar una entrada excepcional.'
          : 'No está inscrito en esta actividad.',
        persona,
        autoCierre: false,
        excepcional: r.puede_excepcional === true,
      };
    default: {
      if (r.resultado === 'NO_AUTORIZADO' && r.motivo === 'AUTORREGISTRO')
        return {
          tono: 'error',
          icono: '✕',
          titulo: 'No puedes registrarte tú',
          detalle: 'Tu propia asistencia la registra otra persona del equipo.',
          persona,
          autoCierre: false,
          excepcional: false,
        };
      const [titulo, detalle] = ROJOS[r.resultado] ?? ['No se pudo registrar', undefined];
      return { tono: 'error', icono: '✕', titulo, detalle, persona, autoCierre: false, excepcional: false };
    }
  }
}

export const AUTOCIERRE_MS = 2000; // D55

export function vibracion(tono: Tono): number[] {
  if (tono === 'exito') return [80];
  if (tono === 'error') return [80, 60, 80];
  return [];
}
