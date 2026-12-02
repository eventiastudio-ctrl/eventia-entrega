#!/usr/bin/env node
// Genera docs/16-diccionario-de-datos.md desde la base local (auditoría A-04, 2026-11-28).
//   npm run db:reset   # deja la base con todas las migraciones
//   npm run db:docs    # reescribe docs/16
// Lee el catálogo de Postgres dentro del contenedor de Supabase local (como scripts/carga-rnf12.mjs),
// así el diccionario y el diagrama entidad-relación no pueden quedar viejos: se regeneran.
// Solo lee; no cambia la base.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const CONTENEDOR = process.env.CONTENEDOR_BD ?? 'supabase_db_eventia';
const SALIDA = new URL('../../docs/16-diccionario-de-datos.md', import.meta.url);

/** Propósito de cada tabla y vista. Lo demás sale del catálogo. */
const PROPOSITO = {
  perfiles: 'Persona usuaria (1:1 con `auth.users`); rol de plataforma y suspensión (RN-93).',
  organizaciones: 'Facultad, dependencia o grupo que organiza eventos.',
  eventos: 'Evento principal (raíz) o actividad (hija, un solo nivel: RN-01). Estado, aforo, ventana de inscripción.',
  solicitudes_evento: 'Solicitud para crear un evento; la resuelve el ADM (RF02, RN-10…15).',
  revisiones_solicitud: 'Historial de cada rechazo con observaciones (D15, RN-15).',
  invitaciones: 'Código para unirse al equipo de un evento (RN-20…23).',
  membresias_evento: 'Rol de una persona en un evento: ORG, RESP o STAFF (RN-24).',
  credenciales: 'Código aleatorio del QR personal (RN-40…44). Una vigente por persona.',
  inscripciones: 'Reserva de lugar en un evento o actividad (RN-30…38). Nunca es asistencia.',
  asistencias: 'Acceso registrado por QR o a mano (RN-50…58). Única por persona y evento.',
  conflictos_asistencia: 'Registro sin conexión que el servidor no pudo aceptar; lo resuelve el ORG (RN-59, D20).',
  plantillas: 'Fondo y posiciones de la constancia o del gafete (RN-60…64).',
  constancias: 'Constancia emitida con folio verificable (RN-61…65).',
  notificaciones: 'Aviso dentro de la app (RN-70…72). Sin correo ni push.',
  auditoria: 'Bitácora inmutable de acciones sensibles (RN-100…102).',
  errores_cliente: 'Errores de la app enviados por el navegador, sin datos personales (RNF21).',
  limites_validacion: 'Contador por minuto de `registrar_asistencia` por escáner (RN-103).',
  limites_intentos: 'Contador por minuto de `verificar_folio` por dirección (RN-65, RN-103).',
  eventos_publicos: 'Catálogo público (RN-05): eventos visibles sin sesión, con su número de inscritos.',
  organizaciones_disponibles: 'Organizaciones no suspendidas, para elegir en la solicitud (D36).',
  inscritos_evento: 'Lista de inscritos para el equipo del evento: solo nombre, correo y estado (RN-90).',
  conflictos_evento: 'Conflictos con nombres, para quien registró, el ORG y el ADM (P27).',
  bitacora: 'Lectura de `auditoria` con nombres; oculta al ADM ante el ORG (RN-102, P32).',
};

