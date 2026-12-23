import withPWA from '@ducanh2912/next-pwa'

/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    // Sem barra final: "https://api.exemplo.com/" daria "//api" no destino.
    const backendOrigin = (process.env.BACKEND_API_ORIGIN || 'http://127.0.0.1:5000').replace(/\/+$/, '')
    return [{ source: '/api/:path*', destination: `${backendOrigin}/api/:path*` }]
  },
  images: {
    unoptimized: true,
  },
  turbopack: {},
}

// A página inicial ("/") é guardada quando o service worker se instala, junto
// com o JavaScript da mesma versão: a app abre logo, com ou sem internet, como
// uma app instalada. O next-pwa devia acrescentá-la por causa de
// fallbacks.document, mas não o faz quando public/ tem ficheiros (todos começam
// por "/"); sem ela, o navigateFallback abaixo rebentava o service worker
// ("non-precached-url") e a app nunca abria offline. A revisão muda em cada
// build para a versão nova substituir a antiga.
const guardarPaginaInicial = async (entradas) => ({
  manifest: [...entradas, { url: '/', revision: `inicio-${Date.now()}`, size: 0 }],
  warnings: [],
})

export default withPWA({
  dest: 'public',
  disable: process.env.NODE_ENV === 'development',
  register: true,
  skipWaiting: true,
  reloadOnOnline: true,
  cacheOnFrontEndNav: true,
  fallbacks: {
    document: '/',
  },
  // Tudo o que está em public/ é descarregado na primeira visita para a app
  // funcionar offline. Ficam de fora ficheiros grandes que a app não usa
  // (≈2,3 MB) e as imagens que só a janela de instalação mostra.
  publicExcludes: [
    '!noprecache/**/*',
    '!_logo-master.png',
    '!logo-dark.png',
    '!icon-192x192.png',
    '!icon-512x512.png',
    '!placeholder*',
    '!screenshots/**/*',
  ],
  workboxOptions: {
    manifestTransforms: [guardarPaginaInicial],
    navigateFallback: '/',
    navigateFallbackDenylist: [/api\//],
    runtimeCaching: [
      {
        urlPattern: ({ request }) => request.mode === 'navigate',
        handler: 'NetworkFirst',
        options: { cacheName: 'pages-cache', networkTimeoutSeconds: 3 },
      },
      {
        urlPattern: /^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i,
        handler: 'CacheFirst',
        options: { cacheName: 'google-fonts', expiration: { maxEntries: 20 } },
      },
      {
        urlPattern: /\.(?:js|css|woff2?)$/i,
        handler: 'CacheFirst',
        options: {
          cacheName: 'static-assets',
          expiration: { maxEntries: 60, maxAgeSeconds: 30 * 24 * 60 * 60 },
        },
      },
    ],
  },
})(nextConfig)
