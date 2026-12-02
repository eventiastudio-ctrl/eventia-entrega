# 24 · Diagrama de clases (modelo de dominio y capas)

Complementa el diagrama entidad-relación de `16` (cómo se guardan los datos) con la vista orientada a objetos: **qué es cada cosa del dominio, qué sabe y qué operaciones tiene**. Las operaciones son las funciones RPC reales (`05`); los atributos, las columnas más importantes (`16` lista todas). Los nombres de clase son los términos del negocio (`01` §Glosario); entre paréntesis, la tabla.

## 1. Modelo de dominio

```mermaid
classDiagram
    direction LR
    class Perfil {
        +uuid id
        +string nombre_completo
        +string correo
        +string telefono
        +rol_plataforma usuario|administrador
        +suspendido_en
        +editarDatos()
        +regenerarCredencial()
    }
    class Credencial {
        +string codigo
        +estado activa|revocada
        +regenerar()
        +revocar(motivo)
    }
    class Organizacion {
        +string nombre
        +tipo universidad|institucion|empresa|independiente
        +suspendido_en
    }
    class SolicitudEvento {
        +estado pendiente|aprobada|rechazada
        +string justificacion
        +date fecha_inicio_estimada
        +crear()
        +reenviar()
        +resolver(decision, observaciones)
    }
    class RevisionSolicitud {
        +int numero
        +json datos
        +string observaciones
    }
    class Evento {
        +string nombre
        +tipo
        +estado borrador|publicado|cerrado|cancelado
        +bool es_agrupador
        +int aforo_maximo
        +bool requiere_inscripcion
        +bool permite_entrada_excepcional
        +int porcentaje_minimo_constancia
        +suspendido_en
        +cambiarEstado()
        +configurar()
        +editarDescripcion()
    }
    class Sesion {
        +timestamp inicia_en
        +timestamp termina_en
        +guardarSesiones()
    }
    class MembresiaEvento {
        +rol organizador_principal|responsable_actividad|personal_apoyo
        +asignarResponsable()
        +retirar()
    }
    class Invitacion {
        +string codigo
        +rol_otorgado
        +int usos_maximos
        +timestamp expira_en
        +estado
        +crear()
        +revocar()
        +canjear()
    }
    class Inscripcion {
        +estado confirmada|cancelada
        +inscribirse()
        +cancelar()
    }
    class Asistencia {
        +tipo_registro inscrito|excepcional
        +metodo_registro qr|manual
        +uuid id_cliente
        +timestamp escaneado_en
        +registrar()
        +sincronizar()
    }
    class ConflictoAsistencia {
        +estado pendiente|aceptado|rechazado
        +string motivo
        +resolver(decision, nota)
    }
    class Plantilla {
        +tipo gafete|constancia
        +bool activa
        +json configuracion
        +activar()
    }
    class Constancia {
        +string folio
        +concepto participante|responsable
        +emitir()
        +verificar()
    }
    class Notificacion {
        +tipo
        +bool leida
        +marcarLeida()
    }
    class Auditoria {
        +accion
        +entidad
        +json detalle
    }

    Perfil "1" --> "1" Credencial : tiene
    Perfil "1" --> "*" Organizacion : crea
    Organizacion "1" --> "*" SolicitudEvento : recibe
    Organizacion "1" --> "*" Evento : organiza
    Perfil "1" --> "*" SolicitudEvento : solicita
    SolicitudEvento "1" --> "*" RevisionSolicitud : historial
    SolicitudEvento "1" --> "0..1" Evento : al aprobar crea
    Evento "1" --> "*" Evento : actividades (1 nivel)
    Evento "1" --> "*" Sesion : días
    Evento "1" --> "*" MembresiaEvento : equipo
    Perfil "1" --> "*" MembresiaEvento : participa
    Evento "1" --> "*" Invitacion : códigos
    Invitacion "0..1" --> "*" MembresiaEvento : origina
    Perfil "1" --> "*" Inscripcion : reserva
    Evento "1" --> "*" Inscripcion : cupos
    Inscripcion "0..1" --> "*" Asistencia : respalda
    Credencial "1" --> "*" Asistencia : identifica
    Evento "1" --> "*" Asistencia : accesos
    Sesion "0..1" --> "*" Asistencia : por día
    Evento "1" --> "*" ConflictoAsistencia : en revisión
    Evento "1" --> "*" Plantilla : diseños
    Plantilla "0..1" --> "*" Constancia : usada en
    Perfil "1" --> "*" Constancia : recibe
    Evento "1" --> "*" Constancia : emite
    Perfil "1" --> "*" Notificacion : recibe
    Evento "0..1" --> "*" Auditoria : registra
```

