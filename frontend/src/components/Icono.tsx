// Íconos de estado y navegación dibujados (14 §Accesibilidad, RNF10: siempre acompañan a un
// texto, nunca lo sustituyen). Mismo trazo redondeado que la barra de navegación. La clave es
// el glifo que ya usaban los datos (✓, ✕, ◷…), así la lógica y sus pruebas no cambian.
import type { ReactElement } from 'react';

const T = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;

const DIBUJOS: Record<string, ReactElement> = {
  '✓': <path {...T} d="M5 12.5l4.5 4.5L19 7.5" />,
  '✕': <path {...T} d="M6.5 6.5l11 11M17.5 6.5l-11 11" />,
  '!': <path {...T} d="M12 5.5v8M12 18.5h.01" />,
  i: <path {...T} d="M12 10.5v8M12 5.5h.01" />,
  '●': <circle cx="12" cy="12" r="5" fill="currentColor" />,
  '○': <circle {...T} cx="12" cy="12" r="6.5" />,
  '◷': (
    <>
      <circle {...T} cx="12" cy="12" r="8" />
      <path {...T} d="M12 7.5V12l3 2" />
    </>
  ),
  '■': <rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor" />,
  '✎': <path {...T} d="M5 19h3.5L18 9.5a2.1 2.1 0 0 0-3-3L5.5 16z" />,
  '↻': <path {...T} d="M19 12a7 7 0 1 1-2-4.95M19 4.5v4h-4" />,
  '←': <path {...T} d="M19 12H5M11 6l-6 6 6 6" />,
  '›': <path {...T} d="M9.5 6l6 6-6 6" />,
};

/** `glifo`: uno de ✓ ✕ ! i ● ○ ◷ ■ ✎ ↻ ← ›. Decorativo: el texto de al lado lo nombra. */
export function Icono({ glifo, className = 'icono' }: { glifo: string; className?: string }) {
  const dibujo = DIBUJOS[glifo.trim()];
  if (!dibujo) return <span aria-hidden="true">{glifo}</span>;
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true" focusable="false" data-glifo={glifo.trim()}>
      {dibujo}
    </svg>
  );
}
