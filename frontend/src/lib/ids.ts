// Identificadores del dispositivo (RN-57: id_cliente para la idempotencia, 06).
// crypto.randomUUID solo existe en contextos seguros (https o localhost). Al probar desde el
// teléfono por http://<IP> no está, y llamarlo lanzaba un error que dejaba sin respuesta el
// botón «Sí, registrar» (informe de hallazgos del 2026-11-28, 02a). getRandomValues sí existe
// en cualquier contexto, así que con él se arma un UUID v4 equivalente.

export function nuevoIdCliente(c: Crypto = globalThis.crypto): string {
  if (typeof c.randomUUID === 'function') return c.randomUUID();
  const b = c.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40; // versión 4
  b[8] = (b[8]! & 0x3f) | 0x80; // variante RFC 4122
  const h = Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}
