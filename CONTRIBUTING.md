# Guía de contribución y reglas del proyecto
PWA para gestionar eventos, inscripciones, credencial QR, asistencia (con modo sin conexión), constancias y reportes. Proyecto académico (UADY). Stack: React + TypeScript + Vite + Supabase (PostgreSQL, Auth, Storage).

## Estructura (ADR-21)
- `frontend/` — PWA (React + TS + Vite). Es lo único que se despliega en Netlify. `frontend/tests-contrato/` compara el front con `docs/` y `backend/`.
- `backend/` — solo Supabase: `supabase/migrations`, `functions`, `tests`, `seed.sql`; `scripts/` de BD. El CLI de Supabase se ejecuta desde aquí.
- `docs/`, `scripts/` — documentación y utilidades (publicar el front, sincronizar el código compartido).
- Comandos desde la raíz: `npm run dev | build | test | e2e | db:start | db:reset | db:test | db:types | db:docs | compartido | publicar:frontend`. Lint: `npm --prefix frontend run lint`.
- Código compartido front/Edge Function: la fuente es `backend/supabase/functions/_shared/composicion.ts`; tras cambiarlo, `npm run compartido`.
- Repo de despliegue (solo el front): se genera con `npm run publicar:frontend` (`docs/19-despliegue.md`). No se edita a mano.

## Fuente de verdad (leer antes de implementar)
- `docs/README.md` — índice y orden de lectura.
- `docs/00-requisitos.md` — RF01–RF33 y RNF01–RNF21 (fuente: especificación v2.1).
- `docs/01-reglas-de-negocio.md` — reglas `RN-xx`. **Si cambia una regla, cámbiala aquí primero.**
- `docs/02-matriz-permisos.md` — base de RLS.
- `docs/03-diagramas-secuencia.md` y `docs/04-estados.md` — flujos y estados.
- `docs/05-contratos-rpc.md` — funciones RPC, códigos de error, rutas.
- `docs/06-offline.md`, `docs/08-plan-pruebas.md`, `docs/09-trazabilidad.md`, `docs/10-guia-desarrollo.md`.
- `docs/11-base-de-datos.md` — diseño físico de la BD, privilegios, RLS, cambios de esquema decididos y plan de migraciones. `docs/16-diccionario-de-datos.md` se **genera** desde la base (`npm run db:docs`): no se edita a mano.
- `docs/17-arquitectura.md` (diagramas de arquitectura) y `docs/18-decisiones-arquitectura.md` (ADR). `docs/19-despliegue.md` (cómo desplegar) y `docs/20-refactor.md` (qué se refactorizó antes de desplegar). Auditoría: `docs/revisiones/2026-11-28-auditoria.md`.
- `docs/07-decisiones.md` — registro de decisiones (D1–D71 tomadas; estilo «Ticket», D71; despliegue en Netlify desde GitHub, con Supabase). Lo que quede marcado **[PROPUESTA]** no está aprobado: pregunta antes de construir sobre ello.
- `docs/13-plan-construccion.md` — pasos de construcción y su estado. `docs/14-identidad-visual.md` — tokens de diseño, estilos y movimiento. `docs/15-ejecutar-en-windows.md` — puesta en marcha en Windows (`scripts/preparar-windows.ps1`).
- Originales en `docs/fuentes/`: especificación v2.1 (`Eventia_especificación_de_requisitos_del_sistema.pdf`), `Eventia_Propuesta_Completa.docx` (modelo de datos), `Interfaces de Eventia_015057.pdf` y `eventia-interfaces.html` (30 pantallas; P31–P35 sin diseño), `INFORMACION ACERCA DE DISEÑO DE EVENTIA.pdf` `DIAGRAMA DE CLASES DEL LOGUIN.pdf` y `EJEMPLOS PARA EL CSS_075424.pdf` (estilo «Ticket», D71). No se editan: los cambios van a los `.md`.

## Reglas innegociables
1. Distinguir **inscripción** (reserva), **credencial** (QR) y **asistencia** (acceso). Nunca mezclarlas.
2. Inscripción, asistencia, constancias, notificaciones, membresías y resolución de solicitudes **solo por RPC** `SECURITY DEFINER`, nunca `INSERT` directo del cliente.
3. El aforo se valida en BD con bloqueo transaccional (RN-35).
4. RLS activa en todas las tablas, denegar por defecto, probada por rol.
5. El QR contiene únicamente `credenciales.codigo` (aleatorio, revocable).
6. Offline: idempotencia con `id_cliente`; el servidor decide (`docs/06-offline.md`).
7. No usar `service_role` en el cliente. No comitear `.env.local`.
8. Fuera de alcance v1: pagos, app nativa, registro de salidas, lista de espera, transmisión en línea, jerarquías de más de un nivel, correo/push (salvo los correos de Supabase Auth para recuperar contraseña y verificar cambio de correo).
9. UI en español. BD en snake_case español sin acentos. Fechas en UTC, mostrar `America/Merida`.

## Forma de trabajar (reglas W-1…W-7 de `docs/10-guia-desarrollo.md`)
- **Corroborar antes de modificar:** leer los documentos del tema, el código afectado y `docs/12-bitacora.md` antes de cualquier cambio.
- **Documentar siempre:** cada cambio actualiza los documentos afectados y agrega una entrada en `docs/12-bitacora.md`. Sin eso, la tarea no está terminada.
- **Decisiones pendientes:** una decisión abierta en `docs/07` (o en una hoja de `docs/revisiones/`) bloquea lo que dependa de ella. No programar sobre ella hasta que esté tomada.
- **Plan de construcción:** cada tarea corresponde a un paso de `docs/13-plan-construccion.md`; actualizar su estado y escribir en sus notas de avance los problemas y el flujo construido.
- Una funcionalidad por vez, citando RF/RN/secuencia. Escribir primero la prueba de `docs/08-plan-pruebas.md`.
- Cambios de esquema solo como migración en `backend/supabase/migrations/`.
- Si algo no está definido en los documentos, no lo inventes en silencio: añádelo como **[PROPUESTA]** en `docs/01` o pregunta.
