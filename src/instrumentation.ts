import * as Sentry from '@sentry/nextjs'

// Server render and route errors to Sentry. On Cloudflare the client comes from worker.ts (withSentry);
// under `next dev` there is none, so this does nothing.
export const onRequestError = Sentry.captureRequestError
