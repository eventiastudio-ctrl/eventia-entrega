#!/usr/bin/env bash
# N1 (08): actividad con aforo 1 y varias personas inscribiéndose a la vez → exactamente una
# gana el cupo y las demás reciben ACTIVIDAD_LLENA (RN-35: bloqueo FOR UPDATE en inscribirse).
# pgTAP corre en una sola transacción y no puede probar concurrencia: aquí cada persona usa
# su propia conexión. Requiere Supabase local (npm run db:start). Limpia lo que crea.
set -euo pipefail
CONTENEDOR="${CONTENEDOR:-supabase_db_eventia}"
N="${N:-10}"
psql_() { docker exec -i "$CONTENEDOR" psql -U postgres -d postgres -v ON_ERROR_STOP=1 -qtA "$@"; }

limpiar() {
  psql_ <<'SQL' >/dev/null
delete from public.notificaciones where evento_id = '93000000-0000-4000-c000-000000000001';
delete from public.inscripciones where evento_id = '93000000-0000-4000-c000-000000000001';
delete from public.eventos where id = '93000000-0000-4000-c000-000000000001';
delete from public.organizaciones where id = '93000000-0000-4000-b000-000000000001';
delete from auth.users where email like '%@n1.test';
SQL
}
trap limpiar EXIT
limpiar

psql_ <<SQL >/dev/null
insert into auth.users (id, email)
select ('93000000-0000-4000-a000-' || lpad(g::text, 12, '0'))::uuid, 'u' || g || '@n1.test' from generate_series(0, $N) g;
insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por)
values ('93000000-0000-4000-b000-000000000001', 'Org N1', 'universidad', 'o@n1.test', '93000000-0000-4000-a000-000000000000');
insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en, aforo_maximo, estado)
values ('93000000-0000-4000-c000-000000000001', '93000000-0000-4000-b000-000000000001', '93000000-0000-4000-a000-000000000000',
        'taller', 'N1', 'Aula', now() + interval '1 day', now() + interval '2 days', 1, 'publicado');
SQL

salida=$(mktemp -d)
for g in $(seq 1 "$N"); do
  uid="93000000-0000-4000-a000-$(printf '%012d' "$g")"
  (
    psql_ 2>&1 <<SQL || true
begin;
set local role authenticated;
select set_config('request.jwt.claims', '{"sub":"$uid","role":"authenticated"}', true);
select 'OK' from public.inscribirse('93000000-0000-4000-c000-000000000001');
select pg_sleep(0.3);
commit;
SQL
  ) > "$salida/$g" &
done
wait

ok=$( (grep -l "^OK$" "$salida"/* || true) | wc -l)
llena=$( (grep -l "ACTIVIDAD_LLENA" "$salida"/* || true) | wc -l)
filas=$(psql_ -c "select count(*) from public.inscripciones where evento_id = '93000000-0000-4000-c000-000000000001' and estado = 'confirmada'")
rm -rf "$salida"
echo "N1: $N intentos simultáneos → OK=$ok, ACTIVIDAD_LLENA=$llena, confirmadas en BD=$filas"
if [[ "$ok" == 1 && "$llena" == $((N - 1)) && "$filas" == 1 ]]; then echo "N1 ok"; else echo "N1 FALLÓ"; exit 1; fi
