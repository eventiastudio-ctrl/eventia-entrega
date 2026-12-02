# 20 · Refactor previo al despliegue

Rama `refactor` (2026-12-01), carpeta `eventia-refactor/`. Objetivo: dejar el proyecto limpio para desplegar, separando front y back, y corregir malos olores (*bad smells*) y malas prácticas **sin cambiar el comportamiento**. Reglas del refactor: un paso a la vez, `tsc`, ESLint y pruebas en verde en cada paso, un commit local por paso. Decisión de estructura: ADR-21 (`18`). Cómo desplegar: `19`.

**Cómo leer este documento.** Cada punto tiene cuatro partes: **Mala práctica** (qué era y cómo se llama), **Por qué es un problema** (qué podía salir mal), **Cómo se corrigió** (qué se hizo, y por qué así y no de otra forma) y **Dónde** (archivos). Al final: lo que no se tocó, lo pendiente y las cifras.

---

## A. Estructura y despliegue

### A1 · Front, BD y utilidades mezclados en la raíz
- **Mala práctica:** *falta de límites entre módulos*. La PWA, las migraciones, las funciones de Supabase, los scripts y los documentos compartían la raíz y un solo `package.json`; el CLI de Supabase colgaba de las dependencias del front.
- **Por qué es un problema:** Netlify solo necesita la PWA, pero habría clonado migraciones, pruebas de BD y documentos; un cambio de dependencias del front tocaba el lockfile de la BD; no había forma de entregar «solo el front» a otro repositorio.
- **Cómo se corrigió:** `git mv` (con historial) a `frontend/` (PWA) y `backend/` (solo Supabase), con `package.json` y `.gitignore` propios; `docs/` y `scripts/` siguen en la raíz. La raíz ganó un `package.json` mínimo con atajos (`npm run dev`, `db:reset`, `e2e`…) que delegan en cada carpeta.
- **Dónde:** `frontend/`, `backend/`, `package.json` de la raíz, `.gitignore` ×3. ADR-21.

### A2 · Repositorio de despliegue armado a mano
- **Mala práctica:** *proceso manual no repetible*. Entregar «solo el front» habría sido copiar carpetas a mano.
- **Por qué es un problema:** se olvidan archivos, se cuelan `.env.local` o `node_modules`, y dos copias del mismo código divergen sin que nadie lo note.
- **Cómo se corrigió:** `scripts/publicar-frontend.sh` genera el repo de despliegue con `rsync`: excluye `node_modules`, `dist`, `.env.local` y `tests-contrato/`, ajusta `package.json` y `tsconfig.json`, y escribe su `README`. No hace `push` (el equipo publica). Se verificó instalando, compilando y probando la salida en una carpeta limpia.
- **Dónde:** `scripts/publicar-frontend.sh`, `docs/19-despliegue.md`.

### A3 · Código compartido importado «hacia afuera» del módulo
- **Mala práctica:** *dependencia entre módulos por ruta relativa* (`../../../supabase/functions/_shared/composicion`). El front importaba un archivo del backend.
- **Por qué es un problema:** al separar las carpetas, el repo de despliegue (solo front) **no compilaba**. Un módulo no debe alcanzar archivos fuera de sí.
- **Cómo se corrigió:** la fuente única sigue en el backend (la Edge Function la despliega Supabase) y el front lleva una **copia generada** (`npm run compartido`, con cabecera «GENERADO»). Una prueba de contrato falla si difieren. Se eligió copia generada y no un paquete npm compartido porque la Edge Function corre en Deno y el costo de publicar un paquete no se justifica por un archivo.
- **Dónde:** `scripts/sincronizar-compartido.mjs`, `frontend/src/lib/compartido/composicion.ts`, 6 imports.

