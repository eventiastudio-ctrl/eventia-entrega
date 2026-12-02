# Revisión de los lineamientos del curso y del informe de hallazgos · 2026-11-28

La hizo Equipo Eventia, sobre la rama `hallazgos-pruebas` (desde `documentacion-y-auditoria`, commit `763418d`). Fuentes, en `checar/` (sin versionar):

- `DOC-20261127-WA0002.pdf`: **Lineamientos del Proyecto Integrador**, Ingeniería de Software, 5.º semestre (Desarrollo de Aplicaciones Web, Diseño de Bases de Datos y Construcción de Software). Metadatos del PDF: creado el 14 de noviembre de **2023**.
- `Informe_Eventia_final.docx`: **Informe de hallazgos e incidencias** de las pruebas funcionales y de usabilidad (7 hallazgos, 11 figuras).

## 1. Lineamientos del curso contra Eventia

Leyenda: ✅ cumple · 🟡 cumple en parte o con una adaptación que hay que justificar · ❌ no cumple · ⬜ pendiente (planeado).

### 1.1 Desarrollo de Aplicaciones Web

| Criterio | Estado | En Eventia |
|---|---|---|
| FrontEnd con HTML5, CSS3 y JavaScript | 🟡 | React 19 + TypeScript (se compila a HTML5 + JS). Es JavaScript, pero no «a mano» |
| Etiquetas HTML5 bien anidadas, estándares W3C | ✅ | `main`, `header`, `nav`, `section`, `footer`, roles ARIA; Lighthouse accesibilidad 100 (`08` C4) |
| Apariencia uniforme con CSS3 en archivo externo | ✅ | `src/styles.css`, `src/estilos/ticket.css` y `paletas.css` (D71) |
| Interactividad del lado del cliente con JavaScript | ✅ | Toda la app (escáner, filtros, calendario, cambio de paleta…) |
| **BackEnd con PHP y MySQL (o MariaDB)** | ❌ | **Supabase: PostgreSQL + PostgREST + Edge Function en Deno**. No hay PHP ni MySQL |
| Publicado en línea en un servidor gratuito | ⬜ | Netlify + Supabase decidido (D69); falta crear las cuentas (`13` paso 13, «Despliegue») |
| Entregar todos los archivos fuente | ⬜ | Repositorio en GitHub (lo publica el equipo) |
| **Sistema de ventas en línea** | 🟡 | Eventia gestiona **eventos** (un servicio), sin ventas ni pagos (fuera de alcance, regla 8 de `CONTRIBUTING.md`) |
| Tipos de usuario cliente, vendedor y administrador | 🟡 | Equivalencia: participante ≈ cliente, organizador ≈ vendedor, ADM = administrador. Los roles de evento no son globales (`00` §Actores) |
| Cliente gestiona su «compra»: añadir, eliminar, buscar | 🟡 | Inscribirse (añadir), cancelar (eliminar), buscar en el catálogo (RF07, RF19) |
| Vendedor gestiona inventario: altas, bajas, cambios, búsquedas | 🟡 | Organizador: crear actividades, editar, cancelar, buscar (RF03–RF05). «Baja» = cancelar; no se borra |
| Administrador con acceso a todos los módulos | 🟡 | ADM: solicitudes, supervisión, suspensiones, bitácora. **No** organiza eventos ajenos ni los borra (D66) |
| Datos del cliente con 5 o más tipos de control (texto, radio, checkbox, lista, textarea…) | ❌ | Registro y perfil: solo texto, correo, teléfono, contraseña y archivo (foto). Sin radio, lista ni textarea en los datos del cliente. (La solicitud de evento sí tiene lista, textarea y fechas) |
| 3 o más categorías de productos | ✅ | Tipos de evento (`eventos_tipo_ck`), con filtro en el catálogo |
| Producto con id, nombre, descripción, categoría y datos para «venderlo» | ✅ | Evento: id, nombre, descripción, tipo, fechas, lugar, aforo, cupos |
| Formularios CRUD de cada tabla | 🟡 | Hay formularios para lo que el usuario gestiona; tablas como `auditoria`, `asistencias` o `constancias` solo se escriben por RPC (regla 2) y no tienen CRUD libre a propósito |
| Reportes: inventario, ventas, clientes, por categoría, más vendidos, fechas de mayor y menor venta | 🟡 | RF14: inscritos, asistentes y % por evento y actividad, con CSV. No hay reporte por categoría, ranking de eventos más concurridos ni fechas de mayor/menor inscripción |

