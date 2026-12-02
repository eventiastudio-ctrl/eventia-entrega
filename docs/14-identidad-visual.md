# 14 · Identidad visual

Decisión **D71** (2026-11-28, el equipo): la app usa un solo estilo, **«Ticket»**: cada evento es un boleto de taquilla con talón perforado. Hay **11 paletas** que la persona elige, en dos **formas** de boleto. Fuente: `fuentes/EJEMPLOS PARA EL CSS_075424.pdf` (hecho por el equipo). Reemplaza a «Cristal y aurora» (D33) y a los 13 estilos intercambiables (D49, D57, D58). Se conserva el logo **«Visor»**. Lo marcado *(agregado)* no venía en el PDF y se definió al construir para cubrir RNF05 y RNF10.

Estos valores se implementan como variables CSS: la paleta predeterminada (Jacaranda) en `:root` de `src/styles.css`, las otras diez en `src/estilos/paletas.css` y la estructura del boleto en `src/estilos/ticket.css`. Ningún componente usa colores sueltos.

## Colores base (paleta Jacaranda)
| Token | Hex | Uso |
|---|---|---|
| `--color-fondo` | `#ece6f6` | Fondo de la página; texto sobre el color de estado en P25 |
| `--color-riel` | `#fdf8ef` | Riel de navegación (lateral en escritorio, barra abajo en el celular) |
| `--color-texto` | `#2b2140` | Texto general |
| `--color-texto-fuerte` | `#241246` | Títulos, texto de campos |
| `--color-etiqueta` | `#584d6c` | Etiquetas de campos, texto secundario |
| `--color-enlace` | `#5b2a9e` | Enlaces |
| `--color-acento-1` | `#5b2a9e` | Acción principal: botón, pestaña activa, ficha elegida, foco |
| `--color-acento-2` | `#241246` | Botón al señalarlo |
| `--color-texto-boton` | `#ffffff` | Texto sobre el acento (cada paleta lo redefine) |

## Estados *(agregado, RNF10)*
Siempre **color + ícono + texto**; en el escáner, además vibración opcional.

**Íconos dibujados** *(pulido de interfaces, 2026-11-22)*: los íconos de estado y navegación son SVG de `src/components/Icono.tsx`, con el mismo trazo redondeado de la barra (`stroke-width` 2.4 a tamaño de texto, 2.8 en el círculo de P25) y el color del texto que acompañan. Ya no se usan glifos Unicode (✓, ◷…), que cambiaban de forma y grosor según la fuente de cada estilo. Los datos siguen usando el glifo como clave (`'✓'`, `'◷'`, `'✕'`, `'!'`, `'i'`, `'●'`, `'○'`, `'■'`, `'✎'`, `'↻'`, `'←'`, `'›'`), así que la lógica no cambia. Son decorativos (`aria-hidden`): el texto los nombra.

| Token | Hex | Ícono | Uso |
|---|---|---|---|
| `--estado-exito` | `#1d6b3a` | ✓ círculo | `OK` «Acceso registrado» |
| `--estado-aviso` | `#7d4b00` | ! triángulo | `SIN_INSCRIPCION`, avisos |
| `--estado-error` | `#a81e17` | ✕ círculo | `QR_INVALIDO`, `CREDENCIAL_REVOCADA`, `EVENTO_NO_ACTIVO`, `NO_AUTORIZADO`, errores de formulario |
| `--estado-neutro` | `#4f4c45` | reloj | `YA_REGISTRADO` (con hora del primer registro), pendiente de sincronizar |

En la pantalla de resultado (P25) el fondo ocupa toda la pantalla con el color de estado y el texto va en `--color-fondo`. En las paletas claras los estados son oscuros y en las oscuras (Negro y oro, Medianoche y oro rosa) son claros; en las once, texto de fondo sobre estado y estado sobre tarjeta cumplen AA (≥ 4.5:1). `src/styles.test.ts` lo comprueba por paleta. En el catálogo los estados van en recuadro punteado, como el sello de un boleto.

## Cartulina *(agregado, D71)*
Las tarjetas son cartulina opaca (`--vidrio-tarjeta-opaca`) con borde de 1.5 px (`--vidrio-tarjeta-borde`) y esquinas de 10 px; los campos, cartulina más clara (`--vidrio-campo-relleno`) con borde de 1.5 px. No hay transparencias ni desenfoque. Los nombres `--vidrio-*` se conservan para no tocar cada componente.

## Tipografía
Una sola familia, **Archivo** (variable, autoalojada con `@fontsource-variable/archivo`, disponible sin conexión), con su eje de anchura: condensada (`wdth` 62) y negra (900) en los títulos, como la letra del PDF; normal en el resto.

| Elemento | Peso | Tamaño | Espaciado |
|---|---|---|---|
| Título de pantalla (mayúsculas, condensado) | 900 | 34 px; 44 px desde 768 px | 0.01em |
| Nombre del evento en el boleto (mayúsculas, condensado) | 900 | 26 px; 40 px en el destacado | 0.01em |
| Subtítulos (`h2`, `h3`, condensados) | 800 | según la pantalla | 0.01em |
| Etiquetas de campo (mayúsculas) | 600 | 11 px | 0.04em |
| Texto de campos y cuerpo | 400 | 14 px (16 px en pantallas de lectura) | — |
| Botón (mayúsculas) | 800 | 13 px | 0.06em |
| Enlaces (subrayados) | 400; 700 en «Crear cuenta» | 13 px | — |

