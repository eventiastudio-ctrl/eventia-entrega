# Auditoría del programa · 2026-11-28

Revisión de seguridad, calidad y consistencia de Eventia antes de documentar la base de datos, la arquitectura y los diagramas. La hizo Equipo Eventia, sobre la rama `documentacion-y-auditoria` (desde `d71-estilo-ticket`, commit `6c10212`).

## Cómo se revisó

| Área | Herramienta o método | Resultado |
|---|---|---|
| Pruebas de BD | `npm run db:test` (pgTAP) | 609/609 antes; 614/614 después (prueba nueva `020_privilegios`) |
| Pruebas del cliente | `npm test` (Vitest), `npm run typecheck` | 526 → 528 en verde; sin errores de tipos |
| Flujos completos | `npm run e2e` (Playwright) | 31 en verde, 1 omitida (constancias: necesita `functions:serve`) |
| Linter de PL/pgSQL | `supabase db lint --level warning` (plpgsql_check) | 12 avisos (A-08) |
| Privilegios y RLS | Consultas al catálogo de Postgres (`pg_class.relacl`, `has_table_privilege`, `pg_policies`, `pg_proc.proconfig`) | A-01, A-02, A-11 |
| Vistas | Definición de las 5 vistas y su `security_invoker` | Filtran por usuario; sin hallazgos |
| Índices | Llaves foráneas sin índice que empiece por sus columnas | A-05 |
| Código del cliente | ESLint 9 con `typescript-eslint` y `react-hooks`, corrido aparte (el proyecto no tiene linter); búsqueda de escrituras directas, `service_role`, `innerHTML`, `console.log`, `any`, TODO | A-07; 1 `any` aceptado |
| Sesión y datos locales | Lectura de `sesion.tsx`, `almacen.ts`, claves de React Query | A-03 |
| Despliegue | `netlify.toml`, `supabase/config.toml`, Edge Function | A-06, A-09 |
| Dependencias | `npm audit` | 0 en producción; 4 moderadas solo de desarrollo (A-10) |
| Documentos | `docs/05` y `docs/11` contra las funciones y tablas reales | A-04 |
| Tamaño | `vite build` | A-13 |

**Lo que está bien** y conviene conservar:
- Todas las tablas tienen RLS activa.
- Todas las funciones `SECURITY DEFINER` fijan `search_path`.
- `anon` solo ejecuta `verificar_folio`, `contar_inscritos` y `en_ventana_catalogo`.
- La `service_role` solo vive en la Edge Function.
- No hay `.env` en git.
- No hay `innerHTML` ni `console.log` en el código.
- El escáner carga su WASM desde la app, no desde un CDN.
- ESLint con las reglas de hooks de React no encontró nada que corregir.

Las escrituras directas que hace el cliente van a `eventos`, `plantillas` y `perfiles`, y todas pasan por RLS y por privilegios de columna. Ninguna toca lo que la regla 2 de `CONTRIBUTING.md` exige por RPC.

## Hallazgos

Severidad: **alta** (se puede explotar o pierde datos), **media** (debilita una defensa o confunde al equipo), **baja** (mala práctica sin efecto hoy), **info** (decisión consciente).

