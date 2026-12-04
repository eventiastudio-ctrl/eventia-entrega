// D71 · Selector de paleta del estilo Ticket. En el catálogo (compacto): cápsula
// «Paleta · nombre» con un <select> nativo y la muestra de la paleta activa. En Perfil:
// radios nativos en rejilla, cada uno con su muestra, su nombre y su forma de boleto.
import { useId, useState } from 'react';
import { cambiarPaleta, FORMAS, guardarPaleta, leerPaleta, paleta, PALETAS, type IdPaleta } from '../lib/estilo';

export function SelectorPaleta({ compacto = false }: { compacto?: boolean }) {
  // Agrupa los radios para que solo se pueda elegir uno.
  const nombre = useId();
  // Arranca con la paleta que la persona guardó la última vez.
  const [actual, setActual] = useState<IdPaleta>(() => leerPaleta());

  // Al elegir: la marca, la guarda y cambia los colores de la app.
  function elegir(id: IdPaleta, origen: Element | null) {
    setActual(id);
    guardarPaleta(id);
    cambiarPaleta(id, origen);
  }

  // Versión compacta (catálogo): lista desplegable.
  if (compacto)
    return (
      <label className="selector-paleta">
        <span className={`selector-estilo__muestra muestra-paleta--${actual}`} aria-hidden="true" />
        <span className="selector-paleta__prefijo" aria-hidden="true">
          Paleta ·
        </span>
        <span className="solo-lector">Paleta de colores</span>
        <select
          className="selector-estilo-compacto__lista"
          value={actual}
          onChange={(ev) => elegir(ev.currentTarget.value as IdPaleta, ev.currentTarget)}
        >
          {PALETAS.map((p) => (
            <option key={p.id} value={p.id}>
              {p.nombre}
            </option>
          ))}
        </select>
      </label>
    );

  // Versión completa (Perfil): rejilla de opciones con su muestra.
  return (
    <fieldset className="selector-estilo">
      <legend className="selector-estilo__titulo">Paleta de colores</legend>
      <div className="selector-estilo__opciones">
        {PALETAS.map((p) => (
          <label key={p.id} className="selector-estilo__opcion">
            <input
              className="solo-lector"
              type="radio"
              name={nombre}
              value={p.id}
              checked={actual === p.id}
              onChange={(ev) => elegir(p.id, ev.currentTarget.closest('label'))}
            />
            <span className={`selector-estilo__muestra muestra-paleta--${p.id}`} aria-hidden="true" />
            <span className="selector-estilo__nombre">{p.nombre}</span>
            <small className="selector-estilo__descripcion">{FORMAS[paleta(p.id).forma]}</small>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
