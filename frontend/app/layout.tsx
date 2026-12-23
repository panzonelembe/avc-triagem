import { Analytics } from '@vercel/analytics/next'
import type { Metadata, Viewport } from 'next'
import { Inter } from 'next/font/google'
import { InstallPrompt } from '@/components/avc/install-prompt'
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
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#0F3D3E',
  userScalable: true,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="pt" className={`light ${inter.variable}`}>
      <body className="bg-background font-sans antialiased">
        {children}
        <InstallPrompt />
        {/* Só existe na Vercel; noutro alojamento (ex.: Render) o script dá 404. */}
        {process.env.NODE_ENV === 'production' && process.env.VERCEL === '1' && <Analytics />}
      </body>
    </html>
  )
}
