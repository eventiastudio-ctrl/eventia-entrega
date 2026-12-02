# 25 · Manual de operación (producción)

Para quien administra Eventia ya desplegada (Netlify + Supabase en la nube). Complementa `19-despliegue.md` (cómo publicar) con lo que pasa **después**: qué revisar, cómo respaldar, cómo recuperarse y cómo actuar ante un problema. Todo lo de este documento lo hace el equipo con sus cuentas (`19`, `07` D68).

> **Estado:** guía basada en la arquitectura real (`17`, `19`) y en las funciones de Supabase y Netlify disponibles al 2026-12-01. Los pasos marcados **[verificar]** dependen del plan contratado o del panel vigente: confírmalos la primera vez y corrige este documento.

## 1. Piezas y quién las controla
| Pieza | Qué es | Dónde se administra | Datos que guarda |
|---|---|---|---|
| Sitio (PWA) | Archivos estáticos | Netlify (repo de despliegue) | Ninguno |
| Base de datos | PostgreSQL con RLS | Supabase → proyecto | Todos los datos de negocio |
| Auth | Cuentas y sesiones | Supabase → Authentication | Correos, contraseñas (hash) |
| Storage | `avatares`, `portadas`, `plantillas`, `constancias` | Supabase → Storage | Imágenes y PDF |
| Edge Function | `generar_constancias` | Supabase → Edge Functions | Ninguno |
| Correo | SMTP propio (D70) | Supabase → Authentication → SMTP | — |

## 2. Cuentas y accesos
- Usa cuentas **del equipo**, no personales, para Netlify, Supabase y GitHub (D68). Al menos **dos** personas con acceso de propietario a cada una.
- Guarda las llaves en un gestor de contraseñas: contraseña de la base, llave `service_role` (secret) y credenciales SMTP. **Nunca** en el repositorio ni en el chat.
- **Administradores de Eventia** (rol de plataforma): no hay pantalla para crearlos. Primer administrador y los siguientes:
  ```sql
  update public.perfiles set rol_plataforma = 'administrador' where correo = '<correo>';
  ```
  (SQL Editor de Supabase). Quitar el rol: mismo `update` con `'usuario'`. Mantén 2 o 3 administradores; revisa la lista de vez en cuando:
  ```sql
  select correo, nombre_completo from public.perfiles where rol_plataforma = 'administrador';
  ```
- **Al salir alguien del equipo:** quita su acceso a Netlify, Supabase y GitHub, y si conocía la contraseña de la base o la llave secret, **rota la llave** (§6).

## 3. Revisión periódica
| Frecuencia | Qué revisar | Cómo |
|---|---|---|
| Diaria (durante eventos) | El sitio abre, se puede iniciar sesión y mostrar un gafete | Recorrido corto de `23` PM-01, PM-18, PM-21 |
| Semanal | Errores del cliente | Supabase → Table Editor → `errores_cliente`, ordenada por `creado_en`; busca rutas o mensajes que se repitan (ya vienen sin datos personales) |
| Semanal | Uso de la base y de Storage | Supabase → Reports / Usage: tamaño de la base, Storage y usuarios activos frente al límite del plan **[verificar]** |
| Mensual | Bitácora | `/admin/bitacora`: suspensiones, revocaciones y resoluciones inesperadas |
| Mensual | Dependencias | `npm audit` en `frontend/` y `backend/`; actualiza con el ciclo de calidad de `19` §5 |
| Antes de cada evento grande | Prueba de carga y Lighthouse apuntando al sitio real | `08` C1–C4, `npm --prefix backend run carga` (con cuidado: contra producción solo con datos de prueba) |

## 4. Respaldos y restauración
**Qué respaldar:** la base (todo el negocio), Storage (portadas, plantillas, PDF de constancias) y el repositorio (código y migraciones, ya en GitHub).