## Medidas
| Elemento | Medida |
|---|---|
| Diseño base | Móvil 390 × 844 |
| Cuadro del logo | 76 × 76 px, esquinas 10 px |
| Campos | alto mínimo 46 px |
| Botón | alto mínimo 48 px, esquinas 6 px |
| Talón del boleto | 64 px (celular), 104 px desde 600 px; 72/96 px en la forma de código de barras; 96/150 px con foto |
| Margen lateral | 16 px *(agregado)* |

### Escritorio *(agregado, RNF05)*
- ≥ 768 px: el contenido se centra con ancho máximo de 960 px; formularios en tarjeta de 420 px.
- ≥ 1024 px: las secciones de organizar y admin usan menú lateral fijo de 240 px.
- El escáner (P24) siempre ocupa la pantalla completa.

## Logo «Visor»
Lienzo de 100 × 100: cuatro esquinas en «L» de 12 a 88, grosor 6, puntas redondeadas; letra «e» como arco de radio 20 centrado en (50, 52), grosor 7; barra de lectura horizontal de 30 a 70, grosor 5.

Medidas que faltaban *(agregado, 2026-11-21)*: brazos de las esquinas de 16 (de 12 a 28 y de 72 a 88); la barra va en y = 52 y hace de travesaño de la «e»; el arco sale de (70, 52) en sentido antihorario y deja abierta la parte inferior derecha hasta 40° bajo la horizontal (termina en 65.32, 64.86). Cuadro de fondo con esquinas de 24.

Implementación: componente `src/components/LogoVisor.tsx` (`version` oscura o clara, `conFondo`, `decorativo` para ocultarlo a lectores de pantalla si al lado ya dice «Eventia», `tamano`), con colores por clases `.logo-visor…` que usan los tokens `--logo-*`. El favicon `public/logo-visor.svg` repite la geometría con los colores de la versión oscura; la prueba `LogoVisor.test.tsx` comprueba que coincidan.

| Versión | Esquinas y «e» | Barra | Fondo |
|---|---|---|---|
| Oscura (favicon) | `#f2efe6` | `#ff6a4d` | `#151515` |
| En la app (D71) | `--logo-trazo` | `--logo-barra` | `--logo-fondo` (los define cada paleta) |
| Clara (documentos impresos: gafete, constancia) | `#151515` | `#e4472b` | `#f1efe8` |

Palabra «eventia» en minúsculas, Helvetica Neue (o Arial) 700, 42 px, espaciado −1 px.

El logo «Gafete con cordón» queda descartado para v1.

## Navegación *(agregado, D43, D44)*
- Con sesión, toda pantalla de la app lleva la barra de pestañas, salvo las de cuenta (P1, P2, P34) y el escáner (P24). Sin sesión no hay barra.
- Móvil: barra fija abajo en `--color-riel` con perforación arriba, ícono de trazo de 24 px y etiqueta de 11 px (sin mayúsculas, para que «Calendario» quepa en 390 px); la activa en cápsula de `--color-acento-1` con `--color-texto-boton`, con `aria-current="page"`. Respeta `safe-area-inset-bottom`.
- ≥ 1024 px: riel lateral fijo de `--ancho-menu` (240 px) en `--color-riel`, separado del contenido por una línea perforada, con el logo y «Eventia» arriba y las pestañas con ícono y etiqueta en fila; la activa, en cápsula de acento.
- Pestañas: Eventos · Inscrip. · Calendario (u Organizar, si es miembro de algún evento) · Gafete · Admin (solo ADM) · Perfil. Perfil queda activa también en sus subpantallas (solicitudes, notificaciones, constancias y, para miembros, calendario).
- Perfil termina con un menú en tarjeta: «Mi calendario» (solo miembros), «Mis solicitudes de evento», «Notificaciones», «Mis constancias».

## Estilo «Ticket» y paletas *(D71)*
Un solo mundo: la **taquilla**. Cada evento del catálogo es un boleto de cartulina con su talón perforado; el resto de la app (tarjetas, campos, botones, estados, navegación) usa la misma cartulina, la letra condensada y el recuadro punteado. La persona elige la paleta en el catálogo (cápsula «Paleta · nombre», un `<select>` nativo) o en Perfil (rejilla de radios con muestra, nombre y forma). Se guarda en el dispositivo (`localStorage`, clave `eventia-paleta`) y `index.html` la aplica antes de pintar como `data-paleta` (y `data-forma="barras"` si toca) en `<html>`; Jacaranda es la predeterminada y no lleva atributos. Una clave vieja (`eventia-estilo`) se ignora.

