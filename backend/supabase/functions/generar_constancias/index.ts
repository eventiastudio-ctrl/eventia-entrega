// Edge Function `generar_constancias(evento_id, folios[])` (D4, RN-63, 03 §11, 05).
// Genera los PDF de constancias ya emitidas, los sube a `constancias/{evento}/{folio}.pdf`
// y fija `archivo_url`. El permiso lo decide la BD: `datos_constancias` se llama con el JWT
// de quien invoca (solo el ORG del evento). La service_role vive solo aquí, en el servidor
// (regla 7), para escribir en Storage y en `constancias.archivo_url`.
// Devuelve { generadas: folio[], fallidas: [{ folio, error }] }; el cliente reintenta las fallidas.
import { createClient } from '@supabase/supabase-js';
import {
  componerPdf,
  fechaLarga,
  formatoDeRuta,
  normalizarConfiguracion,
  rutaConstancia,
  textoConcepto,
  textoEvento,
  type Fondo,
} from '../_shared/composicion.ts';

const MAX_FOLIOS = 50;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const FOLIO = /^EVT-[0-9]{4}-[A-Z2-9]{6}$/;

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const responder = (cuerpo: unknown, estado = 200) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { ...CORS, 'Content-Type': 'application/json' } });

interface Fila {
  constancia_id: string;
  folio: string;
  nombre: string;
  evento: string;
  evento_principal: string | null;
  concepto: string;
  emitida_en: string;
  plantilla_archivo: string | null;
  plantilla_configuracion: unknown;
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  if (req.method !== 'POST') return responder({ error: 'METODO_NO_PERMITIDO' }, 405);

  const autorizacion = req.headers.get('Authorization');
  if (!autorizacion) return responder({ error: 'SIN_SESION' }, 401);

  let cuerpo: { evento_id?: unknown; folios?: unknown };
  try {
    cuerpo = await req.json();
  } catch {
    return responder({ error: 'DATOS_INCOMPLETOS' }, 400);
  }
  const eventoId = cuerpo.evento_id;
  const folios = cuerpo.folios;
  if (
    typeof eventoId !== 'string' || !UUID.test(eventoId) ||
    !Array.isArray(folios) || folios.length === 0 || folios.length > MAX_FOLIOS ||
    !folios.every((f) => typeof f === 'string' && FOLIO.test(f))
  ) {
    return responder({ error: 'DATOS_INCOMPLETOS' }, 400);
  }

  const url = Deno.env.get('SUPABASE_URL')!;
  const usuario = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: autorizacion } },
    auth: { persistSession: false },
  });
  // verify_jwt = false (config.toml, D79): la sesión se comprueba aquí contra Auth, con cualquier tipo de llave.
  const { data: sesion, error: eSesion } = await usuario.auth.getUser();
  if (eSesion || !sesion.user) return responder({ error: 'SIN_SESION' }, 401);
  const { data, error } = await usuario.rpc('datos_constancias', { p_evento_id: eventoId, p_folios: folios });
  if (error) {
    const codigo = /^[A-Z_]+$/.test(error.message) ? error.message : 'ERROR_INTERNO';
    return responder({ error: codigo }, codigo === 'ERROR_INTERNO' ? 500 : 403);
  }

  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } });
  // El QR lleva a la verificación pública (D63). SITIO_URL en producción; en local, el origen del navegador.
  const sitio = (Deno.env.get('SITIO_URL') ?? req.headers.get('Origin') ?? '').replace(/\/+$/, '');
  const fondos = new Map<string, Fondo | null>();
  const generadas: string[] = [];
  const fallidas: { folio: string; error: string }[] = [];
  const filas = (data ?? []) as Fila[];

  for (const folio of folios as string[]) {
    if (!filas.some((f) => f.folio === folio)) fallidas.push({ folio, error: 'NO_ENCONTRADA' });
  }

  for (const f of filas) {
    try {
      let fondo: Fondo | null = null;
      if (f.plantilla_archivo) {
        if (!fondos.has(f.plantilla_archivo)) {
          const formato = formatoDeRuta(f.plantilla_archivo);
          const { data: archivo, error: e } = await admin.storage.from('plantillas').download(f.plantilla_archivo);
          if (e || !archivo || !formato) throw new Error('PLANTILLA_NO_DISPONIBLE');
          fondos.set(f.plantilla_archivo, { bytes: new Uint8Array(await archivo.arrayBuffer()), formato });
        }
        fondo = fondos.get(f.plantilla_archivo) ?? null;
      }
      const pdf = await componerPdf({
        tipo: 'constancia',
        configuracion: normalizarConfiguracion(f.plantilla_configuracion, 'constancia'),
        fondo,
        titulo: `Constancia ${f.folio}`,
        datos: {
          nombre: f.nombre,
          evento: textoEvento(f.evento, f.evento_principal),
          fecha: fechaLarga(f.emitida_en),
          concepto: textoConcepto(f.concepto),
          folio: f.folio,
          qr: `${sitio}/verificar/${f.folio}`,
        },
      });
      const ruta = rutaConstancia(eventoId, f.folio);
      const { error: eSubir } = await admin.storage
        .from('constancias')
        .upload(ruta, pdf, { contentType: 'application/pdf', upsert: true });
      if (eSubir) throw new Error('ERROR_STORAGE');
      const { error: eFila } = await admin.from('constancias').update({ archivo_url: ruta }).eq('id', f.constancia_id);
      if (eFila) throw new Error('ERROR_INTERNO');
      generadas.push(f.folio);
    } catch (e) {
      const mensaje = e instanceof Error && /^[A-Z_]+$/.test(e.message) ? e.message : 'ERROR_PDF';
      fallidas.push({ folio: f.folio, error: mensaje });
    }
  }

  return responder({ generadas, fallidas });
});