| Qué | Cómo | Cada cuánto |
|---|---|---|
| Base de datos | Respaldos automáticos del proyecto de Supabase **[verificar si el plan los incluye y cuántos días conserva]**; además, un volcado propio: `npx supabase db dump --linked -f respaldo-AAAA-MM-DD.sql` (desde `backend/`, con el proyecto enlazado) | Antes de cada migración y al menos semanal; diario durante eventos |
| Datos solamente | `npx supabase db dump --linked --data-only -f datos-AAAA-MM-DD.sql` | Igual |
| Storage | Descarga los buckets desde el panel o con la API de Storage **[verificar]**; `constancias` y `portadas` son lo más valioso (los PDF se pueden regenerar desde la base, las portadas no) | Mensual y antes de eventos |
| Código | Repo completo y repo de despliegue en GitHub | Cada cambio |

- Guarda los volcados **fuera** de Supabase (disco del equipo o nube privada), **cifrados** si contienen correos y teléfonos (son datos personales, `/privacidad`).
- **Prueba la restauración** al menos una vez antes del primer evento real: levanta Supabase local (`npm run db:start`) y carga el volcado con `psql` en una base de pruebas; comprueba que `npm run db:test` pase y que el conteo de filas coincida.

**Restaurar tras un incidente grave**
1. Crea un proyecto Supabase nuevo (o usa la restauración a un punto en el tiempo si el plan la ofrece **[verificar]**).
2. Aplica las migraciones: `npx supabase link --project-ref <nuevo>` y `npm run db:push`.
3. Carga los datos del volcado (`datos-….sql`) con `psql`. Auth: si el respaldo incluye `auth.users`, las cuentas vuelven; si no, las personas se registran de nuevo y se pierde su vínculo con perfiles anteriores.
4. Reaplica secretos (`npx supabase secrets set SITIO_URL=…`) y despliega la función: `npm run functions:deploy`.
5. Actualiza en Netlify `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`, y las *Redirect URLs* de Auth (`19` §2). Vuelve a desplegar el sitio.
6. Recorre `19` §4 (verificación en producción).

## 5. Actualizar la aplicación
**Cambios de código:** ciclo de `19` §5 (lint, tipos, pruebas, E2E, build) → `npm run publicar:frontend` → push al repo de despliegue → Netlify publica solo. Si algo falla, en Netlify → Deploys → «Publish deploy» sobre el despliegue anterior (vuelta atrás inmediata, sin tocar la base).

**Cambios de base de datos:**
1. Respaldo (§4).
2. `npm run db:push` desde `backend/` (las migraciones nuevas se aplican en orden).
3. Despliega el front que las usa **después** de la migración (el front viejo debe seguir funcionando con la base nueva: migraciones compatibles hacia atrás).
4. Las migraciones **no se editan** una vez aplicadas; un error se corrige con otra migración.
5. Tras la migración: `npm run db:types` (tipos) y, si cambió el esquema, `npm run db:docs` (diccionario `16`).

**Función de constancias:** `npm run functions:deploy`; si cambias `_shared/composicion.ts` corre antes `npm run compartido`.

## 6. Llaves y secretos
| Secreto | Dónde vive | Cómo rotarlo |
|---|---|---|
| Llave publicable (`VITE_SUPABASE_ANON_KEY`) | Netlify | Panel de Supabase → API keys; actualiza la variable y vuelve a desplegar |
| Llave secret / `service_role` | Solo Supabase (Edge Function) | Panel → API keys; tras rotarla, redespliega la función. **No sale de Supabase** |
| Contraseña de la base | Gestor de contraseñas | Panel → Database settings |
| Credenciales SMTP | Supabase → SMTP | Cámbialas en el proveedor y en el panel |
| `SITIO_URL` | Secreto de la función | `npx supabase secrets set SITIO_URL=…` |
Si sospechas que se filtró una llave: rótala **primero**, investiga después.