| Id | Paleta | Forma | Tema | Fondo | Acento | Cuerpos del boleto (grupos 1–4) | Talones (grupos 1–4) |
|---|---|---|---|---|---|---|---|
| `jacaranda` | Jacaranda | talón | claro | `#ece6f6` | `#5b2a9e` | `#fffaf2` · `#fffaf2` · `#fffaf2` · `#fffaf2` | `#f9c3a0` · `#cbb8f0` · `#bfe3d4` · `#ffe08a` |
| `caribe` | Mar Caribe | talón | claro | `#ddefeb` | `#0d6e68` | `#fffaf2` · `#fffaf2` · `#fffaf2` · `#fffaf2` | `#f6c0a0` · `#9fdccf` · `#f3d79b` · `#b9dcf2` |
| `rosa` | Rosa mexicano | talón | claro | `#fde1ea` | `#b8155a` | `#ff92b4` · `#63d7c6` · `#ffd23f` · `#c8b4f0` | `#ffd23f` · `#b8155a` · `#ff92b4` · `#63d7c6` |
| `marino` | Azul marino y arena | talón | claro | `#e8e6e1` | `#1f3a5f` | `#c9d5e3` · `#e8dcc0` · `#d5dee8` · `#efe3c8` | `#c8ad85` · `#4a6890` · `#c8ad85` · `#8aa0bb` |
| `vino` | Vino y champagne | talón | claro | `#f2e7e4` | `#7a1f35` | `#ebd0d3` · `#f2e2c8` · `#e0c0c5` · `#f1e6e2` | `#c9a46a` · `#7a1f35` · `#e6d2a6` · `#b98a91` |
| `oro` | Oro antiguo | talón | claro | `#f2ebda` | `#7a5714` | `#ecd9a4` · `#f6ebcd` · `#e3cf9c` · `#f6ecd2` | `#b89040` · `#5c4519` · `#efe3c0` · `#c8a458` |
| `negro` | Negro y oro | código de barras | oscuro | `#15130e` | `#e3bd63` | `#17140e` · `#d9b45e` · `#17140e` · `#d9b45e` | `#17140e` · `#d9b45e` · `#17140e` · `#d9b45e` |
| `champagne` | Champagne suave | código de barras | claro | `#efe8dc` | `#5a4630` | `#59462f` · `#e6d8b8` · `#e6d8b8` · `#59462f` | `#59462f` · `#e6d8b8` · `#e6d8b8` · `#59462f` |
| `rosaoliva` | Rosa antiguo y oliva | código de barras | claro | `#f6ece9` | `#7d4652` | `#7d4652` · `#dbe0c1` · `#dbe0c1` · `#7d4652` | `#7d4652` · `#dbe0c1` · `#dbe0c1` · `#7d4652` |
| `oceano` | Océano y menta | código de barras | claro | `#e6efee` | `#2f5d63` | `#2f5d63` · `#cfe6df` · `#cfe6df` · `#2f5d63` | `#2f5d63` · `#cfe6df` · `#cfe6df` · `#2f5d63` |
| `medianoche` | Medianoche y oro rosa | código de barras | oscuro | `#121a31` | `#d9b46a` | `#f0e3c4` · `#253261` · `#f0e3c4` · `#253261` | `#d9a48c` · `#d9b46a` · `#d9a48c` · `#d9b46a` |

**Anatomía del boleto** (`PantallaCatalogo.tsx`, `src/estilos/ticket.css`):
- **Cuerpo**: nombre en condensada negra; debajo, la organización (en la forma de código de barras, «tipo · organización»; en la forma talón el tipo va en el talón y aquí solo lo leen los lectores de pantalla); fechas; lugar; estado en recuadro punteado si aplica; botón «Ver detalle» con la tinta del boleto (con contorno en Jacaranda y Mar Caribe, relleno en las demás, como en el PDF). El número de serie «Nº 0000» va fijo arriba a la derecha (forma talón). En la forma de código de barras el cuerpo lleva además un marco interior. Sin línea pequeña en mayúsculas encima del nombre: repetía el tipo, que ya está en el talón.
- **Talón**: separado por una línea perforada con dos muescas (medias lunas en cada pieza, con la línea del boleto dibujada alrededor del corte). Forma talón: el tipo en vertical. Forma de código de barras: barras y número. Si el organizador subió portada, la foto llena el talón.
- **Cartulina por tipo** (antes por posición en la lista): 1 semana cultural y otro · 2 concurso y taller · 3 congreso y conferencia · 4 feria y baile (`src/lib/boleto.ts`). Así el color dice algo y no cambia al filtrar.
- **Destacado**: con tres o más boletos, el primero (el más próximo) ocupa las dos columnas en escritorio y muestra dos líneas de su descripción.

**Ajustes de UX/UI respecto al PDF** (D71, el equipo pidió aplicar buenas prácticas):
- El número de serie y el código de barras salen del `id` del evento (`numeroSerie`, `barrasDe`): no cambian al filtrar ni al recargar. Son decorativos (`aria-hidden`); el código de barras no se escanea (el acceso usa el QR del gafete, RN-41).
- Sin las estrellas «★★★★★» del PDF: se leen como calificación y Eventia no califica eventos.
- «ADMIT ONE» no se usa: la interfaz va en español (regla 9 de `CONTRIBUTING.md`) y un boleto del catálogo no es una entrada (la inscripción es otra cosa, regla 1).
- «Evento destacado · Facultad…» del PDF se resuelve sin rótulo inventado: el primero de la lista se agranda y ya dice su tipo y organización.
- Filtro de tipo en **fichas** de un toque (las del PDF, pág. 5) con `aria-pressed`, solo con los tipos que hay en el catálogo; en el celular se desplazan a lo ancho. La fecha sigue en lista desplegable.
- Contraste AA de cada combinación en las once paletas (texto, estados, botones, tinta sobre cada cartulina y talón; bordes de campos ≥ 3:1), comprobado por `styles.test.ts`. Objetivos táctiles de 44 px, también en el botón del boleto.
- **Gafete (P10)**: el QR va en un boleto con su talón abajo, tras la perforación, con el nombre de la persona en la cartulina del grupo 1; el QR conserva su fondo propio (`--qr-fondo`).
- El logo y «Eventia» van arriba del riel en escritorio; en el celular el logo sigue junto al título.

## Movimiento *(agregado, pulido D49; D71)*

Movimiento para dar respuesta y continuidad, nunca de adorno. Tokens: `--duracion-corta` 150 ms, `--duracion-media` 240 ms, `--curva-salida` `cubic-bezier(0.16, 1, 0.3, 1)`.

