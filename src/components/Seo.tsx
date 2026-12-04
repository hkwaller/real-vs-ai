import type { Metadata } from 'next'

/**
 * Per-route document metadata. Each route file in src/app exports
 * `metadata = seoMetadata({...})`; Next renders it into the server HTML.
 * The <Seo> component the Vite pages rendered is now a no-op kept so the
 * pages did not have to change.
 */

export const SITE_URL = 'https://realvsai.playam.app'
export const SITE_NAME = 'Real vs AI'
export const DEFAULT_DESCRIPTION =
  'Two photos, one is real and one is AI-generated. You get 15 seconds to spot the fake. Free multiplayer party game plus a new daily challenge - no account needed to play.'
const DEFAULT_IMAGE = `${SITE_URL}/og-image.png`

export interface SeoProps {
  /** Full <title>. Include the brand, e.g. "Daily Challenge - Real vs AI". */
  title: string
  description?: string
  /** Route path for canonical/og:url, e.g. "/daily". Defaults to "/". */
  path?: string
  /** Absolute URL or root-relative path to a 1200x630 image. */
  image?: string
  /** Keep the page out of search results (gated / dynamic pages). */
  noindex?: boolean
  type?: 'website' | 'article'
}

export function seoMetadata({
  title,
  description = DEFAULT_DESCRIPTION,
  path = '/',
  image = DEFAULT_IMAGE,
  noindex = false,
  type = 'website',
}: SeoProps): Metadata {
  const url = `${SITE_URL}${path}`
  const img = image.startsWith('http') ? image : `${SITE_URL}${image}`
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    robots: noindex ? { index: false, follow: false } : undefined,
    openGraph: { type, siteName: SITE_NAME, title, description, url, images: [{ url: img, width: 1200, height: 630, alt: title }] },
    twitter: { card: 'summary_large_image', title, description, images: [img] },
  }
}

export default function Seo(_props: SeoProps) {
  return null
}
