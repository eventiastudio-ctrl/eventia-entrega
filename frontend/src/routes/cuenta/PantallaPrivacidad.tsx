// Aviso de privacidad (D12, RNF09) · `/privacidad`, sin sesión. Resume lo que la app guarda y
// quién lo ve, según RN-90…92, RN-65, RN-107, RNF16, RNF21 y BD-11. Texto académico, no legal.
// D65 (RN-109): no hay pantalla para eliminar la cuenta; se pide por correo y el ADM la borra a
// mano. El correo de contacto se configura en VITE_CORREO_CONTACTO (Netlify, D69).
import { EnlaceVolver, useTituloDocumento } from './componentes';

const CORREO_CONTACTO = (import.meta.env.VITE_CORREO_CONTACTO ?? '').trim();

export function PantallaPrivacidad() {
  useTituloDocumento('Aviso de privacidad');
  return (
    <main className="pantalla-app contenedor privacidad">
      <EnlaceVolver porDefecto={{ a: '/', etiqueta: 'Volver al catálogo' }} />
      <h1 className="pantalla-app__titulo">Aviso de privacidad</h1>
      <p className="pantalla-app__nota">
        Eventia es un proyecto académico de la Universidad Autónoma de Yucatán. Este aviso explica qué datos guarda y para qué.
      </p>

      <section aria-labelledby="priv-datos">
        <h2 id="priv-datos">Qué datos guardamos</h2>
        <ul>
          <li>Tu nombre y tu correo, para tu cuenta y para que los organizadores sepan quién se inscribió.</li>
          <li>Tu teléfono y tu foto, solo si decides agregarlos.</li>
          <li>Tus inscripciones, asistencias y constancias en los eventos en los que participas.</li>
        </ul>
        <p>No pedimos ni guardamos datos de pago.</p>
      </section>

      <section aria-labelledby="priv-quien">
        <h2 id="priv-quien">Quién los ve</h2>
        <ul>
          <li>Tú ves todos tus datos.</li>
          <li>
            El equipo de un evento en el que te inscribes ve tu nombre, tu correo, tu foto y tu estado de inscripción y asistencia.
            Nunca ve tu teléfono.
          </li>
          <li>La administración de Eventia ve datos mínimos de las cuentas para supervisar la plataforma.</li>
          <li>
            Quien tenga el folio de una de tus constancias puede comprobar que es válida: ve tu nombre, el evento, el concepto y la
            fecha, sin tu correo ni tu teléfono.
          </li>
        </ul>
      </section>

      <section aria-labelledby="priv-qr">
        <h2 id="priv-qr">Tu gafete QR</h2>
        <p>
          El código QR no contiene tus datos: es un código aleatorio que se puede revocar y cambiar si se pierde o se comparte.
        </p>
      </section>

      <section aria-labelledby="priv-dispositivo">
        <h2 id="priv-dispositivo">En tu dispositivo</h2>
        <p>
          Para funcionar sin conexión, la app guarda tu gafete y, si registras asistencia, la lista de inscritos de esa actividad
          (nombre y correo). La lista se borra al cerrar sesión, al dejar de tener ese rol o al terminar el evento.
        </p>
        <p>
          Si la app tiene un error, guarda la pantalla, el mensaje, la versión y el navegador, sin tu nombre, tu correo ni quién eras,
          para poder corregirlo.
        </p>
      </section>

      <section aria-labelledby="priv-eliminar">
        <h2 id="priv-eliminar">Si eliminas tu cuenta</h2>
        <p>
          Se borran tu perfil, tu gafete y tu foto, con tus inscripciones, asistencias y constancias. Se conserva el historial de
          gestión de los eventos (por ejemplo, la bitácora de cambios), sin tus datos de contacto.
        </p>
        <p>
          Para pedirlo, escribe a la administración de Eventia
          {CORREO_CONTACTO ? (
            <>
              {' '}
              a{' '}
              <a className="enlace" href={`mailto:${CORREO_CONTACTO}?subject=Eliminar%20mi%20cuenta%20de%20Eventia`}>
                {CORREO_CONTACTO}
              </a>
            </>
          ) : null}{' '}
          desde el correo de tu cuenta, y la administración la elimina.
        </p>
      </section>

      <EnlaceVolver porDefecto={{ a: '/', etiqueta: 'Volver al catálogo' }} />
    </main>
  );
}