### A4 · Pruebas que dependen de archivos fuera de su módulo
- **Mala práctica:** *pruebas acopladas al repositorio completo*. Cuatro pruebas del front leían `docs/` y las migraciones por ruta relativa.
- **Por qué es un problema:** rompen en cualquier clon que no sea el repo completo (como el de despliegue) y mezclan dos tipos de prueba: las del código y las que comparan código con documentación.
- **Cómo se corrigió:** se movieron a `frontend/tests-contrato/` con su propia configuración (`npm --prefix frontend run test:contrato`, 71 pruebas). Siguen vigilando las mismas sincronías (códigos de error, rutas, catálogos contra los `CHECK`, tokens de `14`), pero no viajan al despliegue.
- **Dónde:** `frontend/tests-contrato/contrato.test.ts`, `vitest.contrato.config.ts`; se quitó el bloque de `errores.test.ts`, `rutas.test.ts`, `solicitud.test.ts` y `styles.test.ts`.

### A5 · Pruebas que exigen un archivo local (`.env.local`)
- **Mala práctica:** *dependencia oculta del entorno*. `supabase.ts` lanza si faltan las variables, y 4 archivos de prueba lo importan.
- **Por qué es un problema:** en un clon limpio o en CI fallaban 4 archivos. «Funciona en mi máquina».
- **Cómo se corrigió:** `test.env` en la configuración de Vitest con valores de prueba. La app real sigue exigiendo las variables al arrancar.
- **Dónde:** `frontend/vite.config.ts`.

### A6 · Scripts de Windows y documentación con rutas viejas
- **Mala práctica:** *documentación desactualizada*.
- **Por qué es un problema:** sin esto el equipo no podría levantar el proyecto: el script buscaba `package.json` y `.env.local` en la raíz.
- **Cómo se corrigió:** `preparar-windows.ps1` revisa los dos `node_modules`, ejecuta el CLI desde `backend/` y busca `.env.local` en `frontend/`. Se actualizaron `README`, `CONTRIBUTING.md`, `10`, `15` y las rutas en todos los `docs/`. No se pudo probar en Windows desde aquí.
- **Dónde:** `scripts/preparar-windows.ps1`, `README.md`, `CONTRIBUTING.md`, `docs/`.

---

## B. Calidad de código

### B1 · Sin linter
- **Mala práctica:** *ausencia de análisis estático* (auditoría A-07). Solo `tsc`.
- **Por qué es un problema:** `tsc` no ve los errores de uso de React (efectos que reescriben estado, llamadas impuras en el render); varios bugs reales de B2 y B3 pasaban desapercibidos.
- **Cómo se corrigió:** ESLint con `typescript-eslint` y `react-hooks` (`npm run lint`). `typescript-eslint` aún no soporta TypeScript 7, así que `typescript` apunta a `@typescript/typescript6` solo para el linter y `@typescript/native` trae TS 7.0.2: `tsc` sigue siendo el de la versión 7. La regla se cumple sin desactivar nada, salvo un `any` justificado y comentado (B8).
- **Dónde:** `frontend/eslint.config.js`, `package.json`.

### B2 · Llamar a `Date.now()` durante el render
- **Mala práctica:** *render impuro* (regla `react-hooks/purity`). Cinco pantallas calculaban «terminado», «próximo» u «hoy» con `Date.now()` dentro del cuerpo del componente.
- **Por qué es un problema:** el resultado cambia entre renders sin que cambie nada en el estado; la pantalla nunca se actualiza sola cuando pasa la hora (un evento «en curso» seguía así hasta que otra cosa provocara un render) y el comportamiento depende de cuándo React decide renderizar.
- **Cómo se corrigió:** el hook `useAhora()` guarda «ahora» como estado y lo refresca cada minuto. Las pantallas lo usan en lugar de `Date.now()`.
- **Dónde:** `lib/ahora.ts`; `PantallaControlAcceso`, `PantallaCalendario`, `PantallaMisInscripciones`, `PantallaEditarEvento`, `organizar/comunes.tsx`.