| Momento | Qué hace |
|---|---|
| Cambio de paleta | La paleta nueva se revela en un círculo que nace en la opción elegida y cubre la ventana (View Transitions, 560 ms). Sin soporte del navegador o con «reducir movimiento», cambia al instante (`cambiarPaleta`, `radioRevelado` en `src/lib/estilo.ts`). |
| Llegada de pantalla | `.pantalla-app` entra con opacidad y 6 px de desplazamiento (240 ms). |
| Avisos, errores y confirmaciones | Aparecen con 4 px de caída (200 ms). |
| Botones, filtros y pestañas | Color, fondo y borde en 150 ms; al presionar, escala 0.97 (80 ms); el ícono de la pestaña se encoge al tocarlo. |
| Boleto del catálogo (la firma) | Al señalarlo o enfocar su botón, el talón se separa 3 px por la perforación y gira 1.2° (240 ms). Con «reducir movimiento», no se mueve. |

Con «reducir movimiento» se quitan los desplazamientos y el talón no se separa; los cambios de color que confirman una acción se mantienen.

## Pantallas sin diseño en el PDF
- **P34 Recuperar contraseña** (2026-11-21): sigue el estilo de P1 (logo, título EVENTIA y una tarjeta). Primera vista: correo y «Enviar enlace»; después, aviso de éxito «Revisa tu correo». En `/recuperar-contrasena/nueva`: contraseña nueva y confirmación, o un aviso de error con «Pedir un enlace nuevo» si el enlace venció.

