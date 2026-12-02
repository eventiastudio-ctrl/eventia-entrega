# 12 · 20261121000012_eventos_select_actividades

Copia **todo** el bloque de abajo y pégalo en el SQL Editor de Supabase. Luego pulsa **Run**.

```sql
-- Paso 5 · Corrección de la política SELECT de eventos (encontrada en la prueba E2E de P16).
-- Un INSERT con RETURNING (lo que hace `.insert(...).select()` del cliente) exige que la fila
-- nueva pase la política SELECT. Las funciones de la política (es_miembro_en_arbol,
-- esta_en_catalogo) buscan el evento por id con la foto tomada al empezar la instrucción,
-- donde la fila nueva aún no existe: el ORG no podía crear actividades desde la app.
-- Se agrega una condición que usa la columna de la propia fila: un miembro del evento padre
-- ve sus actividades (misma herencia que RN-24).

alter policy eventos_select on public.eventos
  using (
    public.esta_en_catalogo(id)
    or (select public.es_admin())
    or public.es_miembro_en_arbol(id)
    or (evento_padre_id is not null and public.es_miembro(evento_padre_id))
    or public.tiene_inscripcion(id)
  );

-- Reversa: volver a la política de 011 (sin la línea de evento_padre_id).
```
