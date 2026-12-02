// Administración (RF18, RF32, RF33) · P30 Supervisión y P32 Bitácora.
// Textos de la bitácora, estado de suspensión de un evento (RN-94) y filtros.

type Texto = string | ((entidad: string) => string);

const ENTIDAD: Record<string, [string, 'o' | 'a']> = {
  organizacion: ['Organización', 'a'],
  evento: ['Evento', 'o'],
  usuario: ['Usuario', 'o'],
};
const conEntidad = (verbo: string) => (entidad: string) => {
  const [nombre, g] = ENTIDAD[entidad] ?? [entidad, 'o'];
  return `${nombre} ${verbo}${g}`;
};

/** Catálogo de RN-101 (CHECK `auditoria_accion_ck`). */
export const ACCIONES: Record<string, Texto> = {
  solicitud_aprobada: 'Solicitud aprobada',
  solicitud_rechazada: 'Solicitud rechazada',
  solicitud_reenviada: 'Solicitud reenviada',
  evento_estado_cambiado: 'Cambio de estado del evento',
  evento_configurado: 'Configuración de operación',
  suspension: conEntidad('suspendid'),
  reactivacion: conEntidad('reactivad'),
  invitacion_revocada: 'Invitación revocada',
  credencial_regenerada: 'Credencial regenerada',
  credencial_revocada: 'Credencial revocada',
  colaborador_asignado: 'Responsable designado',
  colaborador_retirado: 'Colaborador retirado',
  entrada_excepcional: 'Entrada excepcional',
  registro_manual: 'Registro manual de asistencia',
  conflicto_resuelto: 'Conflicto de asistencia resuelto',
  constancias_emitidas: 'Constancias emitidas',
  sesiones_actualizadas: 'Sesiones actualizadas',
};

/** Etiqueta del filtro (sin entidad). */
export const ETIQUETA_FILTRO: Record<string, string> = Object.fromEntries(
  Object.entries(ACCIONES).map(([k, v]) => [k, typeof v === 'string' ? v : k === 'suspension' ? 'Suspensión' : 'Reactivación']),
);

export function textoAccion(accion: string, entidad: string): string {
  const t = ACCIONES[accion];
  return t === undefined ? accion : typeof t === 'string' ? t : t(entidad);
}

const ESTADOS: Record<string, string> = { borrador: 'Borrador', publicado: 'Publicado', cerrado: 'Cerrado', cancelado: 'Cancelado' };
const ROLES: Record<string, string> = {
  organizador_principal: 'organizador',
  responsable_actividad: 'responsable de actividad',
  personal_apoyo: 'personal de apoyo',
};
const CONCEPTOS: Record<string, string> = { participante: 'Participante', responsable: 'Responsable' };

type Detalle = Record<string, unknown> | null | undefined;
const txt = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null);
const unir = (...partes: (string | null | false)[]) => partes.filter(Boolean).join(' · ');

/** Una línea legible del detalle de cada acción (03 §19). */
export function resumenDetalle(accion: string, d: Detalle): string {
  if (!d) return '';
  switch (accion) {
    case 'evento_estado_cambiado': {
      const n = Number(d.actividades_en_cascada ?? 0);
      return unir(
        `${ESTADOS[String(d.de)] ?? String(d.de)} → ${ESTADOS[String(d.a)] ?? String(d.a)}`,
        n > 0 && `${n} ${n === 1 ? 'actividad' : 'actividades'} en cascada`,
      );
    }
    case 'suspension':
    case 'credencial_revocada':
      return txt(d.motivo) ? `Motivo: ${txt(d.motivo)}` : '';
    case 'reactivacion':
      return txt(d.motivo_anterior) ? `Estaba suspendido por: ${txt(d.motivo_anterior)}` : '';
    case 'entrada_excepcional':
      return unir(txt(d.motivo) && `Motivo: ${txt(d.motivo)}`, d.origen === 'sin_conexion' && 'sin conexión');
    case 'registro_manual':
      return d.origen === 'sin_conexion' ? 'sin conexión' : '';
    case 'colaborador_asignado':
    case 'colaborador_retirado':
      return txt(d.rol) ? `Rol: ${ROLES[String(d.rol)] ?? String(d.rol)}` : '';
    case 'invitacion_revocada':
      return unir(txt(d.codigo) && `Código ${txt(d.codigo)}`, txt(d.rol) && (ROLES[String(d.rol)] ?? String(d.rol)));
    case 'conflicto_resuelto':
      return unir(d.decision === 'aceptar' ? 'Aceptado' : d.decision === 'rechazar' ? 'Rechazado' : null, txt(d.nota));
    case 'constancias_emitidas': {
      const e = Number(d.emitidas ?? 0);
      const x = Number(d.existentes ?? 0);
      return unir(CONCEPTOS[String(d.concepto)] ?? null, `${e} ${e === 1 ? 'nueva' : 'nuevas'}${x ? `, ${x} ya existían` : ''}`);
    }
    case 'sesiones_actualizadas': {
      const n = Number(d.sesiones ?? 0);
      return `${n} ${n === 1 ? 'sesión' : 'sesiones'}`;
    }
    case 'solicitud_aprobada':
    case 'solicitud_rechazada':
      return txt(d.observaciones) ?? '';
    case 'solicitud_reenviada':
      return d.revision ? `Revisión ${String(d.revision)}` : '';
    default:
      return '';
  }
}

type Marca = { suspendido_en: string | null } | null;
export type EstadoSuspension =
  | { tipo: 'activo' }
  | { tipo: 'propio'; motivo: string | null; desde: string }
  | { tipo: 'raiz' }
  | { tipo: 'organizacion' };

/** RN-94: un evento está suspendido por sí, por su raíz o por su organización. */
export function estadoSuspensionEvento(e: {
  suspendido_en: string | null;
  motivo_suspension: string | null;
  organizacion: Marca;
  padre: Marca;
}): EstadoSuspension {
  if (e.suspendido_en) return { tipo: 'propio', motivo: e.motivo_suspension, desde: e.suspendido_en };
  if (e.padre?.suspendido_en) return { tipo: 'raiz' };
  if (e.organizacion?.suspendido_en) return { tipo: 'organizacion' };
  return { tipo: 'activo' };
}

/** Texto seguro para `ilike` y `or()` de PostgREST: sin comas, paréntesis, comodines ni barras. */
export const limpiarBusqueda = (t: string) =>
  t
    .replace(/[,()*%\\]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

// Mérida está en UTC−6 todo el año (sin horario de verano desde 2022).
const inicioDiaMerida = (dia: string) => new Date(`${dia}T00:00:00-06:00`);

/** Días 'AAAA-MM-DD' de Mérida a un rango UTC [desde, hasta) para filtrar `creado_en`. */
export function rangoDias(desde: string, hasta: string): { desde: string | null; hasta: string | null } {
  return {
    desde: desde ? inicioDiaMerida(desde).toISOString() : null,
    hasta: hasta ? new Date(inicioDiaMerida(hasta).getTime() + 86_400_000).toISOString() : null,
  };
}
