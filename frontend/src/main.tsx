import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router';
import { router } from './app/router';
import { ProveedorSesion } from './app/sesion';
import './styles.css';
import './estilos/paletas.css';
import './estilos/ticket.css';
import { registerSW } from 'virtual:pwa-register';
import { aplicarPaleta, leerPaleta } from './lib/estilo';
import { instalarRegistroErrores } from './lib/registroErrores';

// RNF21: errores no atendidos y de sincronización al registro del servidor.
instalarRegistroErrores();

// PWA (RNF11): el Service Worker guarda la app para abrirla sin conexión. Se actualiza solo.
if ('serviceWorker' in navigator) registerSW({ immediate: true });

// D71: index.html ya puso la paleta antes de pintar; aquí se ajusta theme-color.
aplicarPaleta(leerPaleta());

const queryClient = new QueryClient({
  defaultOptions: { queries: { staleTime: 30_000, retry: 1 } },
});

const raiz = document.getElementById('root');
if (!raiz) throw new Error('No existe #root');

createRoot(raiz).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <ProveedorSesion>
        <RouterProvider router={router} />
      </ProveedorSesion>
    </QueryClientProvider>
  </StrictMode>,
);
