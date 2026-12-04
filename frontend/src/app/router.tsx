import { lazy, Suspense, type ComponentType, type ReactElement } from 'react';
import { createBrowserRouter, Navigate, useParams } from 'react-router';
import { PantallaInicioSesion } from '../routes/cuenta/PantallaInicioSesion';
import { PantallaNuevaContrasena, PantallaRecuperar } from '../routes/cuenta/PantallaRecuperar';
import { PantallaRegistro } from '../routes/cuenta/PantallaRegistro';
import { PantallaCatalogo } from '../routes/eventos/PantallaCatalogo';
import { PantallaDetalleEvento } from '../routes/eventos/PantallaDetalleEvento';
import { PantallaErrorRuta, PantallaNoEncontrada } from '../routes/PantallaError';
import { RUTAS, type Ruta } from '../routes/rutas';
import { ConNavegacion } from './BarraNavegacion';
import { RequiereSesion } from './RequiereSesion';
import { SoloAdmin } from './SoloAdmin';

// Pantallas de cada ruta (05 §Rutas). Una ruta sin pantalla muestra «Página no encontrada».
// P33 vive dentro de P15 (05 lo permite): la ruta lleva a la sección «Operación».
// P7 vive dentro de P6: el detalle de una actividad muestra cupos e inscripción.
// Redirige /actividades/:id al detalle del evento, que ya muestra cupos e inscripción.
function IrADetalle() {
  const { id } = useParams();
  return <Navigate to={`/eventos/${id}`} replace />;
}

// RNF18 (paso 13): fuera de las pantallas de entrada (catálogo, detalle, cuenta y error), cada
// pantalla se descarga al abrirla. El Service Worker las precachea, así que siguen abriendo sin red.
// `any`: cada pantalla tiene sus propios props y `lazy` pide un tipo común; es el único punto donde se acepta.
// Esta función es un atajo para cargar una pantalla "bajo demanda": en vez de meter todas
// las pantallas en la descarga inicial de la app (que tardaría más), cada una se baja
// solo cuando la persona entra a ella. Se le dice de qué archivo sacarla y con qué nombre.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const perezosa = <K extends string>(cargar: () => Promise<Record<K, ComponentType<any>>>, nombre: K) =>
  lazy(() => cargar().then((m) => ({ default: m[nombre] })));
const PantallaNotificaciones = perezosa(() => import('../routes/cuenta/PantallaNotificaciones'), 'PantallaNotificaciones');
const PantallaPerfil = perezosa(() => import('../routes/cuenta/PantallaPerfil'), 'PantallaPerfil');
const PantallaCola = perezosa(() => import('../routes/acceso/PantallaCola'), 'PantallaCola');
const PantallaControlAcceso = perezosa(() => import('../routes/acceso/PantallaControlAcceso'), 'PantallaControlAcceso');
const PantallaBandeja = perezosa(() => import('../routes/admin/PantallaBandeja'), 'PantallaBandeja');
const PantallaDetalleSolicitud = perezosa(() => import('../routes/admin/PantallaDetalleSolicitud'), 'PantallaDetalleSolicitud');
const PantallaEmision = perezosa(() => import('../routes/constancias/PantallaEmision'), 'PantallaEmision');
const PantallaReportes = perezosa(() => import('../routes/organizar/PantallaReportes'), 'PantallaReportes');
const PantallaBitacora = perezosa(() => import('../routes/admin/PantallaBitacora'), 'PantallaBitacora');
const PantallaSupervision = perezosa(() => import('../routes/admin/PantallaSupervision'), 'PantallaSupervision');
const PantallaMisConstancias = perezosa(() => import('../routes/constancias/PantallaMisConstancias'), 'PantallaMisConstancias');
const PantallaPlantillas = perezosa(() => import('../routes/constancias/PantallaPlantillas'), 'PantallaPlantillas');
const PantallaVerificar = perezosa(() => import('../routes/constancias/PantallaVerificar'), 'PantallaVerificar');
const PantallaGafete = perezosa(() => import('../routes/credencial/PantallaGafete'), 'PantallaGafete');
const PantallaActividades = perezosa(() => import('../routes/organizar/PantallaActividades'), 'PantallaActividades');
const PantallaColaboradores = perezosa(() => import('../routes/organizar/PantallaColaboradores'), 'PantallaColaboradores');
const PantallaConflictos = perezosa(() => import('../routes/organizar/PantallaConflictos'), 'PantallaConflictos');
const PantallaUnirse = perezosa(() => import('../routes/organizar/PantallaUnirse'), 'PantallaUnirse');
const PantallaSesiones = perezosa(() => import('../routes/organizar/PantallaSesiones'), 'PantallaSesiones');
const PantallaDescripcion = perezosa(() => import('../routes/organizar/PantallaDescripcion'), 'PantallaDescripcion');
const PantallaInscritos = perezosa(() => import('../routes/organizar/PantallaInscritos'), 'PantallaInscritos');
const PantallaCalendario = perezosa(() => import('../routes/inscripciones/PantallaCalendario'), 'PantallaCalendario');
const PantallaMisInscripciones = perezosa(() => import('../routes/inscripciones/PantallaMisInscripciones'), 'PantallaMisInscripciones');
const PantallaEditarEvento = perezosa(() => import('../routes/organizar/PantallaEditarEvento'), 'PantallaEditarEvento');
const PantallaMisEventos = perezosa(() => import('../routes/organizar/PantallaMisEventos'), 'PantallaMisEventos');
const PantallaPrivacidad = perezosa(() => import('../routes/cuenta/PantallaPrivacidad'), 'PantallaPrivacidad');
const PantallaMisSolicitudes = perezosa(() => import('../routes/solicitudes/PantallaMisSolicitudes'), 'PantallaMisSolicitudes');
const PantallaSolicitar = perezosa(() => import('../routes/solicitudes/PantallaSolicitar'), 'PantallaSolicitar');

