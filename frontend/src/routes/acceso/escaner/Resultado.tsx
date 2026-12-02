// P25 · Resultado del escaneo.
import { useEffect, useRef } from 'react';
import { Icono } from '../../../components/Icono';
import type { Mostrado } from './tipos';

// P25
export function Resultado({ m, alSeguir, alExcepcional }: { m: Mostrado; alSeguir: () => void; alExcepcional: () => void }) {
  const boton = useRef<HTMLButtonElement>(null);
  useEffect(() => boton.current?.focus(), []);
  const { p } = m;
  return (
    <div className={`pantalla-estado pantalla-estado--${p.tono} escaner__resultado`} role="alertdialog" aria-labelledby="resultado-titulo" aria-describedby="resultado-detalle">
      <Icono glifo={p.icono} className="escaner__icono" />
      <h2 id="resultado-titulo" className="escaner__resultado-titulo">
        {p.titulo}
      </h2>
      {p.persona && <p className="escaner__persona">{p.persona}</p>}
      <p id="resultado-detalle" className="escaner__detalle">
        {p.detalle}
      </p>
      <div className="escaner__acciones">
        {p.excepcional && (
          <button type="button" className="boton escaner__boton-fuerte" onClick={alExcepcional}>
            Entrada excepcional
          </button>
        )}
        <button ref={boton} type="button" className="boton escaner__boton-claro" onClick={alSeguir}>
          Siguiente escaneo
        </button>
      </div>
      {p.autoCierre && <span className="escaner__cuenta" aria-hidden="true" />}
    </div>
  );
}