/** Una consulta que devuelve un JSON (una sola celda). */
function consultar(sql) {
  const salida = execFileSync('docker', ['exec', '-i', CONTENEDOR, 'psql', '-U', 'postgres', '-tAq', '-v', 'ON_ERROR_STOP=1'], {
    input: `select coalesce((${sql}), '[]'::json);`,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return JSON.parse(salida.trim());
}

const relaciones = consultar(`
  select json_agg(r order by r.tipo, r.nombre) from (
    select c.oid::int as oid, c.relname as nombre, case c.relkind when 'r' then 'tabla' else 'vista' end as tipo,
           c.relrowsecurity as rls, obj_description(c.oid, 'pg_class') as comentario, coalesce(array_to_string(c.reloptions, ', '), '') as opciones,
           (select count(*) from pg_policies p where p.schemaname = 'public' and p.tablename = c.relname)::int as politicas
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'v')) r`);

const columnas = consultar(`
  select json_agg(x order by x.tabla, x.pos) from (
    select c.relname as tabla, a.attnum as pos, a.attname as columna, format_type(a.atttypid, a.atttypmod) as tipo,
           not a.attnotnull as nulo, pg_get_expr(d.adbin, d.adrelid) as defecto,
           col_description(c.oid, a.attnum) as comentario
    from pg_attribute a join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
    left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
    where n.nspname = 'public' and c.relkind in ('r', 'v') and a.attnum > 0 and not a.attisdropped) x`);

const restricciones = consultar(`
  select json_agg(x order by x.tabla, x.tipo, x.nombre) from (
    select c.conrelid::regclass::text as tabla, c.conname as nombre, c.contype as tipo,
           pg_get_constraintdef(c.oid) as definicion,
           (select array_agg(a.attname order by k.i) from unnest(c.conkey) with ordinality k(n, i)
              join pg_attribute a on a.attrelid = c.conrelid and a.attnum = k.n) as columnas,
           c.confrelid::regclass::text as destino
    from pg_constraint c where c.connamespace = 'public'::regnamespace and c.conrelid <> 0) x`);

const indices = consultar(`
  select json_agg(x order by x.tabla, x.nombre) from (
    select tablename as tabla, indexname as nombre, indexdef as definicion
    from pg_indexes where schemaname = 'public') x`);

const politicas = consultar(`
  select json_agg(x order by x.tabla, x.nombre) from (
    select tablename as tabla, policyname as nombre, cmd as orden, roles::text[] as roles,
           qual as usando, with_check as comprobar
    from pg_policies where schemaname = 'public') x`);

const privilegios = consultar(`
  select json_agg(x order by x.tabla) from (
    select c.relname as tabla,
      (select array_agg(p order by p) from unnest(array['SELECT','INSERT','UPDATE','DELETE']) p where has_table_privilege('anon', c.oid, p)) as anon,
      (select array_agg(p order by p) from unnest(array['SELECT','INSERT','UPDATE','DELETE']) p where has_table_privilege('authenticated', c.oid, p)) as autenticado,
      (select json_agg(json_build_object('columna', a.attname, 'privilegio', p) order by p, a.attnum)
         from pg_attribute a, unnest(array['INSERT','UPDATE']) p
         where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped
           and has_column_privilege('authenticated', c.oid, a.attnum, p)
           and not has_table_privilege('authenticated', c.oid, p)) as columnas_autenticado
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and c.relkind in ('r', 'v')) x`);

const disparadores = consultar(`
  select json_agg(x order by x.tabla, x.nombre) from (
    select c.relname as tabla, t.tgname as nombre, p.proname as funcion,
           regexp_replace(pg_get_triggerdef(t.oid), '^.*?(BEFORE|AFTER|INSTEAD OF) ', '\\1 ') as cuando
    from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_proc p on p.oid = t.tgfoid
    join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'public' and not t.tgisinternal) x`);

const funciones = consultar(`
  select json_agg(x order by x.nombre, x.argumentos) from (
    select p.proname as nombre, pg_get_function_identity_arguments(p.oid) as argumentos,
           pg_get_function_result(p.oid) as devuelve, p.prosecdef as definer,
           case p.provolatile when 'i' then 'immutable' when 's' then 'stable' else 'volatile' end as volatilidad,
           p.prorettype = 'trigger'::regtype as es_trigger,
           has_function_privilege('anon', p.oid, 'execute') as anon,
           has_function_privilege('authenticated', p.oid, 'execute') as autenticado,
           obj_description(p.oid, 'pg_proc') as comentario
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public') x`);

const buckets = consultar(`
  select json_agg(x order by x.id) from (
    select id, public as publico, file_size_limit as limite, allowed_mime_types as tipos from storage.buckets) x`);

const politicasStorage = consultar(`
  select json_agg(x order by x.nombre) from (
    select policyname as nombre, cmd as orden, roles::text[] as roles from pg_policies
    where schemaname = 'storage' and tablename = 'objects') x`);

// ---------------------------------------------------------------------------------------------
const cod = (t) => '`' + String(t).replaceAll('`', "'") + '`';
const celda = (t) => String(t ?? '').replaceAll('|', '\\|').replaceAll('\n', ' ').replace(/\s+/g, ' ').trim();
const plano = (t) => String(t ?? '').replace(/\s+/g, ' ').trim();
const corto = (t, n = 160, limpiar = celda) => {
  const s = limpiar(t);
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
};
const por = (lista, clave) => lista.reduce((m, x) => (m[x[clave]] ??= []).push(x) && m, {});
const tablaMd = (cabeza, filas) =>
  filas.length ? [`| ${cabeza.join(' | ')} |`, `|${cabeza.map(() => '---').join('|')}|`, ...filas.map((f) => `| ${f.join(' | ')} |`)].join('\n') : '';

const colPor = por(columnas, 'tabla');
const resPor = por(restricciones, 'tabla');
const idxPor = por(indices, 'tabla');
const polPor = por(politicas, 'tabla');
const trgPor = por(disparadores, 'tabla');
const privPor = Object.fromEntries(privilegios.map((p) => [p.tabla, p]));
const tablas = relaciones.filter((r) => r.tipo === 'tabla');
const vistas = relaciones.filter((r) => r.tipo === 'vista');
const llaves = restricciones.filter((r) => r.tipo === 'f');

/** Tipo corto para el diagrama ER de Mermaid (sin espacios ni paréntesis). */
const tipoEr = (t) =>
  t.replace(/character varying\(\d+\)/, 'varchar').replace('timestamp with time zone', 'timestamptz')
    .replace(/\(.*\)/, '').replace(/\[\]$/, '_arr').replace(/\s+/g, '_');

function diagramaEr() {
  const l = ['```mermaid', 'erDiagram'];
  for (const r of llaves) {
    const origen = r.tabla.replace('public.', '');
    // Mermaid no admite el punto de `auth.users` en el nombre de una entidad.
    const destino = r.destino.replace('public.', '').replace('.', '_');
    if (origen === destino) {
      l.push(`  ${destino} |o--o{ ${origen} : "${r.columnas.join(', ')}"`);
      continue;
    }
    const cols = colPor[origen].filter((c) => r.columnas.includes(c.columna));
    const opcional = cols.some((c) => c.nulo);
    const unica = (resPor[r.tabla] ?? []).some(
      (u) => (u.tipo === 'u' || u.tipo === 'p') && u.columnas.length === r.columnas.length && u.columnas.every((c) => r.columnas.includes(c)),
    );
    l.push(`  ${destino} ${opcional ? '|o' : '||'}--${unica ? 'o|' : 'o{'} ${origen} : "${r.columnas.join(', ')}"`);
  }
  for (const t of tablas) {
    l.push(`  ${t.nombre} {`);
    const pk = (resPor[`public.${t.nombre}`] ?? resPor[t.nombre] ?? []).find((x) => x.tipo === 'p')?.columnas ?? [];
    const fk = llaves.filter((x) => x.tabla.replace('public.', '') === t.nombre).flatMap((x) => x.columnas);
    for (const c of colPor[t.nombre]) {
      const marca = pk.includes(c.columna) ? ' PK' : fk.includes(c.columna) ? ' FK' : '';
      l.push(`    ${tipoEr(c.tipo)} ${c.columna}${marca}`);
    }
    l.push('  }');
  }
  l.push('```');
  return l.join('\n');
}

function seccionTabla(t) {
  const nombreReg = t.tipo === 'tabla' ? t.nombre : t.nombre;
  const res = resPor[nombreReg] ?? resPor[`public.${nombreReg}`] ?? [];
  const pk = res.find((x) => x.tipo === 'p')?.columnas ?? [];
  const fks = res.filter((x) => x.tipo === 'f');
  const unicas = res.filter((x) => x.tipo === 'u');
  const notas = (col) => {
    const n = [];
    if (pk.includes(col)) n.push('PK');
    for (const f of fks) if (f.columnas.includes(col)) n.push(`→ ${cod(f.destino.replace('public.', ''))} (${/ON DELETE (\w+( \w+)?)/.exec(f.definicion)?.[1] ?? 'NO ACTION'})`);
    for (const u of unicas) if (u.columnas.includes(col)) n.push(u.columnas.length > 1 ? `única con ${u.columnas.filter((c) => c !== col).join(', ')}` : 'única');
    return n.join('; ');
  };
  const p = [];
  p.push(`### \`${t.nombre}\`${t.tipo === 'vista' ? ' (vista)' : ''}`);
  if (PROPOSITO[t.nombre]) p.push(PROPOSITO[t.nombre]);
  if (t.comentario) p.push(`> Comentario en la BD: ${celda(t.comentario)}`);
  const datos = [];
  if (t.tipo === 'tabla') datos.push(`RLS ${t.rls ? 'activa' : '**inactiva**'}, ${t.politicas} política(s)`);
  if (t.tipo === 'vista') datos.push(t.opciones.includes('security_invoker=false') ? 'corre con los privilegios de su dueño y filtra por usuario en su definición' : 'corre con los privilegios de quien consulta');
  const pv = privPor[t.nombre];
  const lista = (x) => (x?.length ? x.join(', ') : 'nada');
  datos.push(`\`anon\`: ${lista(pv?.anon)}`);
  datos.push(`\`authenticated\`: ${lista(pv?.autenticado)}`);
  if (pv?.columnas_autenticado?.length) {
    const g = por(pv.columnas_autenticado, 'privilegio');
    for (const [priv, cols] of Object.entries(g)) datos.push(`${priv} solo de ${cols.map((c) => cod(c.columna)).join(', ')}`);
  }
  p.push(datos.join(' · ') + '.');
  p.push(
    tablaMd(
      ['Columna', 'Tipo', 'Nulo', 'Por omisión', 'Notas'],
      colPor[t.nombre].map((c) => [cod(c.columna), celda(c.tipo), c.nulo ? 'sí' : 'no', c.defecto ? cod(corto(c.defecto, 60)) : '', celda([notas(c.columna), c.comentario].filter(Boolean).join('. '))]),
    ),
  );
  const checks = res.filter((x) => x.tipo === 'c');
  if (checks.length) p.push('**Restricciones CHECK:**\n' + checks.map((c) => `- ${cod(c.nombre)}: ${cod(corto(c.definicion.replace(/^CHECK /, ''), 300, plano))}`).join('\n'));
  const idx = (idxPor[t.nombre] ?? []).filter((i) => !res.some((r) => (r.tipo === 'p' || r.tipo === 'u') && r.nombre === i.nombre));
  if (idx.length) p.push('**Índices:** ' + idx.map((i) => `${cod(i.nombre)} (${celda(/\((.*)\)/.exec(i.definicion)?.[1] ?? '')}${/ WHERE /.test(i.definicion) ? ', parcial' : ''}${/UNIQUE/.test(i.definicion) ? ', único' : ''})`).join(' · '));
  const pol = polPor[t.nombre] ?? [];
  if (pol.length)
    p.push(
      '**Políticas RLS:**\n\n' +
        tablaMd(
          ['Política', 'Orden', 'Roles', 'Condición'],
          pol.map((x) => [cod(x.nombre), x.orden, x.roles.join(', '), cod(corto([x.usando && `USING ${x.usando}`, x.comprobar && `CHECK ${x.comprobar}`].filter(Boolean).join(' · '), 220))]),
        ),
    );
  const trg = trgPor[t.nombre] ?? [];
  if (trg.length) p.push('**Triggers:** ' + trg.map((x) => `${cod(x.nombre)} → ${cod(x.funcion)} (${celda(x.cuando.replace(/ ON public\.\w+/, '').replace(/ EXECUTE FUNCTION.*/, ''))})`).join(' · '));
  return p.filter(Boolean).join('\n\n');
}

function seccionFunciones() {
  const grupos = {
    'RPC para la app (`anon` y `authenticated`)': funciones.filter((f) => !f.es_trigger && f.anon),
    'RPC para la app (`authenticated`)': funciones.filter((f) => !f.es_trigger && !f.anon && f.autenticado),
    'Internas (solo las llaman otras funciones)': funciones.filter((f) => !f.es_trigger && !f.anon && !f.autenticado),
    'Funciones de trigger': funciones.filter((f) => f.es_trigger),
  };
  const out = [];
  for (const [titulo, lista] of Object.entries(grupos)) {
    out.push(`### ${titulo} (${lista.length})`);
    out.push(
      tablaMd(
        ['Función', 'Devuelve', 'Seguridad', 'Volatilidad'],
        lista.map((f) => [`${cod(f.nombre)}(${celda(f.argumentos)})`, cod(corto(f.devuelve, 90)), f.definer ? 'definer' : 'invoker', f.volatilidad]),
      ),
    );
  }
  return out.join('\n\n');
}

const fecha = new Date().toISOString().slice(0, 10);
const totalPol = politicas.length;
const md = `# 16 · Diccionario de datos

> **Generado** por \`scripts/documentar-bd.mjs\` (\`npm run db:docs\`) desde la base local el ${fecha}. No se edita a mano: tras una migración, \`npm run db:reset && npm run db:docs\`. El diseño y sus razones están en \`11-base-de-datos.md\`; los contratos de las RPC, en \`05-contratos-rpc.md\`.

**Resumen:** ${tablas.length} tablas y ${vistas.length} vistas en \`public\`, ${llaves.length} llaves foráneas, ${indices.length} índices, ${totalPol} políticas RLS, ${disparadores.length} triggers y ${funciones.length} funciones; ${buckets.length} buckets de Storage con ${politicasStorage.length} políticas.

## Contenido
1. [Diagrama entidad-relación](#diagrama-entidad-relación)
2. [Tablas](#tablas)
3. [Vistas](#vistas)
4. [Funciones](#funciones)
5. [Storage](#storage)

## Diagrama entidad-relación
Cardinalidad desde la llave foránea: \`||\` obligatoria, \`|o\` opcional (columna que admite nulo); \`o|\` a lo más una fila (la columna es única), \`o{\` muchas. Las vistas no aparecen.

${diagramaEr()}

## Tablas

${tablas.map(seccionTabla).join('\n\n')}

## Vistas

${vistas.map(seccionTabla).join('\n\n')}

## Funciones
Toda función \`SECURITY DEFINER\` fija \`search_path\` (lo vigila \`020_privilegios\` junto con la auditoría A-01). Las RPC de escritura empiezan con \`exigir_usuario_activo()\`.

${seccionFunciones()}

## Storage

${tablaMd(['Bucket', 'Público', 'Límite', 'Tipos'], buckets.map((b) => [cod(b.id), b.publico ? 'sí' : 'no', b.limite ? `${Math.round(b.limite / 1024)} KB` : '—', (b.tipos ?? []).map(cod).join(', ')]))}

**Políticas de \`storage.objects\`:** ${politicasStorage.map((p) => `${cod(p.nombre)} (${p.orden}, ${p.roles.join(', ')})`).join(' · ')}.
`;

writeFileSync(SALIDA, md);
console.log(`docs/16-diccionario-de-datos.md: ${tablas.length} tablas, ${vistas.length} vistas, ${funciones.length} funciones`);