### B3 · Estado derivado copiado con `useEffect`
- **Mala práctica:** *estado derivado sincronizado con un efecto* (`react-hooks/set-state-in-effect`). Un `useEffect` copiaba los datos del servidor al estado editable del formulario cada vez que llegaban.
- **Por qué es un problema:** **era un bug real.** Cada recarga de datos (volver a enfocar la ventana, invalidar la consulta) pisaba lo que la persona estaba escribiendo en Descripción y Sesiones. Además cada copia provoca un render extra.
- **Cómo se corrigió:** se usa el patrón «ajustar el estado durante el render»: se recuerda qué dato del servidor se copió y solo se vuelve a copiar cuando ese dato **cambia de verdad** (React Query conserva la misma referencia si no cambió). Sin efecto y sin pisar lo escrito.
- **Dónde:** `PantallaDescripcion`, `PantallaSesiones`, `constancias/emision/Emision` (selección de destinatarios).

### B4 · Formateadores de fecha copiados y pegados
- **Mala práctica:** *código duplicado* (violación de DRY). 17 `new Intl.DateTimeFormat(...)` repartidos en 8 archivos de `lib/`, con las mismas opciones (zona `America/Merida`, `en-CA`, `hourCycle: 'h23'`).
- **Por qué es un problema:** la regla 9 de `CONTRIBUTING.md` («mostrar `America/Merida`») dependía de acordarse en 17 sitios; cambiar un formato exigía editar muchos archivos y se corría el riesgo de que uno quedara distinto. Cada formateador, además, se construía varias veces.
- **Cómo se corrigió:** una sola definición en `fechas.ts` (`diaMeridaIso`, `partesMeridaDe`, `formatearDiaMes`, `formatearDiaMesAnio`, `formatearDiaSemana`), reutilizando `formatearHora` que ya existía. Quedaron solo dos fuera: el del calendario (zona UTC a propósito) y el de `compartido/composicion.ts` (código que comparte la Edge Function).
- **Dónde:** `lib/fechas.ts`; `catalogo`, `evento`, `inscripcion`, `sesiones`, `notificaciones`, `reportes`.

### B5 · Componentes gigantes («God component»)
- **Mala práctica:** *componente con demasiadas responsabilidades*. Cinco archivos de pantalla mezclaban consultas, formularios y subpantallas completas: `PantallaEscaner` 852 líneas con 29 hooks, `PantallaPlantillas` 665, `PantallaColaboradores` 434, `PantallaPerfil` 393 y `PantallaEmision` 391.
- **Por qué es un problema:** difíciles de leer y de revisar, cualquier cambio arriesga otra parte del mismo archivo, los conflictos de git se concentran, y quien revisa un PR no puede saber qué toca un cambio.
- **Cómo se corrigió:** se cortó cada archivo por bloques que ya eran componentes independientes, sin cambiar su código, y se dejó en la pantalla solo la composición. Los hooks y tipos compartidos de cada pantalla van a un `comunes`.

  | Pantalla | Antes | Después | Piezas nuevas |
  |---|---|---|---|
  | `PantallaEscaner` | 852 | 373 | `acceso/escaner/`: `hooks`, `Resultado`, `EntradaExcepcional`, `RegistroManual`, `tipos` |
  | `PantallaPlantillas` | 665 | 133 | `constancias/plantillas/`: `TarjetaPlantilla`, `NuevaPlantilla`, `EditorPlantilla`, `comunes` |
  | `PantallaColaboradores` | 434 | 98 | `organizar/colaboradores/`: `GenerarCodigo`, `DesignarResponsable`, `ListaCodigos`, `ListaEquipo`, `comunes` |
  | `PantallaPerfil` | 393 | 123 | `cuenta/perfil/`: `SeccionFoto`, `FormularioDatos`, `SeccionCorreo`, `comunes` |
  | `PantallaEmision` | 391 | 109 | `constancias/emision/`: `Emision`, `comunes` |

  Ninguna pantalla pasa ya de 373 líneas. Se descartó partir las siguientes (~310–350 líneas): tienen una sola responsabilidad.
- **Dónde:** carpetas de la tabla.

