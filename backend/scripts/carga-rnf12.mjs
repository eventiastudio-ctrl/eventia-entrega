// Prueba de carga de RNF12 (paso 13; 08 §Carga y rendimiento, C1–C3). Solo contra el Supabase LOCAL.
//   npm run carga
// 1. 500 inscripciones en un minuto (ritmo constante) a una actividad con aforo 400.
// 2. Ráfaga: 300 inscripciones a la vez (50 en paralelo) a una actividad con aforo 100 (RN-35).
// 3. 50 dispositivos sincronizan a la vez un lote de 50 escaneos cada uno, con participantes
//    repetidos entre dispositivos (O6: 0 duplicados); luego reenvían el mismo lote (idempotencia).
// Crea sus propios usuarios y evento (prefijo 99000000-…, correos @carga.test) y los borra al
// final. Firma tokens con el JWT_SECRET local: no pasa por los límites de Auth.
import { execFileSync } from 'node:child_process';
import { createHmac, randomUUID } from 'node:crypto';

const env = Object.fromEntries(
  execFileSync('npx', ['supabase', 'status', '-o', 'env'], { encoding: 'utf8' })
    .split('\n')
    .map((l) => l.match(/^([A-Z_]+)="?(.*?)"?$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2]]),
);
const API = env.API_URL;
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(API ?? '')) throw new Error(`Solo en local (API_URL=${API})`);

const psql = (sql) =>
  execFileSync('docker', ['exec', '-i', 'supabase_db_eventia', 'psql', '-U', 'postgres', '-v', 'ON_ERROR_STOP=1', '-tAq'], {
    input: sql,
    encoding: 'utf8',
  }).trim();

const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function token(sub) {
  const ahora = Math.floor(Date.now() / 1000);
  const cuerpo = `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub, role: 'authenticated', aud: 'authenticated', iat: ahora, exp: ahora + 3600 })}`;
  return `${cuerpo}.${createHmac('sha256', env.JWT_SECRET).update(cuerpo).digest('base64url')}`;
}
async function rpc(nombre, cuerpo, sub) {
  const t0 = performance.now();
  const r = await fetch(`${API}/rest/v1/rpc/${nombre}`, {
    method: 'POST',
    headers: { apikey: env.ANON_KEY, authorization: `Bearer ${token(sub)}`, 'content-type': 'application/json' },
    body: JSON.stringify(cuerpo),
  });
  const datos = await r.json().catch(() => null);
  return { ms: performance.now() - t0, ok: r.ok, datos };
}

const id = (tipo, n) => `99000000-0000-4000-${tipo}-${String(n).padStart(12, '0')}`;
const P = 500, S = 50;
const ORG = id('a000', 999999), RAIZ = id('c000', 1), A = id('c000', 2), B = id('c000', 3), ORGA = id('b000', 1);
const participante = (n) => id('a000', n);
const staff = (n) => id('a000', 100000 + n);

function percentil(xs, p) {
  const o = [...xs].sort((a, b) => a - b);
  return o[Math.min(o.length - 1, Math.ceil((p / 100) * o.length) - 1)];
}
const resumen = (xs) => `p50 ${percentil(xs, 50).toFixed(0)} ms · p95 ${percentil(xs, 95).toFixed(0)} ms · máx ${Math.max(...xs).toFixed(0)} ms`;
const contar = (xs) => xs.reduce((m, x) => ((m[x] = (m[x] ?? 0) + 1), m), {});
async function enParalelo(tareas, n) {
  const salida = new Array(tareas.length);
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < tareas.length) {
      const j = i++;
      salida[j] = await tareas[j]();
    }
  }));
  return salida;
}

const resultados = [];
const ok = (cond, txt) => {
  resultados.push(`${cond ? 'OK   ' : 'FALLA'} ${txt}`);
  console.log(resultados.at(-1));
};

function limpiar() {
  psql(`
    delete from public.conflictos_asistencia where evento_id in ('${A}', '${B}', '${RAIZ}');
    delete from public.asistencias where evento_id in ('${A}', '${B}', '${RAIZ}');
    delete from public.notificaciones where perfil_id::text like '99000000-%';
    delete from public.inscripciones where evento_id in ('${A}', '${B}', '${RAIZ}');
    delete from public.eventos where id = '${RAIZ}';
    delete from public.organizaciones where id = '${ORGA}';
    delete from public.limites_validacion where perfil_id::text like '99000000-%';
    delete from auth.users where email like '%@carga.test';`);
}

