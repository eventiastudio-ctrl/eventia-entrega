
export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]

export type Database = {
  
  "public": {
          Tables: {
            "asistencias": {
                  Row: {
                    "credencial_id": string,"escaneado_en": string,"evento_id": string,"id": string,"id_cliente": string,"inscripcion_id": string | null,"metodo_registro": string,"motivo_excepcion": string | null,"origen": string,"perfil_id": string,"registrado_por": string,"sesion_id": string | null,"sincronizado_en": string,"tipo_registro": string
                  }
                  ComputedFields: never
                  Insert: {
                    "credencial_id": string,"escaneado_en": string,"evento_id": string,"id"?: string,"id_cliente": string,"inscripcion_id"?: string | null,"metodo_registro"?: string,"motivo_excepcion"?: string | null,"origen": string,"perfil_id": string,"registrado_por": string,"sesion_id"?: string | null,"sincronizado_en"?: string,"tipo_registro": string
                  }
                  Update: {
                    "credencial_id"?: string,"escaneado_en"?: string,"evento_id"?: string,"id"?: string,"id_cliente"?: string,"inscripcion_id"?: string | null,"metodo_registro"?: string,"motivo_excepcion"?: string | null,"origen"?: string,"perfil_id"?: string,"registrado_por"?: string,"sesion_id"?: string | null,"sincronizado_en"?: string,"tipo_registro"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "asistencias_credencial_id_fkey"
      columns: ["credencial_id"]
isOneToOne: false
      referencedRelation: "credenciales"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "asistencias_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "asistencias_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "asistencias_inscripcion_id_fkey"
      columns: ["inscripcion_id"]
isOneToOne: true
      referencedRelation: "inscripciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "asistencias_inscripcion_id_fkey"
      columns: ["inscripcion_id"]
isOneToOne: true
      referencedRelation: "inscritos_evento"
      referencedColumns: ["inscripcion_id"]
    },{
      foreignKeyName: "asistencias_perfil_id_fkey"
      columns: ["perfil_id"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "asistencias_registrado_por_fkey"
      columns: ["registrado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"auditoria": {
                  Row: {
                    "accion": string,"actor_id": string | null,"creado_en": string,"detalle": NonNullable<Json>,"entidad": string,"entidad_id": string | null,"evento_id": string | null,"id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "accion": string,"actor_id"?: string | null,"creado_en"?: string,"detalle"?: NonNullable<Json>,"entidad": string,"entidad_id"?: string | null,"evento_id"?: string | null,"id"?: string
                  }
                  Update: {
                    "accion"?: string,"actor_id"?: string | null,"creado_en"?: string,"detalle"?: NonNullable<Json>,"entidad"?: string,"entidad_id"?: string | null,"evento_id"?: string | null,"id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "auditoria_actor_id_fkey"
      columns: ["actor_id"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "auditoria_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "auditoria_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    }
                  ]
                },"conflictos_asistencia": {
                  Row: {
                    "asistencia_id": string | null,"detalle": string | null,"escaneado_en": string,"estado": string,"evento_id": string,"id": string,"id_cliente": string,"metodo_registro": string,"motivo": string,"motivo_excepcion": string | null,"nota": string | null,"perfil_id": string,"recibido_en": string,"registrado_por": string | null,"resuelto_en": string | null,"resuelto_por": string | null,"tipo_registro": string
                  }
                  ComputedFields: never
                  Insert: {
                    "asistencia_id"?: string | null,"detalle"?: string | null,"escaneado_en": string,"estado"?: string,"evento_id": string,"id"?: string,"id_cliente": string,"metodo_registro"?: string,"motivo": string,"motivo_excepcion"?: string | null,"nota"?: string | null,"perfil_id": string,"recibido_en"?: string,"registrado_por"?: string | null,"resuelto_en"?: string | null,"resuelto_por"?: string | null,"tipo_registro": string
                  }
                  Update: {
                    "asistencia_id"?: string | null,"detalle"?: string | null,"escaneado_en"?: string,"estado"?: string,"evento_id"?: string,"id"?: string,"id_cliente"?: string,"metodo_registro"?: string,"motivo"?: string,"motivo_excepcion"?: string | null,"nota"?: string | null,"perfil_id"?: string,"recibido_en"?: string,"registrado_por"?: string | null,"resuelto_en"?: string | null,"resuelto_por"?: string | null,"tipo_registro"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "conflictos_asistencia_asistencia_id_fkey"
      columns: ["asistencia_id"]
isOneToOne: false
      referencedRelation: "asistencias"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conflictos_asistencia_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conflictos_asistencia_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conflictos_asistencia_perfil_id_fkey"
      columns: ["perfil_id"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conflictos_asistencia_registrado_por_fkey"
      columns: ["registrado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conflictos_asistencia_resuelto_por_fkey"
      columns: ["resuelto_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"constancias": {
                  Row: {
                    "archivo_url": string | null,"concepto": string,"emitida_en": string,"emitida_por": string,"evento_id": string,"folio": string,"id": string,"perfil_id": string,"plantilla_id": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "archivo_url"?: string | null,"concepto": string,"emitida_en"?: string,"emitida_por": string,"evento_id": string,"folio": string,"id"?: string,"perfil_id": string,"plantilla_id"?: string | null
                  }
                  Update: {
                    "archivo_url"?: string | null,"concepto"?: string,"emitida_en"?: string,"emitida_por"?: string,"evento_id"?: string,"folio"?: string,"id"?: string,"perfil_id"?: string,"plantilla_id"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "constancias_emitida_por_fkey"
      columns: ["emitida_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "constancias_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "constancias_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "constancias_perfil_id_fkey"
      columns: ["perfil_id"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "constancias_plantilla_id_fkey"
      columns: ["plantilla_id"]
isOneToOne: false
      referencedRelation: "plantillas"
      referencedColumns: ["id"]
    }
                  ]
                },"credenciales": {
                  Row: {
                    "codigo": string,"emitida_en": string,"estado": string,"id": string,"motivo_revocacion": string | null,"perfil_id": string,"revocada_en": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "codigo": string,"emitida_en"?: string,"estado"?: string,"id"?: string,"motivo_revocacion"?: string | null,"perfil_id": string,"revocada_en"?: string | null
                  }
                  Update: {
                    "codigo"?: string,"emitida_en"?: string,"estado"?: string,"id"?: string,"motivo_revocacion"?: string | null,"perfil_id"?: string,"revocada_en"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "credenciales_perfil_id_fkey"
      columns: ["perfil_id"]
isOneToOne: true
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"errores_cliente": {
                  Row: {
                    "creado_en": string,"id": string,"mensaje": string,"navegador": string,"origen": string,"ruta": string,"version_app": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"id"?: string,"mensaje": string,"navegador": string,"origen"?: string,"ruta": string,"version_app": string
                  }
                  Update: {
                    "creado_en"?: string,"id"?: string,"mensaje"?: string,"navegador"?: string,"origen"?: string,"ruta"?: string,"version_app"?: string
                  }
                  Relationships: [
                    
                  ]
                },"eventos": {
                  Row: {
                    "actualizado_en": string,"aforo_maximo": number | null,"creado_en": string,"creado_por": string,"descripcion": string,"es_agrupador": boolean,"estado": string,"evento_padre_id": string | null,"id": string,"inicia_en": string,"lugar": string | null,"motivo_suspension": string | null,"nombre": string,"organizacion_id": string,"permite_entrada_excepcional": boolean,"porcentaje_minimo_constancia": number,"portada_url": string | null,"requiere_inscripcion": boolean,"suspendido_en": string | null,"suspendido_por": string | null,"termina_en": string,"tipo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"aforo_maximo"?: number | null,"creado_en"?: string,"creado_por"?: string,"descripcion"?: string,"es_agrupador"?: boolean,"estado"?: string,"evento_padre_id"?: string | null,"id"?: string,"inicia_en": string,"lugar"?: string | null,"motivo_suspension"?: string | null,"nombre": string,"organizacion_id": string,"permite_entrada_excepcional"?: boolean,"porcentaje_minimo_constancia"?: number,"portada_url"?: string | null,"requiere_inscripcion"?: boolean,"suspendido_en"?: string | null,"suspendido_por"?: string | null,"termina_en": string,"tipo": string
                  }
                  Update: {
                    "actualizado_en"?: string,"aforo_maximo"?: number | null,"creado_en"?: string,"creado_por"?: string,"descripcion"?: string,"es_agrupador"?: boolean,"estado"?: string,"evento_padre_id"?: string | null,"id"?: string,"inicia_en"?: string,"lugar"?: string | null,"motivo_suspension"?: string | null,"nombre"?: string,"organizacion_id"?: string,"permite_entrada_excepcional"?: boolean,"porcentaje_minimo_constancia"?: number,"portada_url"?: string | null,"requiere_inscripcion"?: boolean,"suspendido_en"?: string | null,"suspendido_por"?: string | null,"termina_en"?: string,"tipo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "eventos_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "eventos_evento_padre_id_fkey"
      columns: ["evento_padre_id"]
isOneToOne: false
      referencedRelation: "eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "eventos_evento_padre_id_fkey"
      columns: ["evento_padre_id"]
isOneToOne: false
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "eventos_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "eventos_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones_disponibles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "eventos_suspendido_por_fkey"
      columns: ["suspendido_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"inscripciones": {
                  Row: {
                    "cancelada_en": string | null,"estado": string,"evento_id": string,"id": string,"inscrita_en": string,"perfil_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "cancelada_en"?: string | null,"estado"?: string,"evento_id": string,"id"?: string,"inscrita_en"?: string,"perfil_id": string
                  }
                  Update: {
                    "cancelada_en"?: string | null,"estado"?: string,"evento_id"?: string,"id"?: string,"inscrita_en"?: string,"perfil_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "inscripciones_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inscripciones_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inscripciones_perfil_id_fkey"
      columns: ["perfil_id"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"invitaciones": {
                  Row: {
                    "codigo": string,"creada_por": string,"creado_en": string,"estado": string,"evento_id": string,"expira_en": string | null,"id": string,"revocada_en": string | null,"rol_otorgado": string,"usos_maximos": number | null
                  }
                  ComputedFields: never
                  Insert: {
                    "codigo": string,"creada_por": string,"creado_en"?: string,"estado"?: string,"evento_id": string,"expira_en"?: string | null,"id"?: string,"revocada_en"?: string | null,"rol_otorgado": string,"usos_maximos"?: number | null
                  }
                  Update: {
                    "codigo"?: string,"creada_por"?: string,"creado_en"?: string,"estado"?: string,"evento_id"?: string,"expira_en"?: string | null,"id"?: string,"revocada_en"?: string | null,"rol_otorgado"?: string,"usos_maximos"?: number | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "invitaciones_creada_por_fkey"
      columns: ["creada_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitaciones_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "invitaciones_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    }
                  ]
                },"limites_intentos": {
                  Row: {
                    "clave": string,"conteo": number,"minuto": string
                  }
                  ComputedFields: never
                  Insert: {
                    "clave": string,"conteo"?: number,"minuto": string
                  }
                  Update: {
                    "clave"?: string,"conteo"?: number,"minuto"?: string
                  }
                  Relationships: [
                    
                  ]
                },"limites_validacion": {
                  Row: {
                    "conteo": number,"minuto": string,"perfil_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "conteo"?: number,"minuto": string,"perfil_id": string
                  }
                  Update: {
                    "conteo"?: number,"minuto"?: string,"perfil_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "limites_validacion_perfil_id_fkey"
      columns: ["perfil_id"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"membresias_evento": {
                  Row: {
                    "creado_en": string,"evento_id": string,"id": string,"invitacion_id": string | null,"rol": string,"usuario_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"evento_id": string,"id"?: string,"invitacion_id"?: string | null,"rol": string,"usuario_id": string
                  }
                  Update: {
                    "creado_en"?: string,"evento_id"?: string,"id"?: string,"invitacion_id"?: string | null,"rol"?: string,"usuario_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "membresias_evento_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "membresias_evento_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "membresias_evento_invitacion_id_fkey"
      columns: ["invitacion_id"]
isOneToOne: false
      referencedRelation: "invitaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "membresias_evento_usuario_id_fkey"
      columns: ["usuario_id"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"notificaciones": {
                  Row: {
                    "creado_en": string,"evento_id": string | null,"id": string,"leida": boolean,"mensaje": string,"perfil_id": string,"tipo": string,"titulo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"evento_id"?: string | null,"id"?: string,"leida"?: boolean,"mensaje": string,"perfil_id": string,"tipo": string,"titulo": string
                  }
                  Update: {
                    "creado_en"?: string,"evento_id"?: string | null,"id"?: string,"leida"?: boolean,"mensaje"?: string,"perfil_id"?: string,"tipo"?: string,"titulo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "notificaciones_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notificaciones_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "notificaciones_perfil_id_fkey"
      columns: ["perfil_id"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"organizaciones": {
                  Row: {
                    "correo_contacto": string,"creado_en": string,"creado_por": string,"id": string,"motivo_suspension": string | null,"nombre": string,"sitio_web": string | null,"suspendido_en": string | null,"suspendido_por": string | null,"tipo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "correo_contacto": string,"creado_en"?: string,"creado_por": string,"id"?: string,"motivo_suspension"?: string | null,"nombre": string,"sitio_web"?: string | null,"suspendido_en"?: string | null,"suspendido_por"?: string | null,"tipo": string
                  }
                  Update: {
                    "correo_contacto"?: string,"creado_en"?: string,"creado_por"?: string,"id"?: string,"motivo_suspension"?: string | null,"nombre"?: string,"sitio_web"?: string | null,"suspendido_en"?: string | null,"suspendido_por"?: string | null,"tipo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "organizaciones_creado_por_fkey"
      columns: ["creado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "organizaciones_suspendido_por_fkey"
      columns: ["suspendido_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"perfiles": {
                  Row: {
                    "actualizado_en": string,"avatar_url": string | null,"correo": string,"creado_en": string,"id": string,"motivo_suspension": string | null,"nombre_completo": string,"rol_plataforma": string,"suspendido_en": string | null,"suspendido_por": string | null,"telefono": string | null
                  }
                  ComputedFields: never
                  Insert: {
                    "actualizado_en"?: string,"avatar_url"?: string | null,"correo": string,"creado_en"?: string,"id": string,"motivo_suspension"?: string | null,"nombre_completo": string,"rol_plataforma"?: string,"suspendido_en"?: string | null,"suspendido_por"?: string | null,"telefono"?: string | null
                  }
                  Update: {
                    "actualizado_en"?: string,"avatar_url"?: string | null,"correo"?: string,"creado_en"?: string,"id"?: string,"motivo_suspension"?: string | null,"nombre_completo"?: string,"rol_plataforma"?: string,"suspendido_en"?: string | null,"suspendido_por"?: string | null,"telefono"?: string | null
                  }
                  Relationships: [
                    {
      foreignKeyName: "perfiles_suspendido_por_fkey"
      columns: ["suspendido_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"plantillas": {
                  Row: {
                    "activa": boolean,"archivo_url": string,"configuracion": NonNullable<Json>,"creado_en": string,"evento_id": string,"id": string,"nombre": string,"tipo": string
                  }
                  ComputedFields: never
                  Insert: {
                    "activa"?: boolean,"archivo_url": string,"configuracion"?: NonNullable<Json>,"creado_en"?: string,"evento_id": string,"id"?: string,"nombre": string,"tipo": string
                  }
                  Update: {
                    "activa"?: boolean,"archivo_url"?: string,"configuracion"?: NonNullable<Json>,"creado_en"?: string,"evento_id"?: string,"id"?: string,"nombre"?: string,"tipo"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "plantillas_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "plantillas_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    }
                  ]
                },"revisiones_solicitud": {
                  Row: {
                    "datos": NonNullable<Json>,"id": string,"numero": number,"observaciones": string,"revisado_en": string,"revisado_por": string | null,"solicitud_id": string
                  }
                  ComputedFields: never
                  Insert: {
                    "datos": NonNullable<Json>,"id"?: string,"numero": number,"observaciones": string,"revisado_en": string,"revisado_por"?: string | null,"solicitud_id": string
                  }
                  Update: {
                    "datos"?: NonNullable<Json>,"id"?: string,"numero"?: number,"observaciones"?: string,"revisado_en"?: string,"revisado_por"?: string | null,"solicitud_id"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "revisiones_solicitud_revisado_por_fkey"
      columns: ["revisado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "revisiones_solicitud_solicitud_id_fkey"
      columns: ["solicitud_id"]
isOneToOne: false
      referencedRelation: "solicitudes_evento"
      referencedColumns: ["id"]
    }
                  ]
                },"solicitudes_evento": {
                  Row: {
                    "creado_en": string,"descripcion": string,"estado": string,"evento_id": string | null,"fecha_fin_estimada": string,"fecha_inicio_estimada": string,"id": string,"justificacion": string,"nombre_evento": string,"observaciones": string | null,"organizacion_id": string,"revisado_en": string | null,"revisado_por": string | null,"solicitante_id": string,"tipo_evento": string
                  }
                  ComputedFields: never
                  Insert: {
                    "creado_en"?: string,"descripcion": string,"estado"?: string,"evento_id"?: string | null,"fecha_fin_estimada": string,"fecha_inicio_estimada": string,"id"?: string,"justificacion": string,"nombre_evento": string,"observaciones"?: string | null,"organizacion_id": string,"revisado_en"?: string | null,"revisado_por"?: string | null,"solicitante_id": string,"tipo_evento": string
                  }
                  Update: {
                    "creado_en"?: string,"descripcion"?: string,"estado"?: string,"evento_id"?: string | null,"fecha_fin_estimada"?: string,"fecha_inicio_estimada"?: string,"id"?: string,"justificacion"?: string,"nombre_evento"?: string,"observaciones"?: string | null,"organizacion_id"?: string,"revisado_en"?: string | null,"revisado_por"?: string | null,"solicitante_id"?: string,"tipo_evento"?: string
                  }
                  Relationships: [
                    {
      foreignKeyName: "solicitudes_evento_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: true
      referencedRelation: "eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "solicitudes_evento_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: true
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "solicitudes_evento_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "solicitudes_evento_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones_disponibles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "solicitudes_evento_revisado_por_fkey"
      columns: ["revisado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "solicitudes_evento_solicitante_id_fkey"
      columns: ["solicitante_id"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                }
          }
          Views: {
            "bitacora": {
                  Row: {
                    "accion": string,"actor_correo": string | null,"actor_id": string | null,"actor_nombre": string | null,"afectado_correo": string | null,"afectado_nombre": string | null,"creado_en": string,"detalle": NonNullable<Json>,"entidad": string,"entidad_id": string | null,"evento_id": string | null,"evento_nombre": string | null,"id": string,"raiz_id": string | null,"raiz_nombre": string | null
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "auditoria_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "auditoria_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    }
                  ]
                },"sesiones_evento": {
                  Row: {
                    "evento_id": string | null,"id": string | null,"inicia_en": string | null,"termina_en": string | null
                  }
                  ComputedFields: never
                  Relationships: []
                },"sesiones_publicas": {
                  Row: {
                    "evento_id": string | null,"id": string | null,"inicia_en": string | null,"termina_en": string | null
                  }
                  ComputedFields: never
                  Relationships: []
                },"conflictos_evento": {
                  Row: {
                    "correo": string,"detalle": string | null,"escaneado_en": string,"estado": string,"evento_id": string,"evento_nombre": string,"evento_padre_id": string | null,"id": string,"id_cliente": string,"metodo_registro": string,"motivo": string,"motivo_excepcion": string | null,"nombre": string,"nota": string | null,"perfil_id": string,"recibido_en": string,"registrado_por": string | null,"registrado_por_nombre": string | null,"resuelto_en": string | null,"tipo_registro": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "conflictos_asistencia_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conflictos_asistencia_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conflictos_asistencia_perfil_id_fkey"
      columns: ["perfil_id"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "conflictos_asistencia_registrado_por_fkey"
      columns: ["registrado_por"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "eventos_evento_padre_id_fkey"
      columns: ["evento_padre_id"]
isOneToOne: false
      referencedRelation: "eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "eventos_evento_padre_id_fkey"
      columns: ["evento_padre_id"]
isOneToOne: false
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    }
                  ]
                },"eventos_publicos": {
                  Row: {
                    "aforo_maximo": number | null,"descripcion": string,"es_agrupador": boolean,"estado": string,"evento_padre_id": string | null,"id": string,"inicia_en": string,"inscritos": number | null,"lugar": string | null,"nombre": string,"organizacion_id": string,"organizacion_nombre": string,"portada_url": string | null,"requiere_inscripcion": boolean,"termina_en": string,"tipo": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "eventos_evento_padre_id_fkey"
      columns: ["evento_padre_id"]
isOneToOne: false
      referencedRelation: "eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "eventos_evento_padre_id_fkey"
      columns: ["evento_padre_id"]
isOneToOne: false
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "eventos_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "eventos_organizacion_id_fkey"
      columns: ["organizacion_id"]
isOneToOne: false
      referencedRelation: "organizaciones_disponibles"
      referencedColumns: ["id"]
    }
                  ]
                },"inscritos_evento": {
                  Row: {
                    "cancelada_en": string | null,"correo": string,"estado": string,"evento_id": string,"evento_nombre": string,"evento_padre_id": string | null,"inscripcion_id": string,"inscrita_en": string,"nombre": string,"perfil_id": string
                  }
                  ComputedFields: never
                  Relationships: [
                    {
      foreignKeyName: "eventos_evento_padre_id_fkey"
      columns: ["evento_padre_id"]
isOneToOne: false
      referencedRelation: "eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "eventos_evento_padre_id_fkey"
      columns: ["evento_padre_id"]
isOneToOne: false
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inscripciones_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inscripciones_evento_id_fkey"
      columns: ["evento_id"]
isOneToOne: false
      referencedRelation: "eventos_publicos"
      referencedColumns: ["id"]
    },{
      foreignKeyName: "inscripciones_perfil_id_fkey"
      columns: ["perfil_id"]
isOneToOne: false
      referencedRelation: "perfiles"
      referencedColumns: ["id"]
    }
                  ]
                },"organizaciones_disponibles": {
                  Row: {
                    "id": string,"nombre": string,"tipo": string
                  }
                  ComputedFields: never
                  Insert: {
                           "id"?: string | null,"nombre"?: string | null,"tipo"?: string | null
                         }
                        Update: {
                           "id"?: string | null,"nombre"?: string | null,"tipo"?: string | null
                         }
                        Relationships: [
                    
                  ]
                }
          }
          Functions: {
            "activar_plantilla":
{ Args: { "p_activa"?: boolean,"p_plantilla_id": string }; Returns: undefined
                           },
"asignar_responsable":
{ Args: { "p_actividad_id": string,"p_correo": string }; Returns: string
                           },
"buscar_inscritos":
{ Args: { "p_evento_id": string,"p_texto": string }; Returns: {
              "correo": string,"estado": string,"nombre": string,"perfil_id": string,"registrado_en": string
            }[]
                           },
"buscar_perfil_por_correo":
{ Args: { "p_correo": string,"p_evento_id": string }; Returns: {
              "correo": string,"nombre": string,"perfil_id": string
            }[]
                           },
"buscar_perfil_por_nombre":
{ Args: { "p_evento_id": string,"p_texto": string }; Returns: {
              "correo": string,"nombre": string,"perfil_id": string
            }[]
                           },
"cambiar_estado_evento":
{ Args: { "p_evento_id": string,"p_nuevo_estado": string }; Returns: {
              "actualizado_en": string,
"aforo_maximo": number | null,
"creado_en": string,
"creado_por": string,
"descripcion": string,
"es_agrupador": boolean,
"estado": string,
"evento_padre_id": string | null,
"id": string,
"inicia_en": string,
"lugar": string | null,
"motivo_suspension": string | null,
"nombre": string,
"organizacion_id": string,
"permite_entrada_excepcional": boolean,
"porcentaje_minimo_constancia": number,
"portada_url": string | null,
"requiere_inscripcion": boolean,
"suspendido_en": string | null,
"suspendido_por": string | null,
"termina_en": string,
"tipo": string
            }
                          SetofOptions: {
        from: "*"
        to: "eventos"
        isOneToOne: true
        isSetofReturn: false
      } },
"cancelar_inscripcion":
{ Args: { "p_evento_id": string }; Returns: undefined
                           },
"canjear_invitacion":
{ Args: { "p_codigo": string }; Returns: Json
                           },
"capacidad_actividad":
{ Args: { "p_evento_id": string }; Returns: Json
                           },
"capacidad_excepcional":
{ Args: { "p_evento_id": string,"p_perfil_id"?: string }; Returns: number
                           },
"configurar_evento":
{ Args: { "p_evento_id": string,"p_permite_entrada_excepcional": boolean,"p_porcentaje_minimo_constancia": number }; Returns: undefined
                           },
"contar_inscritos":
{ Args: { "p_es_agrupador": boolean,"p_evento_id": string }; Returns: number
                           },
"crear_invitacion":
{ Args: { "p_evento_id": string,"p_expira_en"?: string,"p_rol": string,"p_usos_maximos"?: number }; Returns: string
                           },
"crear_solicitud":
{ Args: { "p_descripcion": string,"p_fecha_fin_estimada": string,"p_fecha_inicio_estimada": string,"p_justificacion": string,"p_nombre_evento": string,"p_org_correo"?: string,"p_org_nombre"?: string,"p_org_sitio_web"?: string,"p_org_tipo"?: string,"p_organizacion_id"?: string,"p_tipo_evento": string }; Returns: string
                           },
"datos_constancias":
{ Args: { "p_evento_id": string,"p_folios": (string)[] }; Returns: {
              "concepto": string,"constancia_id": string,"emitida_en": string,"evento": string,"evento_principal": string,"folio": string,"nombre": string,"plantilla_archivo": string,"plantilla_configuracion": Json,"termina_en": string
            }[]
                           },
"destinatarios_constancia":
{ Args: { "p_concepto": string,"p_evento_id": string,"p_filtro": string }; Returns: {
              "archivo_listo": boolean,"asistidas": number,"base": number,"constancia_id": string,"correo": string,"elegible": boolean,"folio": string,"nombre": string,"perfil_id": string
            }[]
                           },
"editar_descripcion_actividad":
{ Args: { "p_descripcion": string,"p_evento_id": string }; Returns: string
                           },
"elegibilidad_constancia":
{ Args: { "p_concepto": string,"p_evento_id": string }; Returns: {
              "asistidas": number,"base": number,"elegible": boolean,"perfil_id": string
            }[]
                           },
"emitir_constancias":
{ Args: { "p_concepto": string,"p_evento_id": string,"p_perfil_ids": (string)[],"p_plantilla_id": string }; Returns: {
              "constancia_id": string,"folio": string,"perfil_id": string,"resultado": string
            }[]
                           },
"en_ventana_acceso":
{ Args: { "p_en": string,"p_evento_id": string }; Returns: boolean
                           },
"en_ventana_catalogo":
{ Args: { "p_padre_termina_en": string,"p_termina_en": string }; Returns: boolean
                           },
"equipo_evento":
{ Args: { "p_evento_id": string }; Returns: {
              "codigo_invitacion": string,"correo": string,"creado_en": string,"evento_id": string,"evento_nombre": string,"membresia_id": string,"nombre": string,"rol": string,"usuario_id": string
            }[]
                           },
"es_admin":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"es_constancia_legible":
{ Args: { "p_name": string }; Returns: boolean
                           },
"es_evento_raiz":
{ Args: { "p_evento_id": string }; Returns: boolean
                           },
"es_miembro":
{ Args: { "p_evento_id": string,"p_roles"?: (string)[] }; Returns: boolean
                           },
"es_miembro_en_arbol":
{ Args: { "p_evento_id": string }; Returns: boolean
                           },
"es_plantilla_gestionable":
{ Args: { "p_name": string }; Returns: boolean
                           },
"es_plantilla_legible":
{ Args: { "p_name": string }; Returns: boolean
                           },
"es_portada_gestionable":
{ Args: { "p_name": string }; Returns: boolean
                           },
"es_relacionado_organizacion":
{ Args: { "p_organizacion_id": string }; Returns: boolean
                           },
"es_ruta_avatar_propia":
{ Args: { "p_name": string }; Returns: boolean
                           },
"esta_en_catalogo":
{ Args: { "p_evento_id": string }; Returns: boolean
                           },
"esta_suspendido_evento":
{ Args: { "p_evento_id": string }; Returns: boolean
                           },
"esta_suspendido_usuario":
{ Args: Record<PropertyKey, never>; Returns: boolean
                           },
"evento_admite_acceso":
{ Args: { "p_evento_id": string }; Returns: boolean
                           },
"evento_tiene_inscripciones":
{ Args: { "p_evento_id": string }; Returns: boolean
                           },
"exigir_admin_suspension":
{ Args: { "p_entidad": string,"p_id": string }; Returns: string
                           },
"exigir_organizador":
{ Args: { "p_admite_cancelado"?: boolean,"p_evento_id": string }; Returns: {
              "actualizado_en": string,
"aforo_maximo": number | null,
"creado_en": string,
"creado_por": string,
"descripcion": string,
"es_agrupador": boolean,
"estado": string,
"evento_padre_id": string | null,
"id": string,
"inicia_en": string,
"lugar": string | null,
"motivo_suspension": string | null,
"nombre": string,
"organizacion_id": string,
"permite_entrada_excepcional": boolean,
"porcentaje_minimo_constancia": number,
"portada_url": string | null,
"requiere_inscripcion": boolean,
"suspendido_en": string | null,
"suspendido_por": string | null,
"termina_en": string,
"tipo": string
            }
                          SetofOptions: {
        from: "*"
        to: "eventos"
        isOneToOne: true
        isSetofReturn: false
      } },
"exigir_organizador_lectura":
{ Args: { "p_evento_id": string }; Returns: {
              "actualizado_en": string,
"aforo_maximo": number | null,
"creado_en": string,
"creado_por": string,
"descripcion": string,
"es_agrupador": boolean,
"estado": string,
"evento_padre_id": string | null,
"id": string,
"inicia_en": string,
"lugar": string | null,
"motivo_suspension": string | null,
"nombre": string,
"organizacion_id": string,
"permite_entrada_excepcional": boolean,
"porcentaje_minimo_constancia": number,
"portada_url": string | null,
"requiere_inscripcion": boolean,
"suspendido_en": string | null,
"suspendido_por": string | null,
"termina_en": string,
"tipo": string
            }
                          SetofOptions: {
        from: "*"
        to: "eventos"
        isOneToOne: true
        isSetofReturn: false
      } },
"exigir_usuario_activo":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"gafetes_disponibles":
{ Args: Record<PropertyKey, never>; Returns: {
              "evento_id": string,"inicia_en": string,"lugar": string,"nombre": string,"plantilla_archivo": string,"plantilla_configuracion": Json,"plantilla_id": string,"termina_en": string
            }[]
                           },
"generar_codigo_credencial":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"generar_codigo_legible":
{ Args: { "p_longitud": number }; Returns: string
                           },
"huella_cliente":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"inscribirse":
{ Args: { "p_evento_id": string }; Returns: Json
                           },
"invitaciones_evento":
{ Args: { "p_evento_id": string }; Returns: {
              "codigo": string,"creado_en": string,"estado": string,"evento_id": string,"evento_nombre": string,"expira_en": string,"id": string,"rol_otorgado": string,"usos": number,"usos_maximos": number
            }[]
                           },
"marcar_notificacion_leida":
{ Args: { "p_id"?: string }; Returns: number
                           },
"mis_constancias":
{ Args: Record<PropertyKey, never>; Returns: {
              "archivo_url": string,"concepto": string,"constancia_id": string,"emitida_en": string,"evento": string,"evento_id": string,"evento_principal": string,"folio": string,"termina_en": string
            }[]
                           },
"notificar_solicitud_nueva":
{ Args: { "p_nombre_evento": string,"p_reenvio": boolean,"p_solicitante_id": string }; Returns: undefined
                           },
"organizacion_para_solicitud":
{ Args: { "p_org_correo": string,"p_org_nombre": string,"p_org_sitio_web": string,"p_org_tipo": string,"p_organizacion_id": string,"p_solicitante_id": string }; Returns: string
                           },
"permite_excepcional":
{ Args: { "p_evento_id": string }; Returns: boolean
                           },
"puede_gestionar_evento":
{ Args: { "p_evento_id": string }; Returns: boolean
                           },
"reactivar":
{ Args: { "p_entidad": string,"p_id": string }; Returns: boolean
                           },
"reenviar_solicitud":
{ Args: { "p_descripcion": string,"p_fecha_fin_estimada": string,"p_fecha_inicio_estimada": string,"p_justificacion": string,"p_nombre_evento": string,"p_org_correo"?: string,"p_org_nombre"?: string,"p_org_sitio_web"?: string,"p_org_tipo"?: string,"p_organizacion_id"?: string,"p_solicitud_id": string,"p_tipo_evento": string }; Returns: undefined
                           },
"regenerar_credencial":
{ Args: Record<PropertyKey, never>; Returns: string
                           },
"registrar_asistencia":
{ Args: { "p_codigo"?: string,"p_escaneado_en": string,"p_evento_id": string,"p_id_cliente": string,"p_metodo"?: string,"p_motivo"?: string,"p_perfil_id"?: string,"p_tipo"?: string }; Returns: Json
                           },
"registrar_auditoria":
{ Args: { "p_accion": string,"p_detalle"?: Json,"p_entidad": string,"p_entidad_id": string,"p_evento_id": string }; Returns: string
                           },
"reporte_asistencia_detalle":
{ Args: { "p_actividad_id"?: string,"p_evento_id": string }; Returns: {
              "actividad": string,"actividad_id": string,"asistio": boolean,"correo": string,"escaneado_en": string | null,"inicia_en": string,"inscrito": boolean,"metodo_registro": string | null,"nombre": string,"registrado_por": string | null,"sesion_id": string | null,"sesion_inicia_en": string | null,"tipo_registro": string | null
            }[]
                           },
"guardar_sesiones":
{ Args: { "p_evento_id": string,"p_sesiones": Json }; Returns: number
                           },
"reporte_evento":
{ Args: { "p_actividad_id"?: string,"p_evento_id": string }; Returns: {
              "asistentes": number,"asistentes_inscritos": number,"estado": string,"evento_id": string,"excepcionales": number,"inicia_en": string,"inscritos": number,"manuales": number,"nombre": string,"normales": number,"porcentaje": number,"requiere_inscripcion": boolean,"sesiones": number,"termina_en": string
            }[]
                           },
"resolver_conflicto_asistencia":
{ Args: { "p_conflicto_id": string,"p_decision": string,"p_nota"?: string }; Returns: undefined
                           },
"resolver_solicitud":
{ Args: { "p_decision": string,"p_observaciones"?: string,"p_solicitud_id": string }; Returns: string
                           },
"retirar_miembro":
{ Args: { "p_membresia_id": string }; Returns: undefined
                           },
"revocar_credencial":
{ Args: { "p_motivo": string,"p_perfil_id": string }; Returns: undefined
                           },
"revocar_invitacion":
{ Args: { "p_invitacion_id": string }; Returns: undefined
                           },
"sincronizar_asistencias":
{ Args: { "p_lote": Json }; Returns: Json
                           },
"snapshot_actividad":
{ Args: { "p_evento_id": string }; Returns: Json
                           },
"suspender":
{ Args: { "p_entidad": string,"p_id": string,"p_motivo": string }; Returns: boolean
                           },
"tiene_inscripcion":
{ Args: { "p_evento_id": string }; Returns: boolean
                           },
"verificar_folio":
{ Args: { "p_folio": string }; Returns: {
              "concepto": string,"evento": string,"evento_principal": string,"fecha": string,"nombre": string,"valido": boolean
            }[]
                           }
          }
          Enums: {
            [_ in never]: never
          }
          CompositeTypes: {
            [_ in never]: never
          }
        }
}

type DatabaseWithoutInternals = Omit<Database, '__InternalSupabase'>

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
  ? (DefaultSchema["Tables"] & DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
      Row: infer R
    }
    ? R
    : never
  : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Insert: infer I
    }
    ? I
    : never
  : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never = never
> = DefaultSchemaTableNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
  ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
      Update: infer U
    }
    ? U
    : never
  : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never = never
> = DefaultSchemaEnumNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
  ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
  : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never = never
> = PublicCompositeTypeNameOrOptions extends { schema: keyof DatabaseWithoutInternals }
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
  ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
  : never

export const Constants = {
  "public": {
          Enums: {
            
          }
        }
} as const
