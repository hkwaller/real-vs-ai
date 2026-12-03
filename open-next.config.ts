// OpenNext for Cloudflare. The site has no ISR/revalidate, so prerendered pages are read
// straight from the Worker's static assets; no KV/R2 cache is needed.
import { defineCloudflareConfig } from '@opennextjs/cloudflare'
import staticAssetsIncrementalCache from '@opennextjs/cloudflare/overrides/incremental-cache/static-assets-incremental-cache'

export default defineCloudflareConfig({
  incrementalCache: staticAssetsIncrementalCache,
  enableCacheInterception: true,
})