| Id | Severidad | Hallazgo | Estado |
|---|---|---|---|
| A-01 | media | `conflictos_asistencia` tenía todos los privilegios para `anon` y `authenticated`, incluido `TRUNCATE` | ✅ corregido (`023`) |
| A-02 | baja | Las vistas `bitacora`, `inscritos_evento` y `conflictos_evento` tenían todos los privilegios para `authenticated` | ✅ corregido (`023`) |
| A-03 | media | Al cerrar sesión no se vaciaba la caché de React Query | ✅ corregido (`sesion.tsx`) |
| A-04 | media | `docs/11` y `docs/05` no reflejaban la base actual | ✅ corregido (`11` reescrito, `16` generado) |
| A-05 | baja | 18 llaves foráneas sin índice | ✅ corregido (`023`) |
| A-06 | media | Sin `Content-Security-Policy` ni protección contra iframes | 🟡 parcial: iframes bloqueados; CSP completa por probar al desplegar |
| A-07 | baja | El proyecto no tiene linter | ⬜ recomendado |
| A-08 | baja | Variables sin leer en 12 funciones PL/pgSQL | ⬜ recomendado (al tocar esas funciones) |
| A-09 | baja | La Edge Function usa la cabecera `Origin` si falta `SITIO_URL` | ✅ ya cubierto en el despliegue (`13` paso 13, punto 2) |
| A-10 | info | 4 avisos moderados de `npm audit` en dependencias de desarrollo | aceptado (ya registrado en `10`) |
| A-11 | info | Las funciones auxiliares de RLS se pueden llamar por `/rpc` | aceptado |
| A-12 | info | El catálogo trae todos los eventos públicos sin paginar | aceptado para la escala de v1 |
| A-13 | info | El paquete inicial pesa 407 kB (127 kB comprimido) | aceptado (Lighthouse en verde, `08` C4) |
| A-14 | info | Registro sin confirmar el correo (`enable_confirmations = false`) | aceptado: es lo que manda la regla 8 de `CONTRIBUTING.md` |
| A-15 | baja | 3 de los 20 diagramas de `docs/03` no se dibujaban (error de sintaxis Mermaid) | ✅ corregido |
| A-16 | baja | Comentario vencido en la base: `eventos.lugar` decía «[PROPUESTA] … se exigirá al publicar» | ✅ corregido (`023`) |

### A-01 · Privilegios de más en `conflictos_asistencia` (media)
**Qué pasaba:** la migración `002` revoca todos los privilegios de las tablas que existen en ese momento. `conflictos_asistencia` se creó después, en `017`. Supabase da por omisión todos los privilegios a `anon` y `authenticated` sobre cada tabla nueva, y `017` solo agregó `grant select`, sin revocar antes. Quedaron:
- `INSERT`, `UPDATE`, `DELETE`, `TRUNCATE`, `TRIGGER` y `REFERENCES` para los dos roles;
- además, `SELECT` para `anon`.

**Riesgo:** RLS frenaba las escrituras, porque la tabla solo tiene la política `conflictos_select`. Pero `TRUNCATE` no pasa por RLS. La API REST no ofrece `TRUNCATE`, así que no se podía explotar desde la app. Aun así, la seguridad dependía de una sola capa, cuando BD-12 pide dos (privilegio y política).

**Arreglo:** la migración `20261128000023_privilegios_indices.sql` revoca todo y deja solo `SELECT` para `authenticated`. Además cambia los **privilegios por omisión** del esquema: las tablas y secuencias que creen migraciones futuras nacen sin privilegios para `anon` ni `authenticated`, así que el error no puede repetirse. La prueba `020_privilegios` recorre **todo** el esquema y comprueba:
- `anon` no escribe en ninguna tabla ni vista;
- `authenticated` no tiene `TRUNCATE`, `TRIGGER` ni `REFERENCES`;
- `authenticated` solo puede borrar filas completas en `eventos` y `plantillas`;
- toda llave foránea tiene su índice.

### A-02 · Privilegios de más en tres vistas (baja)
`bitacora`, `inscritos_evento` y `conflictos_evento` tenían `arwdDxtm` (todos los privilegios) para `authenticated`. No son vistas actualizables, así que Postgres rechazaba cualquier escritura. Corregido en `023`: solo `SELECT`.

### A-03 · Caché de consultas al cerrar sesión (media)
**Qué pasaba:** al cerrar sesión se borraban la precarga, la credencial y el estado sin conexión, pero no la caché de React Query. Varias claves no llevan el id de la persona, por ejemplo `['solicitudes','bandeja']`, `['evento', id]` e `['inscritos', ids]`. En un equipo compartido (la computadora de un módulo de registro), si otra persona entraba en la misma pestaña podía ver un instante los datos de la anterior.

