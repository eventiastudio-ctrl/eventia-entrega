// Copiar al portapapeles (hallazgo 07). `navigator.clipboard` solo existe en https o
// localhost: en `http://<IP>` (el teléfono en la red local) es `undefined` y copiar fallaba
// en silencio. Se prueba la API moderna y, si no está o la rechazan, el método clásico
// (`execCommand('copy')` con un campo temporal), que sí funciona en http.

export type EntornoCopia = {
  clipboard?: { writeText: (t: string) => Promise<void> } | undefined;
  /** Método clásico: devuelve si el navegador copió. */
  copiarClasico: (t: string) => boolean;
};

function copiarClasico(texto: string): boolean {
  if (typeof document === 'undefined') return false;
  const campo = document.createElement('textarea');
  campo.value = texto;
  campo.setAttribute('readonly', '');
  campo.setAttribute('aria-hidden', 'true');
  campo.style.cssText = 'position:fixed;top:0;left:0;opacity:0;pointer-events:none';
  document.body.appendChild(campo);
  campo.focus();
  campo.select();
  campo.setSelectionRange(0, texto.length); // iOS
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  campo.remove();
  return ok;
}

/** true si se copió; false si ningún método funcionó (la pantalla debe dejar el texto a la vista). */
export async function copiarTexto(
  texto: string,
  entorno: EntornoCopia = {
    clipboard: typeof navigator === 'undefined' ? undefined : navigator.clipboard,
    copiarClasico,
  },
): Promise<boolean> {
  if (entorno.clipboard) {
    try {
      await entorno.clipboard.writeText(texto);
      return true;
    } catch {
      // permiso negado o contexto no seguro: se intenta el método clásico
    }
  }
  return entorno.copiarClasico(texto);
}
