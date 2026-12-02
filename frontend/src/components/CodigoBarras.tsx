// D71 · Código de barras del talón (forma «barras»). Decorativo: no se escanea; el acceso
// usa el QR del gafete (RN-41). Sale del id del evento, así cada boleto tiene el suyo.
import { barrasDe } from '../lib/boleto';

export function CodigoBarras({ id, className }: { id: string; className?: string }) {
  return (
    <svg className={className} viewBox="0 0 42 64" preserveAspectRatio="none" aria-hidden="true" focusable="false">
      {barrasDe(id).map((b) => (
        <rect key={b.x} x={b.x} y={0} width={b.ancho} height={64} fill="currentColor" />
      ))}
    </svg>
  );
}
