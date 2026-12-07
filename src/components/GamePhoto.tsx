'use client'
import { useState } from 'react'

/**
 * A round's photo. Until it has loaded, a striped placeholder holds its place in the pane's
 * colour; then the photo develops in (fade, slight zoom, un-blur) instead of popping up.
 * `className` sizes the photo, `placeholderClassName` sizes the stand-in (photos have no size
 * before they load). A new `src` starts over: the keyed <img> is new, and React attaches
 * onLoad before setting src, so a cached photo still reports in.
 */
export function GamePhoto({ src, alt, className = '', placeholderClassName = '' }: {
  src: string
  alt: string
  className?: string
  placeholderClassName?: string
}) {
  const [loaded, setLoaded] = useState<string | null>(null)
  const ready = loaded === src
  return (
    <>
      {!ready && <span aria-hidden="true" className={`photo-wait ${placeholderClassName}`} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- storage URLs, sized by the pane */}
      <img
        key={src}
        src={src}
        alt={alt}
        decoding="async"
        onLoad={() => setLoaded(src)}
        onError={() => setLoaded(src)}
        className={ready ? `photo-in ${className}` : 'photo-loading'}
      />
    </>
  )
}