// El escáner trae el lector de QR (y su WebAssembly): se carga solo al abrirlo.
const PantallaEscaner = lazy(() => import('../routes/acceso/PantallaEscaner').then((m) => ({ default: m.PantallaEscaner })));

// Redirige la ruta vieja "/configuracion" a la sección "Operación" de la pantalla de edición.
// El "#operacion" del final hace que la página baje directo a esa sección.
function IrAOperacion() {
  const { id } = useParams();
  return <Navigate to={`/organizar/${id}/editar#operacion`} replace />;
}

// Lista que dice qué pantalla corresponde a cada dirección. Los ":id", ":folio" y ":codigo"
// son partes variables de la dirección (por ejemplo, el identificador de un evento).
const PANTALLAS: Record<string, () => ReactElement> = {
  // RN-08: un evento raíz solo nace de una solicitud aprobada.
  // Por eso "crear evento" no abre un formulario: manda a solicitar el evento.
  '/organizar/nuevo': () => <Navigate to="/solicitar-evento" replace />,
  '/organizar': () => <PantallaMisEventos />,
  '/organizar/:id/editar': () => <PantallaEditarEvento />,
  '/organizar/:id/actividades': () => <PantallaActividades />,
  '/organizar/:id/colaboradores': () => <PantallaColaboradores />,
  '/organizar/:id/inscritos': () => <PantallaInscritos />,
  '/organizar/:id/sesiones': () => <PantallaSesiones />,
  '/organizar/:id/descripcion': () => <PantallaDescripcion />,
  '/organizar/:id/conflictos': () => <PantallaConflictos />,
  '/organizar/:id/plantillas': () => <PantallaPlantillas />,
  '/organizar/:id/emision': () => <PantallaEmision />,
  '/organizar/:id/reportes': () => <PantallaReportes />,
  // La misma pantalla de bitácora se reutiliza aquí (del evento) y más abajo (de administración).
  '/organizar/:id/bitacora': () => <PantallaBitacora ambito="evento" />,
  // Misma pantalla de "mis eventos", pero mostrando solo aquellos de los que la persona es responsable.
  '/mis-actividades': () => <PantallaMisEventos soloResponsable />,
  '/notificaciones': () => <PantallaNotificaciones />,
  '/constancias': () => <PantallaMisConstancias />,
  '/privacidad': () => <PantallaPrivacidad />,
  '/verificar': () => <PantallaVerificar />,
  '/verificar/:folio': () => <PantallaVerificar />,
  '/acceso/cola': () => <PantallaCola />,
  '/mis-inscripciones': () => <PantallaMisInscripciones />,
  '/calendario': () => <PantallaCalendario />,
  '/gafete': () => <PantallaGafete />,
  '/acceso': () => <PantallaControlAcceso />,
  // El escáner se envuelve en Suspense para mostrar un aviso mientras termina de descargarse.
  '/acceso/escaner': () => (
    <Suspense fallback={<p role="status">Abriendo el escáner…</p>}>
      <PantallaEscaner />
    </Suspense>
  ),
  '/organizar/:id/configuracion': () => <IrAOperacion />,
  '/unirse': () => <PantallaUnirse />,
  '/unirse/:codigo': () => <PantallaUnirse />,
  '/': () => <PantallaCatalogo />,
  '/eventos': () => <PantallaCatalogo />,
  '/eventos/:id': () => <PantallaDetalleEvento />,
  '/actividades/:id': () => <IrADetalle />,
  '/login': () => <PantallaInicioSesion />,
  '/registro': () => <PantallaRegistro />,
  '/perfil': () => <PantallaPerfil />,
  '/recuperar-contrasena': () => <PantallaRecuperar />,
  '/recuperar-contrasena/nueva': () => <PantallaNuevaContrasena />,
  '/solicitar-evento': () => <PantallaSolicitar />,
  '/mis-solicitudes': () => <PantallaMisSolicitudes />,
  // Las pantallas de administración se envuelven en SoloAdmin: si la persona no es
  // administradora, ve un aviso de "sin permiso" en lugar de la pantalla.
  '/admin/solicitudes': () => (
    <SoloAdmin>
      <PantallaBandeja />
    </SoloAdmin>
  ),
  '/admin/solicitudes/:id': () => (
    <SoloAdmin>
      <PantallaDetalleSolicitud />
    </SoloAdmin>
  ),
  '/admin/supervision': () => (
    <SoloAdmin>
      <PantallaSupervision />
    </SoloAdmin>
  ),
  '/admin/bitacora': () => (
    <SoloAdmin>
      <PantallaBitacora ambito="admin" />
    </SoloAdmin>
  ),
};

