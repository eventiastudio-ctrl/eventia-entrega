# Product


## Platform

web

## Users
- **Participantes (público general):** buscan eventos, se inscriben y, en la puerta, muestran su gafete QR desde el celular.
- **Organizadores:** solicitan un evento, lo configuran (actividades, portada, estado) y siguen inscripciones, asistencia, constancias y reportes.
- **Personal de apoyo y responsables:** escanean la asistencia en la entrada, con buena o mala señal (modo sin conexión).
- **Administradores de la plataforma:** aprueban solicitudes, suspenden y revisan la bitácora.

## Product Purpose
Gestionar eventos de punta a punta: catálogo, inscripción, credencial QR, control de asistencia (también sin conexión), constancias y reportes. Éxito: la persona encuentra el evento, se inscribe en segundos y entra sin filas; el organizador sabe en todo momento quién está inscrito y quién llegó.

## Positioning
Distingue tres cosas que otras herramientas mezclan: inscripción (reserva), credencial (un QR personal, revocable) y asistencia (el acceso real), y sigue registrando asistencia sin conexión, con el servidor como árbitro al sincronizar.

## Operating Context
Uso mayoritario en celular: en la fila de entrada, en pasillos, con sol directo o poca luz, con una mano. Los organizadores también usan escritorio (≥ 1024 px, menú lateral). Eventos de todo tipo: semanas culturales, ferias, congresos, talleres, concursos, bailes.

## Capabilities and Constraints
- PWA en React + TypeScript + Vite; Supabase (PostgreSQL, Auth, Storage). Interfaz en español; fechas mostradas en hora de Mérida.
- Requisitos y reglas en `docs/` (RF, RNF, RN); pantallas P1–P34 en `docs/fuentes/`.
- Fuera de alcance v1: pagos, app nativa, registro de salidas, lista de espera, transmisión en línea, correo/push.
- **Uso público:** no debe presentarse como actividad, servicio ni marca de la UADY (aunque nazca como proyecto académico).

## Brand Commitments
- Nombre: **Eventia**. Logo «Visor» (marco de visor con una «e»), en `frontend/src/components/LogoVisor.tsx`.
- Estilo actual «Clásico» (Cristal y aurora, `docs/14-identidad-visual.md`). Hay libertad total para estilos alternativos intercambiables por el usuario.

## Evidence on Hand
Sin testimonios, clientes ni cifras reales. Los datos del seed (`backend/supabase/seed.sql`) son de prueba.

## Product Principles
1. La puerta manda: lo que se usa en la entrada (gafete, escáner) se lee de un vistazo y funciona sin señal.
2. Nunca confundir inscripción, credencial y asistencia.
3. El servidor decide; la interfaz no promete lo que la base de datos rechazaría.
4. Sirve igual a quien organiza su primer evento que a quien opera un congreso.

## Accessibility & Inclusion
Español; contraste mínimo AA; objetivos táctiles de 44 px; resultados del escáner con ícono + texto + color (RNF10); hora de Mérida.