### 1.2 Diseño de Bases de Datos

| Criterio | Estado | En Eventia |
|---|---|---|
| Modelo entidad-relación | ✅ | `11` (diagrama `erDiagram`) y `16` (generado) |
| Modelo relacional | ✅ | `11` y `16` (tablas, llaves, restricciones) |
| **Implementación en MySQL** | ❌ | **PostgreSQL** (Supabase), 23 migraciones |
| CRUD sobre la BD desde el lado del administrador | 🟡 | El ADM lee todo y suspende/reactiva; no hay un CRUD genérico de tablas (sería saltarse la RLS y las RPC) |
| Módulo de consultas a la BD (consultas mínimas por proyecto) | 🟡 | Supervisión (RF18), bitácora (RF33) y reportes (RF14) con filtros. Falta saber cuáles son las «consultas mínimas» que fijó el profesor |

### 1.3 Construcción de Software

| Criterio | Estado | En Eventia |
|---|---|---|
| Código documentado, con un estándar de codificación evidente | 🟡 | Comentarios con RF/RN en cada archivo; TypeScript estricto; commits convencionales (`10`). No hay un documento que nombre el estándar ni un linter (auditoría A-07) |
| **Complejidad ciclomática** de las funciones principales (añadir, eliminar, buscar) | ❌ | No se ha calculado. Candidatas: `inscribir`, `cancelar_inscripcion`, búsqueda del catálogo (`catalogo.ts`) |
| Casos de prueba sistematizados para cada una | 🟡 | `08` y 615 pgTAP, 539 Vitest y 35 E2E; falta presentarlos por función junto con su complejidad |
| Prueba de aceptación (requisitos contra aplicación) | 🟡 | `09` (trazabilidad RF → pantalla → prueba). Falta el documento de aceptación firmado/llenado |

### 1.4 Entregables genéricos

| Entregable | Estado | En Eventia |
|---|---|---|
| Documento de requisitos: objetivo, RF, RNF, diagrama de casos de uso, tecnologías | ✅ | `00` (RF01–RF33, RNF01–RNF21), `17` §7 (casos de uso), `17`/`18` (tecnologías) |
| Documento de diseño: interfaces y funciones con parámetros y retorno | ✅ | Interfaces en `fuentes/`, funciones en `05` (contratos RPC) y `16` |
| **Manual de usuario** con pantallas, instalación, usuarios y contraseñas | ❌ | No existe. Instalación sí está (`10`, `15`); usuarios de prueba en el seed |
| Fechas: 1 dic. funcionalidad completa en servidor remoto; 8 dic. entrega | ⬜ | Falta el despliegue (`13` paso 13) |

### 1.5 Conclusión

Lo que **no se puede arreglar con código** sin rehacer el proyecto: PHP y MySQL. Eventia se construyó sobre la especificación v2.1 del equipo (`fuentes/`), con React + Supabase. El PDF de lineamientos es de 2023 y su temática es «libre… venta de productos o servicios». Hay que **confirmar con el profesor** si el cambio de tecnología y de temática está aprobado. Si no lo está, la decisión es del equipo.

Lo que **sí se puede cerrar** a tiempo, si el equipo lo pide: manual de usuario, complejidad ciclomática con sus casos de prueba, documento de aceptación, reportes adicionales (por tipo de evento, eventos más concurridos, días con más y menos inscripciones), más tipos de control en el perfil y el despliegue.