- **P12 Solicitar evento** (detalles que el wireframe no define): el campo «Organización» es un buscador (D36) que muestra hasta 8 coincidencias desde 2 letras; al elegir una queda en una tarjeta con borde `--color-acento-1` y «Cambiar». «+ Registrar nueva organización» cambia el buscador por los campos de la nueva (nombre, tipo, correo de contacto, sitio web opcional). Descripción y justificación van en campos separados (D37). Al reenviar, arriba se muestran las observaciones del administrador.
- **P13 Mis solicitudes**: una tarjeta por solicitud con nombre, estado (ícono + texto), tipo · organización · fechas, observaciones y fecha de revisión. Rechazada: «Corregir y reenviar». Aprobada: «Configurar mi evento» (P15). Si hubo reenvíos, «Revisiones anteriores (n)» se despliega con las observaciones de cada una.
- **Menú de Admin** (paso 12): sobre P28, P30 y P32, una fila de enlaces «Solicitudes · Supervisión · Bitácora» con un filete abajo; la actual en blanco con subrayado de acento.
- **P30 Supervisión** (paso 12): píldoras Organizaciones · Eventos · Usuarios; «Buscar» con botón (nombre; en usuarios, nombre o correo); «N resultados» o «Se muestran 50 de N». Tarjetas en rejilla con nombre (en eventos, enlace al detalle), estado (Activo ✓, el del evento o «! Suspendido»), datos mínimos (tipo, organización o evento principal, fecha; en usuarios, correo y «Administrador»). Suspendido: «Desde el … Motivo: …» y «Reactivar». «Suspender…» abre en la tarjeta una confirmación con borde de error que explica qué pasa (usuario: entra pero no escribe; evento u organización: sale del catálogo, solo lectura, no se borra nada), el campo «Motivo» y «Suspender» (peligro) / «Cancelar». Suspensión heredada: estado en amarillo y «Suspendido por su evento principal / su organización: se reactiva desde allá», sin botón.
- **Aviso de privacidad** (`/privacidad`, paso 13): texto de lectura (máx. 40rem, 16 px, interlineado 1.55) con cinco secciones de título de 18 px; enlace «← Volver al catálogo». Se llega desde una nota bajo «Crear cuenta» en P2 y desde el menú de P3.
- **Error y 404** (paso 13): logo, título («Algo salió mal» o «Página no encontrada»), una nota y botones compactos («Recargar» e «Ir al catálogo»), alineados a la izquierda en el ancho de formulario. Sin barra de pestañas.
- **P32 Bitácora** (paso 12): filtros Acción · Desde · Hasta (en fila desde 720 px). Lista de tarjetas: acción en negrita con la fecha a la derecha y datos en dos columnas (Quién, Evento o Actividad, Persona, Detalle). «Cargar más» centrado. Al ORG, con «← Mis eventos» y el nombre de su evento en la nota.
- **P28 Bandeja**: filtros en píldora (Pendientes, Aprobadas, Rechazadas) con el número de cada estado (responde la pregunta del wireframe sobre la insignia); el filtro queda en la URL (`?estado=`). Pendientes de la más antigua a la más reciente; resueltas al revés. Tarjetas con solicitante, organización, fechas y fecha de recepción o revisión; en ≥ 768 px, dos columnas.
- **P29 Detalle**: tarjetas de solicitante y organización (con contacto y sitio web), datos del evento, revisión y revisiones anteriores. Para resolver: «Observaciones» (obligatorias al rechazar) y dos botones: «Aprobar» (principal) y «Rechazar» (`.boton--peligro`: contorno y texto en `--estado-error`). Si es la propia, en lugar del formulario un aviso de que la debe revisar otro administrador (RN-11).
- **P5 Catálogo**: encabezado con logo y «Eventos»; sin sesión, «Iniciar sesión» arriba a la derecha y sin barra. Buscador (nombre, lugar u organización, sin distinguir acentos) selector de Fecha (Cualquier fecha, Hoy, Próximos 7 días, Próximos 30 días, en hora de Mérida) y fichas de Tipo (D71). Los filtros quedan en la URL. Cada evento es un boleto (ver §Estilo «Ticket»): una columna en el celular, dos desde 900 px, y el más próximo a todo lo ancho cuando hay tres o más; la foto del organizador va en el talón. Solo eventos raíz. «Inscripciones cerradas» como estado cuando el evento está cerrado.
- **P6 Detalle**: portada grande, tipo · organización, nombre, cuándo, dónde, aforo, descripción y, si es agrupador, la lista de actividades publicadas. Mientras no exista P7 (paso 7), una actividad se abre con la misma pantalla y su enlace de regreso lleva al evento.
- **Finalizado (D48)**: un evento publicado o cerrado que ya terminó lleva el estado «◷ Finalizado» (neutro) en P5, P6 y P14–P16, en lugar de «Inscripciones cerradas». En P5 van al final, el más reciente primero.
- **P14 Mis eventos**: tarjetas en **una sola columna** (2026-11-30: la rejilla de dos columnas partía la vista; P30 y P28 conservan la rejilla) con nombre, estado (o «Suspendido»), tipo · clase (Independiente, Agrupador, Actividad) · roles, fechas; «Solicitar nuevo evento» arriba. El «Administrar» del wireframe es una **lista de destinos** bajo los datos (filas de 44 px separadas por un filete, texto a la izquierda y › a la derecha), en el orden del trabajo: Editar evento, Actividades, Colaboradores, Inscritos, Control de acceso, Conflictos, Ver en el catálogo; cada una solo si el rol y el estado la permiten. Antes eran hasta siete botones del mismo peso: la lista se lee más rápido y crece con los pasos 10 y 11 (Plantillas, Emisión, Reportes) sin cambiar de forma.
- **P15 Editar evento**: cuatro tarjetas: Estado (texto de lo que significa y botones de transición; el principal es «Publicar»; «Cancelar» en rojo con confirmación en línea), Portada (16:9, cambiar o quitar), Datos (el «Estado» del wireframe no es un selector: cada transición tiene reglas) y Operación (P33: entrada excepcional y porcentaje para constancia). Cancelado o suspendido: aviso arriba y campos deshabilitados.
- **P17 Colaboradores** (paso 6): solo para el ORG del raíz, desde «Colaboradores» en P14. Arriba, dos tarjetas (lado a lado desde 1024 px): «Generar código» (rol; actividad si es responsable de un agrupador; usos y vencimiento opcionales; el código nuevo sale grande, con su enlace y «Copiar enlace») y «Designar responsable» (actividad y correo). Debajo, «Códigos» (código espaciado, estado Activa ✓ / Vencida ◷ / Agotada ■ / Revocada ✕, rol · actividad · usos x/∞ · vence; «Revocar» con la nota de que quien ya canjeó sigue) y «Equipo» (nombre, correo, rol · actividad · código o «designado»; «Retirar» con confirmación, nunca para el organizador). Cancelado: aviso, sin formularios, se puede retirar. Suspendido: solo lectura.
- **Unirse** (`/unirse`, `/unirse/:codigo`, D52): una tarjeta estrecha con el campo «Código» en letra grande y espaciada; con el enlace el código ya viene escrito y solo se confirma. Al canjear: aviso con el rol y el evento y «Ir a mis eventos».
- **P16 Actividades**: encabezado con «Nueva actividad», resumen del evento (fechas y aforo), aviso si el evento no está publicado. Cada actividad: nombre, estado, horario · lugar · aforo, botones de estado, «Editar» (el formulario sustituye a la tarjeta) y «Eliminar» solo en borrador, con confirmación.
- **P7 dentro de P6** (paso 7): en una actividad o un evento autónomo, tarjeta «Inscripción» bajo los datos: cupos («12 de 40 lugares libres» o «Sin límite de lugares»), mi estado (✓ Inscrito / ○ No inscrito) y un solo botón según el caso: «Inscribirme», «Cancelar inscripción» (confirmación en línea), «Sin cupo» deshabilitado, «Inicia sesión para inscribirte» (vuelve aquí), o una nota (cerradas, aforo general lleno, ya empezó, entrada libre). Si se traslapa con otra inscripción, aviso con su nombre y hora en lugar del botón (D53). En la lista de actividades del agrupador, cada fila dice sus lugares libres o «Sin cupo»; el aforo del agrupador dice los libres del general.
- **P8 Mis inscripciones**: «Próximas» (confirmadas sin terminar, por fecha) e «Historial» (canceladas, finalizadas y de eventos cancelados, la más reciente primero). Tarjeta: nombre, estado (✓ Confirmada, ○ Cancelada, ✕ Evento cancelado, ◷ Finalizada), evento principal, fecha · lugar, «Ver detalle» y «Cancelar» solo antes de empezar (D54).
- **P9 Mi calendario**: botones «Día» y «Semana» (de lunes a domingo), flechas para moverse y «Volver a hoy». Por día: fecha (hoy resaltado) y bloques con la hora a la izquierda y nombre, evento · lugar a la derecha, con filete del color de acento. En semana solo se listan los días con algo.
- **P18 Inscritos**: selector de actividad en un agrupador («Todas las actividades»), resumen (inscritos o participantes distintos y lugares libres), buscador por nombre o correo sin acentos, casilla «Mostrar también las canceladas» y tarjetas con nombre, estado, correo y fecha de inscripción. Se llega desde «Inscritos» en P14 (cualquier miembro; el RESP en su actividad).
- **P10 Mi gafete** (paso 8): tarjeta blanca con el QR (SVG propio de módulos, para que el color salga de los tokens `--qr-modulo` y `--qr-fondo`, oscuro sobre blanco en los cinco estilos y legible por cualquier cámara) y el nombre debajo; nota «muéstralo en la entrada… sube el brillo». «Generar código nuevo» (secundario) con confirmación en línea («el código actual dejará de servir»). Revocada: tarjeta con «✕ Credencial revocada», fecha y motivo, y «Generar código nuevo» como botón principal. Debajo, «Gafete para imprimir» (paso 10, D59): una tarjeta por evento raíz o autónomo con inscripción (nombre, fechas y «Descargar PDF» secundario); sin red, nota de que el PDF necesita conexión. El aviso «funciona sin conexión» desde el paso 9. Sin red muestra la copia guardada en IndexedDB con un aviso «● Sin conexión: es la copia guardada el …».
- **P23 Control de acceso**: tarjetas por actividad (o evento autónomo) que el usuario puede escanear; arriba las abiertas («● Abierta» y botón «Escanear»), luego las próximas («◷ Abre a las 09:00» si es hoy, «Abre el 24 nov 2026, 09:00» si no) y al final las terminadas o no disponibles (título atenuado). Se llega desde «Control de acceso» en cada evento publicado de P14.
- **P24 Escáner**: pantalla completa sin barra; arriba «←» (volver a P23), actividad y evento, y «● En línea / Sin conexión»; en medio la cámara con el recuadro guía y linterna si la hay; abajo «Registrados: N · M inscritos» (las excepcionales cuentan como registradas, no como inscritas) y «Registro manual» / «Usar la cámara»; si el evento permite entradas excepcionales y hay conexión, debajo un botón de ancho completo **«Registrar entrada excepcional»** (hoja con «Nombre de la persona», resultados con el correo enmascarado y «Elegir», y luego el formulario de P26 con motivo obligatorio). Sin permiso o sin cámara: aviso y «Registrar a mano». Registro manual: «Nombre o correo» + «Buscar», tarjetas con estado («✓ Inscrito», «! Canceló», «◷ Entró 10:32») y «Registrar entrada» → «Sí, registrar» / «No».
- **P25 Resultado**: capa a pantalla completa con el color de estado; ícono en círculo, título grande, nombre de la persona, detalle y botones a lo ancho: «Siguiente escaneo» (fondo `--color-fondo`, con el foco) y, si aplica, «Entrada excepcional» o «Reintentar» (contorno). Verde y gris muestran una barra que se vacía en 2 s y se cierran solos (D55); con movimiento reducido no hay barra, pero se cierran igual. El título hereda el color del texto de estado (no el de los encabezados).
- **Barra de estado del escáner** (paso 9, RNF20): debajo del encabezado, en letra de enlace y color de etiqueta: «N pendientes» (enlace a P27; en amarillo de aviso y subrayado si hay alguno), «Precarga 11:52», «Sincronizado 11:53» y, con red, «Actualizar precarga» a la derecha. Sin red y sin precarga: aviso de error en lugar de la cámara y «Elegir otra actividad» (O11). Resultados guardados sin red dicen «Guardado sin conexión: se enviará al volver la señal.»; un código fuera de la precarga: verde «Registrado sin verificar» (entrada libre) o amarillo «No está en la precarga» (D56). En P26 sin red: «Persona sin verificar» si no hay nombre y la capacidad con la nota «Estimada sin conexión».
- **P27 Cola sin conexión** (sin diseño en el PDF): resumen «N pendientes» + «● En línea / Sin conexión», «Sincronizar ahora» (deshabilitado sin red o sin pendientes), aviso con el resumen «n sincronizadas, m en revisión, k rechazadas». Tarjetas: nombre (o «Persona sin verificar»), estado (◷ Pendiente, ↻ Enviando, ✓ Sincronizada, ! En revisión, ✕ Rechazada), actividad · fecha y hora · excepcional/manual y el motivo en palabras. Primero las rechazadas (con «Quitar»), luego en revisión, pendientes y sincronizadas.
- **P11 Mis constancias** (paso 10): «← Perfil», nota «cualquiera puede comprobar una constancia con su folio», tarjetas con evento (y su principal), «✓ Emitida», concepto · fecha, «Folio EVT-…» en negrita y «Descargar PDF» (principal) + «Ver verificación»; si el PDF no está, «◷ PDF en preparación». Vacío: «Aún no tienes constancias».
- **P19 Plantillas** (paso 10, D60): secciones «Constancias» y «Gafete» (solo en el raíz) con «En uso: «…» / diseño de Eventia» y tarjetas (nombre, ✓ En uso / Sin usar, tipo · orientación; «Editar diseño», «Usar esta» o «Dejar de usar», «Eliminar» con confirmación). Al final, «Nueva plantilla»: tipo, nombre e imagen (PNG/JPG, 5 MB; la ayuda dice el tamaño). Editor: vista previa con la proporción de la página (carta o 4 × 6 in), la imagen estirada igual que en el PDF y cada dato como recuadro punteado con texto de muestra (el QR, un damero); se arrastra o se mueve con flechas (Mayús = 5 %). Panel (a la derecha en ≥ 1024 px): lista de datos con casilla «mostrar» y «Ajustar», y del elegido: horizontal y vertical (%), tamaño (pt; QR en % del ancho), color, alineación y negrita. «Guardar diseño», «Vista previa en PDF», «Volver»; aviso «! Cambios sin guardar». Los recuadros del lienzo no usan el objetivo táctil de 44 px: el panel numérico es la alternativa.
- **P4 Notificaciones** (paso 11): «Marcar todas como leídas» arriba y «N sin leer.» / «Estás al día.». Tarjetas con un punto a la izquierda (lleno en acento = sin leer; aro neutro = leída; el lector oye «Sin leer:»), título (en negrita y blanco si es nuevo), mensaje y fecha «Hoy, 09:30» / «Ayer, 23:00» / «3 nov» (hora de Mérida). El título es un enlace a donde se atiende el aviso (`destinoNotificacion`) y al seguirlo se marca leído. «Marcar leída» por aviso, a la derecha (abajo en el celular).
- **Contador de avisos** (paso 11): círculo de acento con el número (hasta «99+») en la esquina del ícono de Perfil; el lector oye «Perfil, 3 notificaciones sin leer». En el menú de Perfil, «3 sin leer» junto a «Notificaciones». En Periódico, sin íconos, el círculo va en la esquina de la pestaña.
- **P21 Reportes** (paso 11): «Exportar CSV» arriba a la derecha, filtro de actividad (agrupador), cuatro cifras en rejilla (2 × 2 en el celular, 4 en ≥ 720 px): Inscritos, Asistentes («n por QR · m manuales»), Asistencia (%), Excepcionales («sin inscripción, aparte»). «Por actividad»: tarjeta con nombre, estado, fecha y seis números (3 × 2 en el celular, 6 en fila en ≥ 720 px), y una barra de una sola serie (riel neutro con filete, relleno de acento, extremos de 4 px) que solo refuerza el porcentaje escrito; sin barra, «Entrada libre…» o «Aún no hay inscritos.». Al final, cómo se calcula el porcentaje.
- **P22 Mis actividades asignadas** (paso 11): la misma lista de P14 (una columna) con solo las actividades donde el usuario es responsable, sin «Solicitar nuevo evento» y con «← Todos mis eventos». En P14, «Ver solo mis actividades asignadas (n)» cuando además tiene otros roles. Cada tarjeta del RESP lleva «Editar descripción» (D67), que abre `/organizar/:id/descripcion`: formulario de una sola área de texto, nota de que horario y lugar los cambia el organizador, aviso de éxito y «← Mis actividades asignadas»; en una actividad cancelada o suspendida muestra el aviso en lugar del formulario.
- **P20 Emisión de constancias** (paso 10): selectores «Constancia de» (agrupador: general o cada actividad), «Tipo» (participante o responsable) y «Mostrar» (solo quienes cumplen / todos). «Diseño: «…»» con enlace a Plantillas. Resumen «N por emitir · M emitidas · K sin PDF · J no cumplen». Tarjetas con casilla, nombre, correo, «Asistió a 4 de 5 (80 %)» y, a la derecha, el folio (✓ con PDF, ! sin PDF) o «✕ No cumple». Botones «Emitir N constancias», «Generar PDF pendientes (n)» y «Vista previa»; progreso «Generando PDF: 25 de 40…». Antes de terminar: aviso «Podrás emitir constancias cuando termine (fecha) o cuando lo cierres» (D62).
- **Verificar constancia** (`/verificar`, paso 10): pública. «✓ Constancia válida» con filete verde y folio, otorgada a, evento, concepto y fecha; o «✕ No encontramos ese folio» con la forma esperada. Debajo, campo para verificar otro folio.
- **P31 Revisión de conflictos** (sin diseño en el PDF): como P18. Resumen de pendientes y resueltos, casilla «Mostrar también los resueltos», tarjetas con nombre, estado (! Pendiente, ✓ Aceptado, ✕ Rechazado), correo, motivo en negrita + detalle, actividad · hora de escaneo · quién lo registró, motivo de la excepcional. «Decidir» despliega «Nota (opcional)», «Aceptar asistencia», «Rechazar» y «Cancelar»; si el motivo es aforo, nota de que aceptarla lo supera.
- **P26 Entrada excepcional**: hoja que sube desde abajo (centrada en ≥ 768 px) con nombre y correo, capacidad («27 lugares libres», «sin límite» o «Sin capacidad») y «Motivo (obligatorio)»; «Autorizar» se deshabilita si no se permite o no hay lugar.