### B6 · Excepciones tragadas en silencio
- **Mala práctica:** *excepciones ignoradas* (`.catch(() => undefined)`). Cinco sitios descartaban cualquier fallo de la copia local de la credencial, la purga de datos, el borrado al cerrar sesión y la sincronización.
- **Por qué es un problema:** un fallo real (IndexedDB lleno, bloqueada o corrupta) no deja ninguna pista: el soporte no puede saber por qué una persona no tiene copia sin conexión. Es lo que RNF21 pide evitar.
- **Cómo se corrigió:** `enSegundoPlano()` e `intentar()` mantienen el comportamiento (el fallo no molesta a la persona ni rompe la pantalla) pero lo mandan al registro de errores del cliente, que ya elimina datos personales.
- **Dónde:** `lib/segundoPlano.ts`; `sesion.tsx`, `PantallaGafete.tsx`.

### B7 · Conversión de tipos para esquivar el compilador
- **Mala práctica:** *casts que ocultan una discrepancia* (`as unknown as`). `p_plantilla_id: null as unknown as string` al emitir constancias.
- **Por qué es un problema:** el cast apaga la comprobación de tipos en esa línea: si la función de la BD cambia, el compilador no avisa. Y la causa (la firma de Postgres no distingue `uuid` de `uuid null`, así que `supabase gen types` marca el parámetro como no nulo) quedaba sin documentar.
- **Cómo se corrigió:** el tipo `ArgsNulos` en `lib/api/rpc.ts` declara **una vez** qué parámetros acepta nulos la BD, con su explicación (RN-60b). La pantalla ya no castea. No hace falta migración: la función ya aceptaba `null`.
- **Dónde:** `lib/api/rpc.ts`, `constancias/emision/Emision.tsx`.

### B8 · `any` en el cargador de pantallas
- **Mala práctica:** *`any` sin justificación*.
- **Por qué es un problema:** el tipo `any` desactiva la comprobación en todo lo que toca.
- **Cómo se corrigió:** se intentó tiparlo bien (con genéricos) y no es posible: cada pantalla tiene sus propios props y `lazy` pide un tipo común. Queda **un** `any`, aislado, comentado y con la regla desactivada solo en esa línea. Dejarlo justificado es mejor que ocultarlo con un truco.
- **Dónde:** `app/router.tsx`.

---

## C. Acceso a datos

### C1 · Acceso a Supabase repetido en cada pantalla (`rpc` y consultas)
- **Mala práctica:** *lógica de acceso a datos dentro de la UI y repetida* (un `const { data, error } = await supabase…; if (error) throw error;` copiado por todo el proyecto). Unas 90 llamadas en 23 pantallas.
- **Por qué es un problema:** cada pantalla decide a su manera cómo manejar el error (algunas lo olvidaban, otras lo hacían distinto); el nombre de una función de la BD queda como cadena suelta sin ayuda del compilador; cambiar la forma de llamar exige tocar decenas de archivos.
- **Cómo se corrigió:** `rpc(nombre, args)` está tipado con `database.types` (el compilador revisa nombre, parámetros y resultado) y lanza el error original; `consulta(…)` hace lo mismo con `select/insert/update/delete`, conservando el tipo de éxito sin `| null`. Se migraron 14 + 19 archivos con transformaciones mecánicas verificadas por `tsc`. En el camino apareció un choque de nombres real en `PantallaSolicitar` (una variable local `consulta` tapaba la función; `tsc` no lo detectaba porque `consulta.length` seguía siendo válido).
- **Dónde:** `lib/api/rpc.ts`, `lib/api/consulta.ts`.

### C2 · `rpc` con el error manejado dentro de la pantalla
- **Mala práctica:** *dos formas de fallar*. Muchos manejadores hacían `setTrabajando(true); const { error } = await supabase.rpc(…); setTrabajando(false); if (error) return setError(…)`: el estado de «cargando» se apagaba a mano en cada camino.
- **Por qué es un problema:** si se añade una salida temprana y se olvida apagar el estado, el botón queda «Trabajando…» para siempre; y el patrón de manejo de errores variaba por pantalla.
- **Cómo se corrigió:** se convirtieron a `try { await rpc(…) } catch (e) { return setError(traducirError(e)) } finally { setTrabajando(false) }`: el estado se apaga siempre, pase lo que pase. Seis manejadores de forma mecánica (plantillas, regenerar credencial, cancelar inscripción, resolver conflicto, revocar invitación, retirar miembro) y seis a mano con lógica propia (inscribirse, crear/reenviar solicitud, suspender/reactivar, registrar asistencia, descargar precarga, sincronizar). En los de asistencia se conservó exactamente la regla «sin red → se resuelve con la precarga».
- **Dónde:** `PantallaEscaner`, `escaner/hooks`, `sincronizacion`, `PantallaSupervision`, `PantallaSolicitar`, `inscripciones/comunes`, `TarjetaPlantilla`, `PantallaGafete`, `PantallaConflictos`, `ListaCodigos`, `ListaEquipo`.