**Arreglo:**
- `limpiarAlSalir` en `src/app/sesion.tsx` vacía la caché con `QueryClient.clear()` al recibir `SIGNED_OUT`.
- La cola sin conexión se sigue conservando (O10).
- Prueba nueva: `src/app/sesion.test.ts`.

### A-04 · Documentos de la base desactualizados (media)
**Qué decía `docs/11`, y qué hay hoy:**
- Decía que los cambios de esquema de §10 «aún no tienen migración»; todos están aplicados.
- Listaba como pendientes funciones y políticas que existen desde los pasos 9–12.
- Su diagrama entidad-relación mostraba 12 tablas; hoy hay 18 tablas y 5 vistas.
- Decía «213 aserciones»; hoy son 614.

`docs/05` no nombra las 17 funciones auxiliares de RLS, que son internas y es correcto que no aparezcan allí; de ellas, `es_evento_raiz` tampoco aparecía en `11`.

**Arreglo:**
- `11` puesto al día (estado, migraciones `016`, `017` y `023`, diagrama, funciones y políticas).
- `05` sin cambios: las auxiliares de RLS se documentan en `11` §6 y `16`.
- `16-diccionario-de-datos.md` nuevo, generado desde la base con `npm run db:docs`. Así el diccionario no puede quedar viejo: se regenera.

### A-05 · Llaves foráneas sin índice (baja)
Eran 18. Casi todas apuntan a `perfiles` (`creado_por`, `registrado_por`, `suspendido_por`…) o a `eventos`. Al borrar una cuenta (D12) o un evento, Postgres revisa cada tabla que lo referencia para aplicar `SET NULL` o `CASCADE`, y sin índice lee la tabla completa. Con los datos de una facultad no se nota; con años de asistencias, sí. Corregido en `023`.

### A-06 · Cabeceras de seguridad del sitio (media)
`netlify.toml` ya mandaba `Permissions-Policy`, `Referrer-Policy` y `X-Content-Type-Options`. Faltaban dos cosas:
- **Protección contra iframes (clickjacking):** ✅ agregada con `X-Frame-Options: DENY` y `Content-Security-Policy: frame-ancestors 'none'`. Solo impiden que otro sitio muestre la app dentro de un iframe; no restringen nada más.
- **CSP completa:** ⬜ recomendada. Hay que probarla en el primer despliegue (en local, `vite preview` no aplica las cabeceras de Netlify). Borrador:

```
default-src 'self';
script-src 'self' 'sha256-<hash del script en línea de index.html>' 'wasm-unsafe-eval';
style-src 'self' 'unsafe-inline';
img-src 'self' data: blob: https://<ref>.supabase.co;
connect-src 'self' https://<ref>.supabase.co wss://<ref>.supabase.co;
font-src 'self'; worker-src 'self'; manifest-src 'self';
frame-ancestors 'none'; base-uri 'self'; form-action 'self'
```

Sobre el borrador:
- El hash cambia cada vez que se edita el script de `index.html`, que aplica la paleta antes de pintar. Se puede sacar con el panel de seguridad de Chrome o con `openssl dgst -sha256 -binary | base64`.
- `'wasm-unsafe-eval'` lo necesita el lector QR del escáner.
- Probar con el escáner, las constancias (PDF) y la carga de fotos.

### A-07 · Sin linter (baja)
`package.json` no tiene ESLint. Para esta auditoría se corrió ESLint 9 aparte, con `typescript-eslint` (reglas recomendadas) y `react-hooks`. Encontró un solo caso: el `any` de `perezosa` en `src/app/router.tsx:24`. Se dejó, porque `React.lazy` exige `ComponentType<any>`; se probaron dos versiones tipadas y las dos rompen la prop `ambito` de `PantallaBitacora`.

**Recomendación:** agregar `eslint.config.js` y el script `npm run lint` con esas mismas reglas, para que los errores de hooks no entren sin que nadie los vea. Es un cambio del equipo, porque agrega dependencias de desarrollo.

