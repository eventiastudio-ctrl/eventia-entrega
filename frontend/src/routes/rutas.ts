// Mapa de rutas de la PWA (05-contratos-rpc.md §Rutas). Las pantallas se implementan por funcionalidad.
export type Acceso = 'ANON' | 'PART' | 'MIEMBRO' | 'ORG' | 'STAFF/RESP/ORG' | 'RESP/ORG' | 'RESP' | 'ADM';

export interface Ruta {
  path: string;
  pantalla: string;
  titulo: string;
  acceso: Acceso;
}

export const RUTAS: readonly Ruta[] = [
  { path: '/login', pantalla: 'P1', titulo: 'Iniciar sesión', acceso: 'ANON' },
  { path: '/registro', pantalla: 'P2', titulo: 'Crear cuenta', acceso: 'ANON' },
  { path: '/recuperar-contrasena', pantalla: 'P34', titulo: 'Recuperar contraseña', acceso: 'ANON' },
  { path: '/recuperar-contrasena/nueva', pantalla: 'P34', titulo: 'Nueva contraseña', acceso: 'ANON' },
  { path: '/', pantalla: 'P5', titulo: 'Catálogo de eventos', acceso: 'ANON' },
  { path: '/eventos', pantalla: 'P5', titulo: 'Catálogo de eventos', acceso: 'ANON' },
  { path: '/eventos/:id', pantalla: 'P6', titulo: 'Detalle del evento', acceso: 'ANON' },
  { path: '/actividades/:id', pantalla: 'P7', titulo: 'Actividad', acceso: 'ANON' },
  { path: '/perfil', pantalla: 'P3', titulo: 'Mi perfil', acceso: 'PART' },
  { path: '/notificaciones', pantalla: 'P4', titulo: 'Notificaciones', acceso: 'PART' },
  { path: '/mis-inscripciones', pantalla: 'P8', titulo: 'Mis inscripciones', acceso: 'PART' },
  { path: '/calendario', pantalla: 'P9', titulo: 'Calendario', acceso: 'PART' },
  { path: '/gafete', pantalla: 'P10', titulo: 'Mi gafete', acceso: 'PART' },
  { path: '/constancias', pantalla: 'P11', titulo: 'Mis constancias', acceso: 'PART' },
  { path: '/solicitar-evento', pantalla: 'P12', titulo: 'Solicitar evento', acceso: 'PART' },
  { path: '/mis-solicitudes', pantalla: 'P13', titulo: 'Mis solicitudes', acceso: 'PART' },
  { path: '/organizar', pantalla: 'P14', titulo: 'Mis eventos', acceso: 'MIEMBRO' },
  { path: '/organizar/nuevo', pantalla: 'P15', titulo: 'Nuevo evento', acceso: 'ORG' },
  { path: '/organizar/:id/editar', pantalla: 'P15', titulo: 'Editar evento', acceso: 'ORG' },
  { path: '/organizar/:id/actividades', pantalla: 'P16', titulo: 'Actividades', acceso: 'ORG' },
  { path: '/organizar/:id/colaboradores', pantalla: 'P17', titulo: 'Colaboradores', acceso: 'ORG' },
  { path: '/organizar/:id/inscritos', pantalla: 'P18', titulo: 'Inscritos', acceso: 'STAFF/RESP/ORG' },
  { path: '/organizar/:id/plantillas', pantalla: 'P19', titulo: 'Plantillas', acceso: 'ORG' },
  { path: '/organizar/:id/emision', pantalla: 'P20', titulo: 'Emisión de constancias', acceso: 'ORG' },
  { path: '/organizar/:id/reportes', pantalla: 'P21', titulo: 'Reportes', acceso: 'RESP/ORG' },
  { path: '/organizar/:id/conflictos', pantalla: 'P31', titulo: 'Revisión de conflictos', acceso: 'ORG' },
  { path: '/organizar/:id/bitacora', pantalla: 'P32', titulo: 'Bitácora del evento', acceso: 'ORG' },
  { path: '/organizar/:id/configuracion', pantalla: 'P33', titulo: 'Configuración de operación', acceso: 'ORG' },
  { path: '/mis-actividades', pantalla: 'P22', titulo: 'Mis actividades asignadas', acceso: 'RESP' },
  { path: '/organizar/:id/sesiones', pantalla: 'P35', titulo: 'Sesiones diarias', acceso: 'ORG' },
  { path: '/organizar/:id/descripcion', pantalla: 'P22', titulo: 'Descripción de la actividad', acceso: 'RESP' },
  { path: '/acceso', pantalla: 'P23', titulo: 'Control de acceso', acceso: 'STAFF/RESP/ORG' },
  { path: '/acceso/escaner', pantalla: 'P24–P26', titulo: 'Escáner', acceso: 'STAFF/RESP/ORG' },
  { path: '/acceso/cola', pantalla: 'P27', titulo: 'Cola sin conexión', acceso: 'STAFF/RESP/ORG' },
  { path: '/admin/solicitudes', pantalla: 'P28', titulo: 'Solicitudes', acceso: 'ADM' },
  { path: '/admin/solicitudes/:id', pantalla: 'P29', titulo: 'Detalle de solicitud', acceso: 'ADM' },
  { path: '/admin/supervision', pantalla: 'P30', titulo: 'Supervisión', acceso: 'ADM' },
  { path: '/admin/bitacora', pantalla: 'P32', titulo: 'Bitácora completa', acceso: 'ADM' },
  { path: '/privacidad', pantalla: '—', titulo: 'Aviso de privacidad', acceso: 'ANON' },
  { path: '/verificar', pantalla: '—', titulo: 'Verificar constancia', acceso: 'ANON' },
  { path: '/verificar/:folio', pantalla: '—', titulo: 'Verificar constancia', acceso: 'ANON' },
  { path: '/unirse', pantalla: '—', titulo: 'Unirse a un evento', acceso: 'PART' },
  { path: '/unirse/:codigo', pantalla: '—', titulo: 'Unirse a un evento', acceso: 'PART' },
];