### C3 · Nombres de buckets y errores de Storage repartidos
- **Mala práctica:** *cadenas mágicas y manejo de errores duplicado*. Once llamadas `supabase.storage.from('avatares' | 'portadas' | 'plantillas' | 'constancias')` con `{ error } … if (error) throw` copiado.
- **Por qué es un problema:** un error de tipeo en el nombre del bucket solo se descubre en ejecución; y borrar archivos huérfanos tras un fallo se hacía a ciegas (el resultado se descartaba).
- **Cómo se corrigió:** `lib/api/almacenamiento.ts` define el tipo `Bucket` y las operaciones (`subirArchivo`, `borrarArchivo`, `descargarArchivo`, `urlFirmada`, `urlPublica`), todas lanzan el error. La limpieza de huérfanos usa `borrarArchivoSiExiste`, que registra el fallo en lugar de descartarlo. Cambio de comportamiento menor y deseado: un borrado de limpieza que falle ahora deja rastro.
- **Dónde:** `lib/api/almacenamiento.ts`; `SeccionFoto`, `perfil/comunes`, `PantallaEditarEvento`, `eventos/comunes`, `NuevaPlantilla`, `TarjetaPlantilla`, `EditorPlantilla`, `PantallaMisConstancias`, `lib/constancias`.

### C4 · Dos caminos de error en las pantallas de cuenta
- **Mala práctica:** *manejo de errores duplicado*. En iniciar sesión, registrarse, recuperar y cambiar contraseña o correo, cada pantalla tenía `if (error) { setError(traducirErrorAuth(error)); return }` **y además** un `catch` que hacía lo mismo.
- **Por qué es un problema:** si se cambia el mensaje o se añade un paso, hay que acordarse de los dos sitios; y la regla «un correo sin cuenta no es un error» (para no revelar quién tiene cuenta) estaba escrita dentro de una pantalla.
- **Cómo se corrigió:** `lib/api/cuenta.ts` (`iniciarSesion`, `registrarCuenta`, `terminarSesion`, `pedirRecuperacion`, `cambiarContrasena`, `pedirCambioCorreo`) lanza siempre el error de Auth; la pantalla tiene un solo `catch`. La excepción `user_not_found` quedó dentro de `pedirRecuperacion`, con su comentario. Las suscripciones a la sesión (`onAuthStateChange`, `getSession`) se dejaron donde están a propósito: son infraestructura de `sesion.tsx` y `registroErrores.ts`.
- **Dónde:** `lib/api/cuenta.ts`; `PantallaInicioSesion`, `PantallaRegistro`, `PantallaRecuperar`, `SeccionCorreo`, `PantallaPerfil`.

