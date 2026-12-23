import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import { SCRIPT_CAPTURA_INSTALACAO } from '@/lib/instalacao'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

export const metadata: Metadata = {
  title: 'CuidaAVC — Smart Stroke Triage System',
  description:
    'Uma plataforma de triagem inteligente para apoiar a identificação precoce de sinais de AVC com informação clara e acessível.',
  generator: 'v0.app',
  applicationName: 'CuidaAVC',
  icons: {
    icon: [
      { url: '/favicon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon.ico', sizes: '32x32' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  // iPhone/iPad: "Adicionar ao ecrã principal" abre em ecrã inteiro, com este nome.
  appleWebApp: {
    capable: true,
    title: 'CuidaAVC',
    statusBarStyle: 'default',
  },
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#0F3D3E',
  userScalable: true,
  // Instalada no iPhone, a app ocupa o ecrã todo; as margens seguras (entalhe,
  // barra inferior) são respeitadas em globals.css e nos rodapés fixos.
  viewportFit: 'cover',
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="pt" className={`light ${inter.variable}`}>
      <head>
        {/* Guarda o pedido de instalação do navegador antes de o React arrancar. */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_CAPTURA_INSTALACAO }} />
      </head>
      <body className="bg-background font-sans antialiased">
        {children}
        {/* Só existe na Vercel; noutro alojamento (ex.: Render) o script dá 404. */}
        {process.env.NODE_ENV === 'production' && process.env.VERCEL === '1' && <Analytics />}
      </body>
    </html>
  )
}