### A-08 · Avisos de plpgsql_check (baja)
- En 10 funciones, la variable `v_uid` se asigna y nunca se lee. Son: `revocar_invitacion`, `cambiar_estado_evento`, `configurar_evento`, `asignar_responsable`, `retirar_miembro`, `capacidad_actividad`, `revocar_credencial`, `buscar_inscritos`, `snapshot_actividad` y `reactivar`, todas con `v_uid := exigir_usuario_activo()`. La llamada sí importa, porque rechaza al usuario suspendido; lo que sobra es la variable. Lo limpio sería `perform public.exigir_usuario_activo();`.
- En `generar_codigo_legible`, la variable `i` del `FOR` tapa a una declarada antes y no usada.
- En `sincronizar_asistencias`, la inicialización `v_avisar uuid[] := '{}'` da un aviso de tipo. Funciona igual.

**Recomendación:** corregirlo en la próxima migración que redefina esas funciones. Una migración solo para esto reemplazaría 12 funciones sin cambiar su comportamiento.

### A-09 · `SITIO_URL` de la Edge Function (baja)
Si falta el secreto `SITIO_URL`, `generar_constancias` arma el enlace del QR de la constancia con la cabecera `Origin` de la petición. Solo quien emite (el ORG) controla esa cabecera, así que no puede afectar a otros. Pero un despliegue sin el secreto daría enlaces equivocados. Ya está en los pasos de despliegue (`13` paso 13, punto 2); hay que verificarlo en el punto 6 (emitir una constancia y escanear su QR).

### A-10 a A-14 (info)
- **A-10:** `glob` y `minimatch` (moderadas) vienen de herramientas de compilación y no llegan al navegador. `npm audit --omit=dev` da 0.
- **A-11:** `es_admin`, `es_miembro`, `puede_gestionar_evento` y las demás se pueden llamar por `/rpc` porque las políticas RLS las usan con los permisos de quien consulta. Solo responden sobre el propio usuario (usan `auth.uid()`), así que no filtran datos de otros.
- **A-12:** `eventos_publicos` devuelve todo el catálogo (21 eventos en el seed). Paginar si una instalación supera unos 500 eventos públicos a la vez.
- **A-13:** el paquete inicial lleva React, React Router y TanStack Query; las pantallas internas se cargan al abrirlas. El paquete de constancias (451 kB, por `pdf-lib`) solo se descarga en esas pantallas.
- **A-14:** sin confirmación de correo al registrarse, por la regla 8 (sin correos salvo recuperar la contraseña y cambiar el correo). La contraseña solo se cambia con el enlace de recuperación; no hay cambio dentro de la sesión.

### A-15 · Diagramas que GitHub no dibujaba (baja)
Al validar todos los diagramas con `@mermaid-js/mermaid-cli`, fallaron tres de `03-diagramas-secuencia.md`: §7 (gafete), §8 (escaneo en línea) y §14 (notificaciones). En un diagrama de secuencia, el punto y coma separa instrucciones, y esos mensajes lo usaban dentro del texto («si hay; si no…»). Se cambió por «·». Hoy se dibujan los 40 diagramas de `03`, `04`, `11`, `16` y `17`.

### A-16 · Comentario vencido en la base (baja)
El `COMMENT` de `eventos.lugar` seguía diciendo «[PROPUESTA] … se exigirá al publicar». RN-18 ya lo exige (`cambiar_estado_evento`, `DATOS_INCOMPLETOS`). Se actualizó en `023`; ahora aparece correcto en el diccionario (`16`).

## Durante la auditoría
`node_modules` desapareció entre la E2E y la medición del paquete; se reinstaló con `npm ci` desde `package-lock.json`, sin cambios. No fue un comando de esta sesión (las herramientas temporales se instalaron en una carpeta aparte), así que conviene revisar si alguna herramienta externa limpia carpetas.
