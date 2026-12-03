/** @type {import('next').NextConfig} */
const nextConfig = {
  allowedDevOrigins: ['127.0.0.1'],
  // PostHog reverse proxy (src/lib/analytics.ts).
  skipTrailingSlashRedirect: true,
  async rewrites() {
    return [
      { source: '/ingest/static/:path*', destination: 'https://eu-assets.i.posthog.com/static/:path*' },
      { source: '/ingest/:path*', destination: 'https://eu.i.posthog.com/:path*' },
    ]
  },
  // The old realvsai.buzz domains now point here (custom domains on the site Worker).
  async redirects() {
    return ['realvsai.buzz', 'www.realvsai.buzz', 'real-vs-ai.buzz', 'www.real-vs-ai.buzz', 'real-vs-ai.playam.app'].map((value) => ({
      source: '/:path*',
      has: [{ type: 'host', value }],
      destination: 'https://realvsai.playam.app/:path*',
      permanent: true,
    }))
  },
}

export default nextConfig
