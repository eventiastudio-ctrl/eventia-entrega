// Notificaciones dentro de la app (RF15; RN-70…72) · P4. Las crea la BD junto al hecho;
// el cliente solo las lee (RLS: propias) y las marca con marcar_notificacion_leida.
import { diaMeridaIso, formatearDiaMes, formatearDiaMesAnio, formatearHora } from './fechas';

/** Pantalla donde se atiende cada aviso (catálogo de RN-71). `null` si no hay destino. */
export function destinoNotificacion(tipo: string, eventoId: string | null): string | null {
  switch (tipo) {
    case 'solicitud_nueva':
      return '/admin/solicitudes';
    case 'solicitud_resuelta':
      return '/mis-solicitudes';
    case 'inscripcion_confirmada':
    case 'inscripcion_cancelada':
    case 'evento_modificado':
      return eventoId ? `/eventos/${eventoId}` : '/mis-inscripciones';
    case 'evento_cancelado':
      return '/mis-inscripciones';
    case 'constancia_emitida':
      return '/constancias';
    case 'colaborador_unido':
      return eventoId ? `/organizar/${eventoId}/colaboradores` : '/organizar';
    case 'responsable_designado':
    case 'colaborador_retirado':
      return '/organizar';
    case 'asistencias_en_revision':
      return eventoId ? `/organizar/${eventoId}/conflictos` : '/organizar';
    case 'credencial_revocada':
      return '/gafete';
    default:
      return null;
  }
}

/** «Hoy, 09:30», «Ayer, 23:00», «3 nov» o «31 dic 2025», en la hora de Mérida (wireframe P4). */
export function fechaAviso(iso: string, ahora = new Date()): string {
  const f = new Date(iso);
  const hoy = diaMeridaIso(ahora);
  const ayer = diaMeridaIso(new Date(Date.parse(`${hoy}T12:00:00Z`) - 86_400_000));
  const d = diaMeridaIso(f);
  if (d === hoy) return `Hoy, ${formatearHora(f)}`;
  if (d === ayer) return `Ayer, ${formatearHora(f)}`;
  const mismoAnio = d.slice(0, 4) === hoy.slice(0, 4);
  return (mismoAnio ? formatearDiaMes(f) : formatearDiaMesAnio(f)).replace(/\./g, '').replace(/ de /g, ' ');
}

/** Texto de la insignia: nada en 0, «99+» arriba de 99. */
export const textoContador = (n: number): string | null => (n <= 0 ? null : n > 99 ? '99+' : String(n));
