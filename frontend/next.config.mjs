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
  workboxOptions: {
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
