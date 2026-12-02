// Pantalla de error (RNF21): ruta inexistente (404) o error al dibujar una pantalla. En el
// segundo caso el error se registra (sin datos personales) y se ofrece recargar.
import { useEffect } from 'react';
import { isRouteErrorResponse, Link, useRouteError } from 'react-router';
import { LogoVisor } from '../components/LogoVisor';
import { registrarError } from '../lib/registroErrores';
import { useTituloDocumento } from './cuenta/componentes';

function Marco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  useTituloDocumento(titulo);
  return (
    <main className="pantalla-app contenedor pantalla-error">
      <LogoVisor decorativo tamano={56} />
      <h1 className="pantalla-app__titulo">{titulo}</h1>
      {children}
    </main>
  );
}

export function PantallaNoEncontrada() {
  return (
    <Marco titulo="Página no encontrada">
      <p className="pantalla-app__nota">La dirección no existe o cambió.</p>
      <div className="acciones">
        <Link className="boton boton--compacto" to="/">
          Ir al catálogo
        </Link>
      </div>
    </Marco>
  );
}

export function PantallaErrorRuta() {
  const error = useRouteError();
  const noExiste = isRouteErrorResponse(error) && error.status === 404;
  useEffect(() => {
    if (!noExiste) void registrarError(error);
  }, [error, noExiste]);
  if (noExiste) return <PantallaNoEncontrada />;
  return (
    <Marco titulo="Algo salió mal">
      <p className="pantalla-app__nota">
        Esta pantalla tuvo un error. Ya quedó registrado para revisarlo. Tus datos y los registros pendientes de este dispositivo
        no se pierden.
      </p>
      <div className="acciones">
        <button type="button" className="boton boton--compacto" onClick={() => window.location.reload()}>
          Recargar
        </button>
        <Link className="boton boton--compacto boton--secundario" to="/" reloadDocument>
          Ir al catálogo
        </Link>
      </div>
    </Marco>
  );
}
