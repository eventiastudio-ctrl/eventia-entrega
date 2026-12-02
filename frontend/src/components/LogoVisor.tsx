// Logo «Visor» (docs/14 §Logo, D33): lienzo 100 × 100, esquinas en «L» de 12 a 88,
// «e» como arco de radio 20 en (50, 52) y barra de lectura de 30 a 70.
// Los colores salen de tokens (.logo-visor en styles.css); aquí no hay colores sueltos.
// La geometría se repite en public/logo-visor.svg (favicon); la prueba compara ambas.

/** Esquinas del visor: brazos de 16 (de 12 a 28 y de 72 a 88). */
const ESQUINAS = ['M12 28 V12 H28', 'M72 12 H88 V28', 'M88 72 V88 H72', 'M28 88 H12 V72'] as const;

/**
 * «e»: arco desde el extremo derecho de la barra (70, 52), en sentido antihorario
 * por arriba, izquierda y abajo, hasta 40° bajo la horizontal: (50 + 20·cos40°, 52 + 20·sin40°).
 */
const ARCO_E = 'M70 52 A20 20 0 1 0 65.32 64.86';

type Props = {
  /** `oscura` para la app; `clara` para documentos impresos (gafete, constancia). */
  version?: 'oscura' | 'clara';
  /** Pinta el cuadro de fondo del logo (`--logo-fondo` / `--logo-claro-fondo`). */
  conFondo?: boolean;
  /** Oculta el logo a lectores de pantalla cuando ya hay texto «Eventia» al lado. */
  decorativo?: boolean;
  /** Lado en px. */
  tamano?: number;
  className?: string;
};

export function LogoVisor({ version = 'oscura', conFondo = false, decorativo = false, tamano = 48, className }: Props) {
  const clases = ['logo-visor', version === 'clara' && 'logo-visor--clara', className].filter(Boolean).join(' ');
  const accesibilidad = decorativo
    ? ({ 'aria-hidden': true, focusable: false } as const)
    : ({ role: 'img', 'aria-label': 'Eventia' } as const);

  return (
    <svg className={clases} viewBox="0 0 100 100" width={tamano} height={tamano} {...accesibilidad}>
      {conFondo && <rect className="logo-visor__fondo" width="100" height="100" rx="24" />}
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <g className="logo-visor__esquinas" strokeWidth="6">
          {ESQUINAS.map((d) => (
            <path key={d} d={d} />
          ))}
        </g>
        <path className="logo-visor__e" strokeWidth="7" d={ARCO_E} />
        <line className="logo-visor__barra" x1="30" y1="52" x2="70" y2="52" strokeWidth="5" />
      </g>
    </svg>
  );
}
