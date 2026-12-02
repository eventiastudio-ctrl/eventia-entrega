#!/usr/bin/env bash
# K3 (08): varias emisiones simultáneas de constancias del mismo evento, para las mismas
# personas → una constancia por persona, folios únicos y sin errores (RN-61, RN-63:
# emitir_constancias bloquea el evento y reintenta el folio si choca).
# Cada emisión usa su propia conexión. Requiere Supabase local (npm run db:start). Limpia lo que crea.
set -euo pipefail
CONTENEDOR="${CONTENEDOR:-supabase_db_eventia}"
N="${N:-8}"        # emisiones simultáneas
P="${P:-30}"       # participantes que asistieron
EV='96000000-0000-4000-c000-000000000001'
ORG='96000000-0000-4000-a000-000000000000'
psql_() { docker exec -i "$CONTENEDOR" psql -U postgres -d postgres -v ON_ERROR_STOP=1 -qtA "$@"; }

limpiar() {
  psql_ <<SQL >/dev/null
delete from public.notificaciones where evento_id = '$EV';
delete from public.constancias where evento_id = '$EV';
delete from public.asistencias where evento_id = '$EV';
delete from public.inscripciones where evento_id = '$EV';
delete from public.membresias_evento where evento_id = '$EV';
delete from public.eventos where id = '$EV';
delete from public.organizaciones where id = '96000000-0000-4000-b000-000000000001';
delete from auth.users where email like '%@k3.test';
SQL
}
trap limpiar EXIT
limpiar

psql_ <<SQL >/dev/null
insert into auth.users (id, email)
select ('96000000-0000-4000-a000-' || lpad(g::text, 12, '0'))::uuid, 'u' || g || '@k3.test' from generate_series(0, $P) g;
insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por)
values ('96000000-0000-4000-b000-000000000001', 'Org K3', 'universidad', 'o@k3.test', '$ORG');
insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en, estado)
values ('$EV', '96000000-0000-4000-b000-000000000001', '$ORG', 'taller', 'K3', 'Aula',
        now() - interval '2 days', now() - interval '1 day', 'publicado');
insert into public.membresias_evento (evento_id, usuario_id, rol) values ('$EV', '$ORG', 'organizador_principal');
insert into public.inscripciones (evento_id, perfil_id)
select '$EV', ('96000000-0000-4000-a000-' || lpad(g::text, 12, '0'))::uuid from generate_series(1, $P) g;
insert into public.asistencias (evento_id, perfil_id, credencial_id, inscripcion_id, registrado_por,
                                tipo_registro, escaneado_en, origen, id_cliente)
select i.evento_id, i.perfil_id, c.id, i.id, '$ORG', 'inscrito', now() - interval '1 day 1 hour', 'en_linea', gen_random_uuid()
from public.inscripciones i join public.credenciales c on c.perfil_id = i.perfil_id
where i.evento_id = '$EV';
SQL

salida=$(mktemp -d)
for g in $(seq 1 "$N"); do
  (
    psql_ 2>&1 <<SQL || true
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"$ORG","role":"authenticated"}', true);
select resultado from public.emitir_constancias('$EV', null,
  (select array_agg(('96000000-0000-4000-a000-' || lpad(g::text, 12, '0'))::uuid) from generate_series(1, $P) g),
  'participante');
select pg_sleep(0.2);
commit;
SQL
  ) > "$salida/$g" &
done
wait

errores=$( (grep -l "ERROR" "$salida"/* || true) | wc -l)
emitidas=$(cat "$salida"/* | grep -c "^EMITIDA$" || true)
filas=$(psql_ -c "select count(*) from public.constancias where evento_id = '$EV'")
folios=$(psql_ -c "select count(distinct folio) from public.constancias where evento_id = '$EV'")
rm -rf "$salida"
echo "K3: $N emisiones simultáneas para $P personas → EMITIDA=$emitidas, errores=$errores, constancias=$filas, folios distintos=$folios"
if [[ "$errores" == 0 && "$emitidas" == "$P" && "$filas" == "$P" && "$folios" == "$P" ]]; then echo "K3 ok"; else echo "K3 FALLÓ"; exit 1; fi