### C5 · Consultas y mutaciones de tablas dentro de los componentes
- **Mala práctica:** *acceso a datos en la capa de presentación* (la UI conoce el esquema). 31 archivos de pantallas y componentes importaban el cliente de Supabase y armaban a mano `supabase.from('tabla').select('columnas').eq(…)`: unas 27 consultas con `consulta(…)` más unas 25 llamadas con `count`, filtros opcionales, `insert/update/delete` y `Promise.all`.
- **Por qué es un problema:** *(1) acoplamiento al esquema*: renombrar una columna o cambiar un `select` obliga a buscar en decenas de pantallas; *(2) duplicación*: la misma consulta (p. ej. «un evento por id», «sesiones de un evento») vivía en varios archivos con columnas distintas por descuido; *(3) pruebas*: no hay un punto donde simular los datos; *(4) revisión de seguridad*: para saber qué consulta la app a la BD había que leer todas las pantallas.
- **Cómo se corrigió:** se crearon módulos por dominio en `lib/api/` con **funciones con nombre** (`eventoPorId`, `misInscripciones`, `solicitudesPendientes`, `plantillasDe`, `buscarEventos`, `paginaBitacora`, `contarAsistencias`…). El encadenado de Supabase (tabla, columnas, filtros, orden) vive solo ahí, con el mismo código y los mismos tipos de antes; las pantallas llaman `await eventoPorId(id)`. Los filtros opcionales (supervisión, bitácora) se arman dentro de la función, y los conteos usan `contar()` y `conTotal()`.

  | Módulo | Contenido |
  |---|---|
  | `lib/api/eventos.ts` | eventos, actividades, sesiones, catálogo público, conteos del escáner, control de acceso, crear/actualizar/eliminar |
  | `lib/api/solicitudes.ts` | bandeja, detalle, mis solicitudes, reenvío, organizaciones |
  | `lib/api/perfiles.ts` | perfil propio, avatar, credencial (QR) |
  | `lib/api/plantillas.ts` | plantillas de constancia y gafete (listar, crear, diseño, eliminar) |
  | `lib/api/personal.ts` | avisos, inscripciones y membresías propias, rol de plataforma |
  | `lib/api/administracion.ts` | supervisión (organizaciones, eventos, personas) y bitácora |
  | `lib/api/rpc.ts`, `consulta.ts`, `almacenamiento.ts`, `cuenta.ts` | funciones de la BD, desenvolver resultados, Storage, Auth (C1–C4) |

  Se eligieron funciones por dominio y no un «repositorio» genérico ni una clase por tabla: es lo más pequeño que quita el acoplamiento y mantiene los tipos que ya infiere `supabase-js`. La constante `COLUMNAS_EVENTO` se mudó con las consultas que la usan.
- **Cómo se evita que vuelva:** regla de ESLint `no-restricted-imports` en `src/routes/**` y `src/components/**`: importar `lib/supabase` o `@supabase/supabase-js` ahí es un **error** («agrega una función en `src/lib/api/`»). Solo `app/sesion.tsx` (suscripción a la sesión) y los módulos de `lib/` usan el cliente.
- **Dónde:** `lib/api/*.ts` y todas las pantallas que los llaman; `frontend/eslint.config.js`.

---

## D. Seguridad y despliegue

### D1 · Política de seguridad de contenido incompleta
- **Mala práctica:** *defensa en profundidad a medias* (auditoría A-06): solo se bloqueaba el *iframe* (`frame-ancestors`).
- **Por qué es un problema:** sin una CSP completa, un script inyectado (XSS) podría cargarse desde cualquier origen o enviar datos a un servidor ajeno.
- **Cómo se corrigió:** CSP completa en modo **solo informar** (`Content-Security-Policy-Report-Only`): permite `self`, `*.supabase.co` y `wasm-unsafe-eval` (el lector de QR), nada más. No se activó de forma obligatoria porque no se puede comprobar contra el dominio real hasta desplegar: una CSP demasiado estricta rompería la app sin aviso. `docs/19` explica cómo promoverla.
- **Dónde:** `frontend/netlify.toml`.

---

## E. Errores que introdujo el propio refactor (y cómo se detectaron)

Un refactor también puede romper cosas. Estos son los que aparecieron; los dos primeros los atrapó una herramienta, el tercero **solo lo atrapó la E2E**.

