// Enlace de regreso según la pantalla de origen (informe de hallazgos del 2026-11-28, §04).
// La pantalla que enlaza pasa `state={{ desde: '/perfil' }}`; la de destino muestra
// «← Mi perfil» en lugar de su regreso por omisión. Solo se aceptan orígenes conocidos:
// el `state` lo puede fijar cualquiera y no debe convertirse en una redirección abierta.

export type Origen = { a: string; etiqueta: string };

const CONOCIDOS: Record<string, string> = {
  '/perfil': 'Mi perfil',
  '/registro': 'Volver al registro',
};

export function origenVolver(state: unknown, porDefecto: Origen): Origen {
  const desde = typeof state === 'object' && state !== null ? (state as { desde?: unknown }).desde : undefined;
  if (typeof desde !== 'string' || !(desde in CONOCIDOS)) return porDefecto;
  return { a: desde, etiqueta: CONOCIDOS[desde]! };
}
