import { useEffect, useState } from 'react';

/**
 * «Ahora» para decidir estados que dependen de la hora (terminado, próximo, hoy).
 * Llamar a `Date.now()` directo en el render lo hace impuro (el resultado cambia entre renders);
 * aquí el valor es estado de React y se refresca cada `cadaMs` (por omisión, un minuto).
 */
export function useAhora(cadaMs = 60_000): number {
  const [ahora, setAhora] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setAhora(Date.now()), cadaMs);
    return () => window.clearInterval(t);
  }, [cadaMs]);
  return ahora;
}
