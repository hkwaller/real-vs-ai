'use client'

import * as Sentry from '@sentry/nextjs'
import { useEffect } from 'react'

// Last-resort screen when the root layout itself fails to render. Reports the error to Sentry
// (lib/playam-sentry.ts) and offers a reload. It replaces the layout, so it brings its own html/body.
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  useEffect(() => {
    Sentry.captureException(error)
  }, [error])

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: '100dvh',
          display: 'grid',
          placeItems: 'center',
          background: '#111',
          color: '#fff',
          fontFamily: 'system-ui, sans-serif',
          textAlign: 'center',
          padding: 24,
        }}
      >
        <div>
          <h1 style={{ fontSize: 28, fontWeight: 800, margin: '0 0 8px' }}>Something went wrong</h1>
          <p style={{ margin: '0 0 20px', opacity: 0.8 }}>Reload the page to get back in the game.</p>
          <button
            type="button"
            onClick={() => location.reload()}
            style={{
              background: '#fff',
              color: '#111',
              border: 0,
              borderRadius: 999,
              padding: '12px 24px',
              fontSize: 16,
              fontWeight: 700,
              cursor: 'pointer',
            }}
          >
            Reload
          </button>
        </div>
      </body>
    </html>
  )
}