// --- Preparación ---------------------------------------------------------------------------
limpiar();
const usuarios = [
  `('${ORG}', 'org@carga.test')`,
  ...Array.from({ length: P }, (_, n) => `('${participante(n)}', 'p${n}@carga.test')`),
  ...Array.from({ length: S }, (_, n) => `('${staff(n)}', 's${n}@carga.test')`),
];
psql(`
  insert into auth.users (id, email) values ${usuarios.join(',')};
  insert into public.organizaciones (id, nombre, tipo, correo_contacto, creado_por)
    values ('${ORGA}', 'Org de carga', 'universidad', 'org@carga.test', '${ORG}');
  insert into public.eventos (id, organizacion_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en, es_agrupador, requiere_inscripcion, estado)
    values ('${RAIZ}', '${ORGA}', '${ORG}', 'semana_cultural', 'Carga RNF12', 'Campus', now() + interval '1 hour', now() + interval '6 hours', true, true, 'publicado');
  insert into public.eventos (id, organizacion_id, evento_padre_id, creado_por, tipo, nombre, lugar, inicia_en, termina_en, aforo_maximo, estado) values
    ('${A}', '${ORGA}', '${RAIZ}', '${ORG}', 'conferencia', 'Carga A', 'Auditorio', now() + interval '1 hour', now() + interval '3 hours', 400, 'publicado'),
    ('${B}', '${ORGA}', '${RAIZ}', '${ORG}', 'taller', 'Carga B', 'Aula', now() + interval '4 hours', now() + interval '5 hours', 100, 'publicado');
  insert into public.membresias_evento (evento_id, usuario_id, rol)
    select '${RAIZ}'::uuid, '${ORG}'::uuid, 'organizador_principal'
    union all select '${RAIZ}'::uuid, id, 'personal_apoyo' from auth.users where email like 's%@carga.test';`);
console.log(`Preparado: ${P} participantes, ${S} de staff, actividades con aforo 400 y 100.\n`);

