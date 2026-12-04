// Cloudflare Worker entry for the site: OpenNext's Worker wrapped with Sentry (errors only, no personal
// data; src/lib/playam-sentry.ts). Off while SENTRY_DSN is empty. wrangler.jsonc points `main` here.
// .open-next/worker.js only exists after `npm run cf:build`, so tsconfig.json leaves this file out.
import * as Sentry from '@sentry/nextjs/cloudflare'
// @ts-expect-error built by opennextjs-cloudflare (tsconfig.json leaves this file out)
import handler from './.open-next/worker.js'
import { playamSentryWorker } from './src/lib/playam-sentry'

// @ts-expect-error built by opennextjs-cloudflare (tsconfig.json leaves this file out)
export { DOQueueHandler, DOShardedTagCache, BucketCachePurge } from './.open-next/worker.js'

export default Sentry.withSentry(
  (env: { SENTRY_DSN?: string; SENTRY_ENVIRONMENT?: string }) => playamSentryWorker('real-vs-ai', 'server', env),
  handler,
)
