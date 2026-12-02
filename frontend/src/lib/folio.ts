// Folio de constancia (RN-65). Aparte de `constancias.ts` para que /verificar no descargue la
// composición de PDF (RNF18, paso 13).

/** RN-65: el folio se compara sin espacios ni distinción de mayúsculas. */
export function normalizarFolio(folio: string): string {
  return folio.replace(/\s+/g, '').toUpperCase();
}
