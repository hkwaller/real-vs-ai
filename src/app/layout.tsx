import type { Metadata, Viewport } from 'next'
import type { ReactNode } from 'react'
import '../index.css'
import { Providers } from './providers'
import { PlayamAnalytics } from '@/lib/playam-analytics'
import { DEFAULT_DESCRIPTION, SITE_NAME, SITE_URL } from '@/components/Seo'

export const viewport: Viewport = { width: 'device-width', initialScale: 1, viewportFit: 'cover', themeColor: '#FF5A1F' }

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: SITE_NAME,
  description: DEFAULT_DESCRIPTION,
  applicationName: SITE_NAME,
  icons: { icon: '/favicon.svg', apple: '/apple-touch-icon.png' },
  manifest: '/manifest.webmanifest',
  // Proves to dledex.com (a directory of daily games) that we own this site, so the listing shows as verified.
  verification: {
    other: { 'dledex-verification': 'dledex-site-02d45355976f7731be4b4d34' },
  },
}

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* Inside the Playam app: keep game chrome clear of the app's floating menu tile (index.css). */}
        <script dangerouslySetInnerHTML={{ __html: "if(window.PlayamHost)document.documentElement.classList.add('playam-host')" }} />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        {/* eslint-disable-next-line @next/next/no-page-custom-font */}
        <link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&display=swap" rel="stylesheet" />
      </head>
      <body>
        <Providers>{children}</Providers>
        {/* Umami (analytics.playam.app): production host only, never on the TV or a framed screen. */}
        <PlayamAnalytics game="real-vs-ai" />
      </body>
    </html>
  )
}