### E1 · Una función local tapaba a la importada (recursión infinita al cerrar sesión)
- **Mala práctica:** *sombreado de nombres* (*shadowing*). Al mover el cierre de sesión a `lib/api/cuenta.ts` la función se llamó `cerrarSesion`, igual que la función local `cerrarSesion(confirmado)` de `PantallaPerfil`. Dentro del componente, `await cerrarSesion()` ya no llamaba a la de Auth: **se llamaba a sí misma**.
- **Por qué es un problema:** el botón «Cerrar sesión» navegaba al catálogo pero **nunca cerraba la sesión** (la persona seguía autenticada). Es un fallo de seguridad en equipos compartidos (A-03).
- **Por qué no lo vio `tsc`:** el nombre importado quedó «sin usar», y mi script de limpieza de imports lo borró en lugar de avisar; el código seguía compilando porque la función local cumple la firma.
- **Cómo se detectó:** la E2E `cuenta.spec.ts › iniciar y cerrar sesión` (tras salir, esperaba ver «Iniciar sesión»).
- **Cómo se corrigió:** la función de la capa de datos se llama `terminarSesion` (un nombre que ningún componente usa) y se comprobó que ningún otro nombre de `lib/api/` se repita en un archivo que lo importe. **Regla que queda:** un import «sin usar» justo después de migrar una llamada es una señal de alarma, no algo que limpiar sin mirar.
- **Dónde:** `lib/api/cuenta.ts`, `PantallaPerfil.tsx`.

### E2 · Variable local con el nombre de la función nueva
- **Mala práctica:** *sombreado de nombres*. En `PantallaSolicitar`, `const consulta = useDeferredValue(…)` tapaba a `consulta()` de `lib/api`.
- **Por qué es un problema:** `consulta.length` (texto) pasaba a ser la aridad de la función (1): la búsqueda de organizaciones habría dejado de mostrar resultados, sin ningún error.
- **Cómo se detectó / corrigió:** al leer el diff de la migración; la variable pasó a `buscada`. `tsc` no avisa porque `.length` existe en ambos tipos.
- **Dónde:** `PantallaSolicitar.tsx`.

### E3 · Rutas de los tests tras mover carpetas
- **Mala práctica:** *dependencias ocultas por ruta*, ya descritas en A4/A5. Se detectaron con `vitest` al primer intento.

**Moraleja:** `tsc` y ESLint no sustituyen a las E2E. Por eso, al terminar el refactor se corrió toda la E2E (resultado en «Cifras»).

---

## Lo que no se tocó (y por qué)
- **Migraciones ya aplicadas** (p. ej. la `025`, 1026 líneas): una migración aplicada no se edita; los cambios de esquema van como migración nueva (CONTRIBUTING.md).
- **`select * into v_x` en funciones PL/pgSQL:** ahí es correcto (llena un registro de una sola fila).
- **Las 91 funciones `SECURITY DEFINER`:** todas fijan `search_path`; los `grant` a `anon` son de lectura pública o de `verificar_folio`.
- **Historial de `12-bitacora.md`:** conserva las rutas de su época.
- **`onAuthStateChange` / `getSession`** en `sesion.tsx` y `registroErrores.ts`, y `functions.invoke` en `lib/constancias.ts`: infraestructura de `lib/`, no pantallas.

## Pendiente (a propósito)
- **Pruebas unitarias de `lib/api/`.** Hoy se ejercitan por las E2E; añadirlas pide un doble del cliente de Supabase (se puede, ahora que hay un solo punto donde simularlo).
- **CSP obligatoria** tras el primer despliegue (D1).
- **Pantallas de 310–350 líneas** (`PantallaEditarEvento`, `PantallaSupervision`, `PantallaSolicitar`): una sola responsabilidad cada una.

## Cifras
**E2E (Playwright, 2026-12-01, tras `db:reset`):** 43 pasan y 4 se omiten a propósito (las capturas del manual, `CAPTURAS=1`): 42 en la suite completa más la de constancias, que necesita `functions:serve`. Se corrió tres veces: tras la capa de datos de `rpc`/Storage/Auth (1 falla: E1, ya corregida), y tras mover las consultas a `lib/api/` (C5), sin fallos.

Vitest 522 (36 archivos) · contrato 71 · pgTAP 678 (25 archivos, corridos desde `backend/`) · `tsc` y ESLint sin avisos · `vite build` correcto · pantalla más larga: 373 líneas (antes 852) · llamadas directas a Supabase en pantallas: de ~90 a **0** (regla de ESLint que lo impide).