try {
  // --- 1. 500 inscripciones en un minuto -----------------------------------------------------
  const intervalo = 60_000 / P;
  const t0 = Date.now();
  const promesas = [];
  for (let n = 0; n < P; n++) {
    const espera = t0 + n * intervalo - Date.now();
    if (espera > 0) await new Promise((r) => setTimeout(r, espera));
    promesas.push(rpc('inscribirse', { p_evento_id: A }, participante(n)));
  }
  const r1 = await Promise.all(promesas);
  const dur1 = (Date.now() - t0) / 1000;
  const conf1 = Number(psql(`select count(*) from public.inscripciones where evento_id = '${A}' and estado = 'confirmada'`));
  const errores1 = contar(r1.filter((r) => !r.ok).map((r) => r.datos?.message));
  console.log(`  ${P} en ${dur1.toFixed(1)} s · ${resumen(r1.map((r) => r.ms))} · rechazos ${JSON.stringify(errores1)}`);
  ok(conf1 === 400, `1. ${P} inscripciones/min: exactamente 400 confirmadas con aforo 400 (${conf1})`);
  ok(r1.filter((r) => !r.ok).every((r) => r.datos?.message === 'ACTIVIDAD_LLENA'), '1. las 100 de más reciben ACTIVIDAD_LLENA');
  ok(percentil(r1.map((r) => r.ms), 95) < 3000, '1. p95 < 3 s (RNF03)');

  // --- 2. Ráfaga contra el aforo (RN-35) -----------------------------------------------------
  const t2 = performance.now();
  const r2 = await enParalelo(Array.from({ length: 300 }, (_, n) => () => rpc('inscribirse', { p_evento_id: B }, participante(n + 100))), 50);
  const dur2 = (performance.now() - t2) / 1000;
  const conf2 = Number(psql(`select count(*) from public.inscripciones where evento_id = '${B}' and estado = 'confirmada'`));
  console.log(`  300 en ${dur2.toFixed(1)} s (${Math.round(300 / dur2)}/s) · ${resumen(r2.map((r) => r.ms))} · rechazos ${JSON.stringify(contar(r2.filter((r) => !r.ok).map((r) => r.datos?.message)))}`);
  ok(conf2 === 100, `2. ráfaga de 300 con 50 en paralelo: exactamente 100 confirmadas con aforo 100 (${conf2})`);
  ok(r2.filter((r) => !r.ok).every((r) => r.datos?.message === 'ACTIVIDAD_LLENA'), '2. sin errores inesperados (solo ACTIVIDAD_LLENA)');

  // --- 3. 50 dispositivos sincronizando ------------------------------------------------------
  const codigos = psql(`select c.codigo from public.inscripciones i join public.credenciales c on c.perfil_id = i.perfil_id
                         where i.evento_id = '${A}' and i.estado = 'confirmada' order by i.perfil_id`).split('\n');
  const ahora = Date.now();
  const lotes = Array.from({ length: S }, (_, d) =>
    Array.from({ length: 50 }, (_, k) => ({
      id_cliente: randomUUID(),
      evento_id: A,
      codigo: codigos[(d * 8 + k) % codigos.length],
      tipo: 'inscrito',
      metodo: 'qr',
      escaneado_en: new Date(ahora - (50 - k) * 1000 - d * 100).toISOString(),
    })),
  );
  const unicos = new Set(lotes.flat().map((e) => e.codigo)).size;
  const t3 = performance.now();
  const r3 = await Promise.all(lotes.map((lote, d) => rpc('sincronizar_asistencias', { p_lote: lote }, staff(d))));
  const dur3 = (performance.now() - t3) / 1000;
  const fallidas3 = r3.filter((r) => !r.ok);
  const porResultado = contar(r3.filter((r) => r.ok).flatMap((r) => r.datos.map((x) => x.motivo ? `${x.resultado}:${x.motivo}` : x.resultado)));
  console.log(`  ${S} lotes de 50 a la vez en ${dur3.toFixed(1)} s · ${resumen(r3.map((r) => r.ms))} · ${JSON.stringify(porResultado)}`);
  if (fallidas3.length) console.log('  errores:', JSON.stringify(contar(fallidas3.map((r) => r.datos?.message ?? r.datos?.code))));
  ok(fallidas3.length === 0, `3. los ${S} lotes se procesan sin error (${fallidas3.length} fallidos)`);
  const [filas, distintas] = psql(`select count(*), count(distinct perfil_id) from public.asistencias where evento_id = '${A}'`).split('|').map(Number);
  ok(filas === unicos && distintas === unicos, `3. una asistencia por participante: ${filas} filas, ${distintas} personas, ${unicos} escaneadas (0 duplicados)`);
  ok((porResultado.OK ?? 0) === unicos && (porResultado['CONFLICTO:YA_REGISTRADO'] ?? 0) === S * 50 - unicos,
    '3. cada escaneo repetido queda como CONFLICTO YA_REGISTRADO');

  const conflictos = Number(psql(`select count(*) from public.conflictos_asistencia where evento_id = '${A}'`));
  ok(conflictos === S * 50 - unicos, `3. ${conflictos} conflictos registrados, uno por escaneo repetido`);
  const r4 = await Promise.all(lotes.map((lote, d) => rpc('sincronizar_asistencias', { p_lote: lote }, staff(d))));
  const filas4 = Number(psql(`select count(*) from public.asistencias where evento_id = '${A}'`));
  const conflictos4 = Number(psql(`select count(*) from public.conflictos_asistencia where evento_id = '${A}'`));
  const res4 = contar(r4.filter((r) => r.ok).flatMap((r) => r.datos.map((x) => x.resultado)));
  console.log(`  reenvío: ${resumen(r4.map((r) => r.ms))} · ${JSON.stringify(res4)}`);
  ok(r4.every((r) => r.ok) && filas4 === filas && conflictos4 === conflictos && !res4.OK,
    `3. reenviar los mismos lotes no crea asistencias (${filas4}), conflictos (${conflictos4}) ni nuevos OK`);
} finally {
  limpiar();
  console.log('\nDatos de la prueba borrados.');
}
const fallas = resultados.filter((r) => r.startsWith('FALLA')).length;
console.log(`${resultados.length - fallas}/${resultados.length} OK`);
process.exit(fallas ? 1 : 0);
