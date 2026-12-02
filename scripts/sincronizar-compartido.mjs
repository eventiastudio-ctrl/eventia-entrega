// Copia el código que comparten backend y frontend. Fuente única: el backend (la Edge Function
// lo despliega Supabase). El frontend lleva una copia generada para que `frontend/` se pueda
// publicar solo (repo de despliegue). La prueba de contrato `compartido.contrato.test.ts` falla si difieren.
//   npm run compartido
import { readFileSync, writeFileSync } from 'node:fs';

const ORIGEN = new URL('../backend/supabase/functions/_shared/composicion.ts', import.meta.url);
const DESTINO = new URL('../frontend/src/lib/compartido/composicion.ts', import.meta.url);
const CABECERA =
  '// GENERADO por `npm run compartido` desde backend/supabase/functions/_shared/composicion.ts.\n' +
  '// No lo edites aquí: cambia el original y vuelve a generar.\n';

writeFileSync(DESTINO, CABECERA + readFileSync(ORIGEN, 'utf8'));
console.log('frontend/src/lib/compartido/composicion.ts actualizado');