## Variables CSS
Todo vive en `:root` de `src/styles.css` (paleta Jacaranda); cada paleta de `src/estilos/paletas.css` redefine los colores en su bloque `:root[data-paleta="id"]`. Las tablas de colores y estados de arriba y esta son la fuente: `src/styles.test.ts` lee cada fila `| \`--token\` | \`valor\` |` y falla si el CSS no coincide, si hay colores fuera de `:root` o de los bloques de paleta, si `ticket.css` trae colores o si un `.tsx` trae colores sueltos. Las muestras del selector (`--muestra-{id}-fondo`, `-a`, `-b`) también viven en `:root`.

| Token | Valor | Uso |
|---|---|---|
| `--vidrio-tarjeta-opaca` | `#fffaf2` | Cartulina de tarjetas, selector y hojas |
| `--vidrio-tarjeta-borde` | `#5b3e96` | Borde de 1.5 px de tarjetas y boletos (forma talón); perforación del riel |
| `--vidrio-campo-relleno` | `#fffdf9` | Campos |
| `--vidrio-campo-borde` | `#5b3e96` | Borde de 1.5 px de campos |
| `--logo-trazo` | `#241246` | Logo en la app: esquinas y «e» |
| `--logo-barra` | `#a8440a` | Logo en la app: barra |
| `--logo-fondo` | `#fffaf2` | Logo en la app: fondo |
| `--logo-claro-trazo` | `#151515` | Logo claro (impresos) |
| `--logo-claro-barra` | `#e4472b` | Logo claro |
| `--logo-claro-fondo` | `#f1efe8` | Logo claro |
| `--qr-modulo` | `#111111` | QR: módulos (todas las paletas) |
| `--qr-fondo` | `#ffffff` | QR: fondo (todas las paletas) |
| `--ancho-titulo` | `62` | Eje `wdth` de Archivo en títulos (condensada) |
| `--peso-titulo` | `900` | Títulos |
| `--tam-titulo` | `28px` | Título «EVENTIA» |
| `--espaciado-titulo` | `0.01em` | Títulos |
| `--tam-etiqueta` | `12px` | Etiquetas, errores de campo |
| `--tam-cuerpo` | `14px` | Cuerpo y campos |
| `--tam-lectura` | `16px` | Pantallas de lectura (`.lectura`) |
| `--tam-boton` | `13px` | Botón |
| `--tam-enlace` | `13px` | Enlaces |
| `--radio-tarjeta` | `10px` | Tarjeta, boleto, logo |
| `--radio-campo` | `6px` | Campos, botón, fichas |
| `--tam-logo` | `76px` | Cuadro del logo |
| `--alto-campo` | `46px` | Campos |
| `--alto-boton` | `48px` | Botón |
| `--objetivo-tactil` | `44px` | Mínimo táctil |
| `--margen-lateral` | `16px` | Margen lateral |
| `--ancho-contenido` | `960px` | ≥ 768 px |
| `--ancho-formulario` | `420px` | ≥ 768 px |
| `--ancho-menu` | `240px` | ≥ 1024 px |
| `--boleto-1` | `#fffaf2` | Cuerpo del boleto, grupo 1 |
| `--boleto-1-tinta` | `#241246` | Texto y botón del boleto, grupo 1 |
| `--boleto-1-serie` | `#a8440a` | «Nº» del boleto, grupo 1 |
| `--talon-1` | `#f9c3a0` | Talón, grupo 1 |
| `--talon-1-tinta` | `#241246` | Texto, perforación y barras del talón, grupo 1 |
| `--boleto-2` | `#fffaf2` | Cuerpo del boleto, grupo 2 |
| `--boleto-2-tinta` | `#241246` | Texto y botón del boleto, grupo 2 |
| `--boleto-2-serie` | `#a8440a` | «Nº» del boleto, grupo 2 |
| `--talon-2` | `#cbb8f0` | Talón, grupo 2 |
| `--talon-2-tinta` | `#241246` | Texto, perforación y barras del talón, grupo 2 |
| `--boleto-3` | `#fffaf2` | Cuerpo del boleto, grupo 3 |
| `--boleto-3-tinta` | `#241246` | Texto y botón del boleto, grupo 3 |
| `--boleto-3-serie` | `#a8440a` | «Nº» del boleto, grupo 3 |
| `--talon-3` | `#bfe3d4` | Talón, grupo 3 |
| `--talon-3-tinta` | `#241246` | Texto, perforación y barras del talón, grupo 3 |
| `--boleto-4` | `#fffaf2` | Cuerpo del boleto, grupo 4 |
| `--boleto-4-tinta` | `#241246` | Texto y botón del boleto, grupo 4 |
| `--boleto-4-serie` | `#a8440a` | «Nº» del boleto, grupo 4 |
| `--talon-4` | `#ffe08a` | Talón, grupo 4 |
| `--talon-4-tinta` | `#241246` | Texto, perforación y barras del talón, grupo 4 |

