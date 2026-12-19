'use client'
import { useState } from 'react'

/**
 * A round's photo. Until it has loaded, a striped placeholder holds its place in the pane's
 * colour; then the photo develops in (fade, slight zoom, un-blur) instead of popping up.
 * `className` sizes the photo, `placeholderClassName` sizes the stand-in (photos have no size
 * before they load). A new `src` starts over: the keyed <img> is new, and React attaches
 * onLoad before setting src, so a cached photo still reports in.
 * `fill`: inside a `.photo-stage`, the photo takes the largest size that fits the stage whole
 * (contain, never cropped), also past its natural size, and the img box stays the photo's box.
 */
export function GamePhoto({ src, alt, className = '', placeholderClassName = '', fill = false }: {
  src: string
  alt: string
  className?: string
  placeholderClassName?: string
  fill?: boolean
}) {
  const [loaded, setLoaded] = useState<{ src: string; ratio: number } | null>(null)
  const ready = loaded?.src === src
  const ratio = ready ? loaded.ratio : 0
  return (
    <>
      {!ready && <span aria-hidden="true" className={`photo-wait ${placeholderClassName}`} />}
      {/* eslint-disable-next-line @next/next/no-img-element -- storage URLs, sized by the pane */}
      <img
        key={src}
        src={src}
        alt={alt}
        decoding="async"
        onLoad={(e) => setLoaded({ src, ratio: e.currentTarget.naturalWidth / (e.currentTarget.naturalHeight || 1) })}
        onError={() => setLoaded({ src, ratio: 0 })}
        className={ready ? `photo-in ${className}` : 'photo-loading'}
        style={fill && ratio > 0 ? { aspectRatio: ratio, width: `min(100cqw, ${ratio} * 100cqh)`, height: 'auto', maxWidth: 'none', maxHeight: 'none' } : undefined}
      />
    </>
  )
}