**Cómo leerlo.** El centro del dominio es `Evento`: un evento raíz es autónomo o agrupador, y un agrupador tiene actividades (la misma clase, un solo nivel, RN-01). `Perfil` participa de tres maneras que no se mezclan (regla 1 de `CONTRIBUTING.md`): `Inscripcion` (reserva), `Credencial` (el QR) y `Asistencia` (el acceso). `Constancia` depende de `Asistencia`, no de `Inscripcion`.

## 2. Reglas de integridad que el diagrama no dibuja
| Regla | Dónde se impone |
|---|---|
| Una actividad no puede ser agrupador ni tener hijas (RN-01, RN-02) | trigger `validar_jerarquia_evento`, CHECK `eventos_actividad_no_agrupador_ck` |
| Aforo de la actividad ≤ aforo del evento general (RN-17, RN-33) | trigger + `inscribirse` con bloqueo `FOR UPDATE` (RN-35) |
| Una asistencia por (evento, persona, sesión) (D77) | índice único `asistencias_sesion_uk` |
| Una constancia por (evento, persona, concepto) (RN-61) | `UNIQUE` |
| Una plantilla activa por (evento, tipo) (RN-60) | `activar_plantilla` |
| La bitácora no se edita ni se borra | trigger `proteger_auditoria` |
| Suspensión no borra datos; el evento hereda la de su organización (RN-93, RN-94) | columnas `suspendido_*` + `esta_suspendido_evento()` |

## 3. Capas del cliente (clases y módulos de la PWA)
La PWA no usa clases de objetos sino módulos; este diagrama muestra quién depende de quién. **Las flechas solo bajan**: una pantalla nunca llama al cliente de Supabase directamente (lo impide ESLint).

```mermaid
classDiagram
    direction TB
    class Pantallas {
        <<src/routes>>
        cuenta · eventos · inscripciones
        credencial · organizar · acceso
        constancias · admin
    }
    class ReglasPuras {
        <<src/lib>>
        inscripcion · acceso · offline · evento
        sesiones · equipo · solicitud · catalogo
        reportes · plantillas · fechas · errores
    }
    class CapaDeDatos {
        <<src/lib/api>>
        rpc · eventos · solicitudes · personal
        perfiles · plantillas · administracion
        almacenamiento · cuenta · consulta
    }
    class Almacen {
        <<IndexedDB>>
        credencial · snapshot_actividad
        cola_asistencias · estado_sync · errores
    }
    class Sincronizacion {
        <<src/lib>>
        sincronizacion · registroErrores
    }
    class ClienteSupabase {
        <<supabase.ts>>
        llave publicable + JWT
    }
    class Supabase {
        <<servidor>>
        PostgREST/RPC · Auth · Storage · Edge Function
    }
    Pantallas --> ReglasPuras : decide qué ofrecer
    Pantallas --> CapaDeDatos : pide «qué», no «cómo»
    Pantallas --> Almacen : gafete, cola, precarga
    ReglasPuras --> Almacen : offline.ts usa almacen.ts
    Sincronizacion --> Almacen : lee la cola
    Sincronizacion --> CapaDeDatos : sincronizar_asistencias
    CapaDeDatos --> ClienteSupabase
    ClienteSupabase --> Supabase
```
