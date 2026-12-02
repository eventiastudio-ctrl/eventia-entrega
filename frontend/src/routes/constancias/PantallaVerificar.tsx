// Verificación pública de folio (RF31, RN-65, D23) · 03 §12. Sin sesión. Muestra solo si
// es válida, nombre, evento, concepto y fecha (sin correo ni teléfono, K5). El QR de cada
// constancia lleva aquí (D63). También permite escribir otro folio.
import { useQuery } from '@tanstack/react-query';
import { useState, type FormEvent } from 'react';
import { useNavigate, useParams } from 'react-router';
import { normalizarFolio } from '../../lib/folio';
import { traducirError } from '../../lib/errores';
import { formatearFecha } from '../../lib/fechas';
import { AvisoError, CampoTexto, useTituloDocumento } from '../cuenta/componentes';
import { Icono } from '../../components/Icono';
import { CONCEPTOS } from './PantallaMisConstancias';
import { rpc } from '../../lib/api/rpc';

export function PantallaVerificar() {
  useTituloDocumento('Verificar constancia');
  const { folio = '' } = useParams();
  const navegar = useNavigate();
  const buscado = normalizarFolio(decodeURIComponent(folio));
  const [texto, setTexto] = useState('');

  const resultado = useQuery({
    queryKey: ['verificar', buscado],
    enabled: buscado.length > 0,
    queryFn: async () => {
      const data = await rpc('verificar_folio', { p_folio: buscado });
      return data[0] ?? null;
    },
  });

  function verificar(e: FormEvent) {
    e.preventDefault();
    const f = normalizarFolio(texto);
    if (f) {
      navegar(`/verificar/${encodeURIComponent(f)}`);
      setTexto('');
    }
  }

  const r = resultado.data;
  return (
    <main className="pantalla-app contenedor verificar">
      <h1 className="pantalla-app__titulo">Verificar constancia</h1>
      {resultado.isPending && buscado && <p role="status">Verificando…</p>}
      {resultado.isError && <AvisoError>{traducirError(resultado.error)}</AvisoError>}
      {r?.valido && (
        <section className="tarjeta verificar__resultado verificar__resultado--valida" aria-labelledby="verificar-titulo">
          <p id="verificar-titulo" className="estado estado--exito verificar__estado">
            <Icono glifo="✓" /> Constancia válida
          </p>
          <dl className="solicitud__datos">
            <div>
              <dt>Folio</dt>
              <dd translate="no">{buscado}</dd>
            </div>
            <div>
              <dt>Otorgada a</dt>
              <dd>{r.nombre}</dd>
            </div>
            <div>
              <dt>Evento</dt>
              <dd>
                {r.evento}
                {r.evento_principal ? ` · ${r.evento_principal}` : ''}
              </dd>
            </div>
            <div>
              <dt>Concepto</dt>
              <dd>{CONCEPTOS[r.concepto ?? ''] ?? r.concepto}</dd>
            </div>
            <div>
              <dt>Emitida</dt>
              <dd>{r.fecha ? formatearFecha(r.fecha) : '—'}</dd>
            </div>
          </dl>
        </section>
      )}
      {r && !r.valido && (
        <section className="tarjeta verificar__resultado" aria-labelledby="verificar-titulo">
          <p id="verificar-titulo" className="estado estado--error verificar__estado">
            <Icono glifo="✕" /> No encontramos ese folio
          </p>
          <p className="pantalla-app__nota">
            Revisa que esté completo, con la forma <span translate="no">EVT-2026-XXXXXX</span>. Si es correcto, la constancia
            no fue emitida en Eventia.
          </p>
        </section>
      )}
      <form className="formulario verificar__formulario" onSubmit={verificar} noValidate>
        <CampoTexto
          id="verificar-folio"
          etiqueta={buscado ? 'Verificar otro folio' : 'Folio de la constancia'}
          placeholder="EVT-2026-XXXXXX"
          autoComplete="off"
          autoCapitalize="characters"
          spellCheck={false}
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
        />
        <button type="submit" className="boton" disabled={!normalizarFolio(texto)}>
          Verificar
        </button>
      </form>
    </main>
  );
}