Clases base: `.marca__titulo`, `.marca__logo`, `.tarjeta`, `.campo` (`__etiqueta`, `__entrada`, `__error`), `.boton` (`--secundario`, `--peligro`), `.enlace` (`--fuerte`), `.estado--{exito,aviso,error,neutro}`, `.pantalla-estado--…` (P25), `.filtro`, `.contenedor`, `.contenedor-formulario`, `.disposicion-gestion` (`__menu`), `.lectura`. Del boleto (`ticket.css`): `.boleto` (`--destacado`, `--con-foto`), `__cuerpo`, `__serie`, `__nombre`, `__dato`, `__origen` (`-tipo`), `__accion`, `__descripcion`, `__talon` (`--foto`), `__talon-tipo`, `__barras`, `__talon-serie`; `data-grupo` (1–4) elige la cartulina. `.selector-paleta`, `.muestra-paleta--{id}`, `.fichas` y `.gafete__talon`.

## Filas de acción y botones *(pulido de interfaces, 2026-11-22)*
- `.acciones` es una fila flexible: el texto de un botón **nunca se parte en dos líneas**; si no cabe, el botón baja entero. En el celular los botones llenan su fila (pulgar); desde 768 px miden lo que su texto (mínimo 132 px), alineados a la izquierda. Un enlace dentro de la fila («Ver detalle») va primero, a su tamaño y con 44 px de alto.
- **Deshabilitado**: sin degradado ni relleno de acento, texto en `--color-etiqueta` y borde punteado, para que no se lea como disponible (antes solo bajaba la opacidad y el degradado seguía pareciendo activo).
- **P5**: en el celular, «Iniciar sesión» va en la fila del logo, a la derecha; el selector de paleta baja a su propia fila. En escritorio, selector y botón juntos a la derecha.
- **Casillas**: la caja de 22 px se alinea con la primera línea del texto; el objetivo táctil es toda la etiqueta (44 px).

## Accesibilidad (RNF10)
- Contraste mínimo AA (4.5:1 texto, 3:1 componentes) comprobado con Lighthouse o axe en el paso 13.
- Foco visible en todos los controles; objetivos táctiles ≥ 44 px.
- Respetar `prefers-reduced-motion` en las transiciones y en la separación del talón.