## 7. Qué hacer si algo falla
| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| El sitio no abre | Netlify caído o despliegue roto | Estado de Netlify; si fue un despliegue nuevo, publica el anterior (§5) |
| El sitio abre pero nada carga ni inicia sesión | Supabase caído, pausado o llaves mal puestas | Estado de Supabase; un proyecto gratuito puede **pausarse** por inactividad **[verificar]**: reactívalo en el panel; revisa las variables de Netlify |
| «Ocurrió un error» al guardar | Una RPC falló sin código conocido | Mira `errores_cliente` y los *Logs* de Postgres/API en Supabase |
| No llegan correos (recuperar contraseña) | Límite del correo integrado (2 por hora) o SMTP mal configurado | Configura SMTP propio (D70); revisa *Auth logs* |
| El escáner no abre la cámara | Falta HTTPS o permiso | Debe ser HTTPS; permiso de cámara del navegador; usa el registro manual de respaldo |
| «Fuera de horario» en el escáner | La puerta abre 2 h antes del inicio (o de la sesión) y cierra al terminar | Revisa fechas y sesiones del evento; la hora se muestra en Mérida |
| Los dispositivos siguen con la versión vieja | Service Worker en caché | `/sw.js` debe responder `Cache-Control: no-cache`; pide recargar dos veces o cerrar la app instalada |
| Constancias sin PDF | La función no está desplegada o falla | `npm run functions:deploy`; *Logs* de la función; las constancias se pueden volver a generar (emitir es idempotente) |
| Asistencias en cola sin sincronizar | Dispositivo sin red, o el personal cerró sesión con otra cuenta | Que abra la app con la **misma cuenta** y con red; la cola se conserva (`06`) |
| Alguien reporta abuso o contenido indebido | — | Suspende el evento, la organización o la cuenta desde `/admin/supervision` (con motivo; queda en la bitácora); no se borra nada |
| Se sospecha una filtración de datos | — | Rota llaves (§6), revisa la bitácora y los logs, avisa a las personas afectadas según el aviso de privacidad |

## 8. Datos personales y retención
- Datos que se guardan: nombre, correo, teléfono (opcional), foto (opcional), inscripciones, asistencias y constancias. El teléfono **nunca** sale en listas ni reportes (RN-90).
- **Atender una solicitud de baja o corrección:** la corrección la hace la persona en Perfil. La baja de cuenta no tiene pantalla: se hace en Supabase (Authentication → Users → eliminar) y, por las reglas `ON DELETE` (`11` BD-11, D12), se borran su perfil, credencial, inscripciones, membresías y notificaciones. **La base lo impedirá** si esa persona creó organizaciones o eventos, registró asistencias o emitió constancias (`NO ACTION`: protege el historial); en ese caso reasigna primero o, mejor, **suspéndela** desde `/admin/supervision` (no borra nada). La bitácora conserva sus acciones con el actor en blanco (`SET NULL`).
- **Bitácora:** es inmutable y no tiene caducidad automática; decidan en equipo una política (p. ej. conservarla todo el ciclo del evento) y, si hay que purgar, hágase con una migración explícita (el trigger `proteger_auditoria` impide el borrado normal).
- **Errores del cliente** (`errores_cliente`): sin datos personales; puede limpiarse periódicamente (por ejemplo, filas de más de 90 días) con una consulta del SQL Editor.
- **Reset de datos de ejemplo:** `seed.sql` y `scripts/cuentas-terror.sql` **jamás** se cargan en producción.

## 9. Lista rápida antes de un evento
1. Respaldo de la base y de Storage hecho hoy (§4).
2. Evento publicado, con lugar, fechas, aforo y, si dura varios días, **sesiones** guardadas.
3. Equipo cargado: personal de apoyo con su código canjeado.
4. Personal de apoyo hizo la **precarga con conexión** y probó un escaneo y el registro manual.
5. Prueba de gafete sin red en un teléfono (PM-18).
6. Dos administradores de Eventia disponibles.
7. Plan B: registro manual de respaldo y lista de inscritos (CSV de reportes) impresa.

## 10. Contactos y responsables (llenar)
| Rol | Nombre | Contacto |
|---|---|---|
| Propietario de Supabase | | |
| Propietario de Netlify | | |
| Propietario de GitHub | | |
| Administrador de Eventia 1 | | |
| Administrador de Eventia 2 | | |