// Pantallas sin barra de pestañas: las de cuenta y el escáner a pantalla completa (14).
const SIN_BARRA = new Set(['/login', '/registro', '/recuperar-contrasena', '/recuperar-contrasena/nueva', '/acceso/escaner']);

// Arma lo que se muestra para una ruta, de adentro hacia afuera:
// pantalla → aviso de "Cargando…" → barra de pestañas (si le toca) → exigir sesión (si le toca).
function elemento(ruta: Ruta): ReactElement {
  // Busca la pantalla de la ruta; si no hay ninguna registrada, muestra "Página no encontrada".
  const base = PANTALLAS[ruta.path]?.() ?? <PantallaNoEncontrada />;
  // Mientras una pantalla "perezosa" se descarga, muestra "Cargando…".
  const conCarga = (
    <Suspense fallback={<p className="cargando" role="status">Cargando…</p>}>
      {base}
    </Suspense>
  );
  // Le pone la barra de pestañas, salvo a las pantallas de la lista SIN_BARRA.
  const pantalla = SIN_BARRA.has(ruta.path) ? conCarga : <ConNavegacion>{conCarga}</ConNavegacion>;
  // Toda ruta que no es ANON exige sesión (A4). Los permisos por rol llegan con cada pantalla.
  // ("ANON" = acceso sin iniciar sesión.) Las demás mandan al login si no hay sesión.
  return ruta.acceso === 'ANON' ? pantalla : <RequiereSesion>{pantalla}</RequiereSesion>;
}

// RNF21: un error al dibujar cualquier pantalla cae en PantallaErrorRuta, que lo registra.
export const router = createBrowserRouter([
  {
    // Si cualquier pantalla de abajo falla al dibujarse, se muestra esta pantalla de error.
    errorElement: <PantallaErrorRuta />,
    children: [
      // Crea una entrada por cada ruta definida en RUTAS, usando la función de arriba.
      ...RUTAS.map((ruta) => ({ path: ruta.path, element: elemento(ruta) })),
      // Cualquier dirección que no coincida con ninguna anterior muestra "Página no encontrada".
      { path: '*', element: <PantallaNoEncontrada /> },
    ],
  },
]);
