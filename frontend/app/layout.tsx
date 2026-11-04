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
  manifest: '/manifest.json',
}

export const viewport: Viewport = {
  colorScheme: 'light',
  themeColor: '#fafaf9',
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
        {process.env.NODE_ENV === 'production' && <Analytics />}
      </body>
    </html>
  )
}