## 2. Informe de hallazgos

| Id | Hallazgo | Diagnóstico | Estado |
|---|---|---|---|
| 01 | Entrada excepcional solo por QR | Es el diseño actual: RN-58 limita la búsqueda manual a los **inscritos** de la actividad y RN-54 ofrece la excepcional solo tras un escaneo `SIN_INSCRIPCION`. No es un defecto | **[PROPUESTA]** RN-58a en `01` |
| 02a | «Sí, registrar» no responde en el celular sin conexión | **Defecto confirmado.** La app se abrió por `http://100.64.142.215:5173`. Fuera de `https` o `localhost`, el navegador no ofrece `crypto.randomUUID`; el botón lo llamaba para el `id_cliente` y lanzaba un error, sin mostrar nada. Pasaba también al escanear y al autorizar una excepcional | ✅ corregido |
| 02b | No abre la cámara en el celular | Del entorno, no del código: `getUserMedia` exige `https`. La app ya lo dice («La cámara solo funciona con una conexión segura (https)») y ofrece el registro manual. En Netlify será `https` | Sin cambio; ver `10` §Probar desde el teléfono |
| 03a | La bitácora no muestra los escaneos QR | Es lo que manda RN-101: se auditan las **entradas excepcionales y los registros manuales**, no cada escaneo normal. Quién y cuándo registró cada asistencia sí se guarda (`asistencias.registrado_por`, `escaneado_en`, `metodo_registro`) | Sin cambio; se puede mostrar en el reporte detallado (05) |
| 03b | Autorregistro de asistencia | Confirmado: `registrar_asistencia` no impide que el personal se registre a sí mismo; ninguna regla lo prohíbe (RN-51). Es una decisión de política | **[PROPUESTA]** RN-51a en `01` |
| 04 | Sin regreso en Control de acceso, Mi calendario y Unirse | Defecto de usabilidad | ✅ corregido |
| 04 | El aviso de privacidad abierto desde Perfil regresa al catálogo | Defecto de usabilidad | ✅ corregido |
| 05 | El reporte no lista a las personas | Es el alcance de RF14 (cifras por evento, RN-80…82). La lista de inscritos (RF22) sí identifica a cada persona, pero no dice si asistió | **[PROPUESTA]** RN-83 en `01` |

### Arreglos

- **02a:** `src/lib/ids.ts` (`nuevoIdCliente`): usa `crypto.randomUUID` si existe y, si no, arma un UUID v4 con `crypto.getRandomValues`, que sí existe en `http`. Lo usan el escáner (QR, manual y excepcional) y las plantillas de constancias. Pruebas: `ids.test.ts` (3) y la E2E «sin crypto.randomUUID…» en `acceso.spec.ts`. Esa E2E **falla con el código anterior** (no aparece ningún resultado) y pasa con el arreglo.
- **04:** `src/lib/volver.ts` (`origenVolver`) y el componente `EnlaceVolver`:
  - Control de acceso: «← Mis eventos».
  - Unirse a un evento: «← Mi perfil».
  - Mi calendario: «← Mi perfil» solo si se llegó desde Perfil, porque para un participante es una pestaña.
  - Aviso de privacidad: el enlace aparece arriba y abajo; vuelve a Perfil o al registro según de dónde se llegó, y al catálogo si se abrió directo.

  El origen viaja en el `state` de la navegación y solo se aceptan orígenes conocidos, así no puede usarse como redirección abierta. Pruebas: `volver.test.ts` (4) y `e2e/navegacion.spec.ts` (2).

### Pendiente del entorno de pruebas

Las tres E2E de `acceso.spec.ts` dependen de una BD recién reiniciada (`npm run db:reset`). La BD local tiene ahora los datos de las pruebas del equipo y la actividad del seed quedó fuera de su ventana de acceso («Fuera de horario»). No se reinició para no borrar esos datos.
