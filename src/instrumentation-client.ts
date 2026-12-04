import * as Sentry from '@sentry/nextjs'
import { playamSentryBrowser } from './lib/playam-sentry'

// Errors to Sentry: errors only, no personal data, capped per page (lib/playam-sentry.ts). Off while
// NEXT_PUBLIC_SENTRY_DSN is empty, which it is everywhere but the production build.
Sentry.init(playamSentryBrowser('real-vs-ai', process.env.NEXT_PUBLIC_SENTRY_DSN))
