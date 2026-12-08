import React from 'react'
import { cn } from '@/lib/utils'
import { UNSPLASH_HOME, type PhotoCredit } from '@/lib/photoCredit'
import { Check, X } from 'lucide-react'

/** The wordmark: plain wide type, no logo mark. */
export const Wordmark: React.FC<{ className?: string }> = ({ className }) => (
  <span className={cn('type-display tracking-normal text-[22px] leading-none whitespace-nowrap', className)}>
    Real vs AI
  </span>
)

type NameBlockTone = 'paper' | 'blue' | 'ink'

const toneClass: Record<NameBlockTone, string> = {
  paper: 'bg-paper text-ink',
  blue: 'bg-side-b text-paper',
  ink: 'bg-ink text-paper',
}

/** How a player appears everywhere: their name in a flat block. No avatars. */
export const NameBlock: React.FC<{
  name: string
  tone?: NameBlockTone
  small?: boolean
  tag?: string
  className?: string
}> = ({ name, tone = 'paper', small = false, tag, className }) => (
  <span
    className={cn(
      'type-name inline-flex items-center gap-3 leading-none max-w-full',
      small ? 'h-[46px] px-3.5 text-[20px]' : 'h-16 px-[22px] text-[26px]',
      toneClass[tone],
      className,
    )}
  >
    <span className="truncate">{name}</span>
    {tag && (
      <span className="type-label shrink-0 bg-side-a text-ink px-2 py-1 text-[13px] tracking-[0.06em]">
        {tag}
      </span>
    )}
  </span>
)

/** Forward arrow used on buttons that move the game on. */
export const ArrowRight: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={3}
    strokeLinecap="square"
    aria-hidden="true"
    className={cn('size-[1.1em]', className)}
  >
    <path d="M4 12h15" />
    <path d="M13 6l6 6-6 6" />
  </svg>
)

/** Reload arrow for Play again and Swap pair. */
export const ReplayIcon: React.FC<{ className?: string }> = ({ className }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={3}
    strokeLinecap="square"
    aria-hidden="true"
    className={cn('size-[1.1em]', className)}
  >
    <path d="M3 12a9 9 0 0 1 15.5-6.2L21 8" />
    <path d="M21 3v5h-5" />
    <path d="M21 12a9 9 0 0 1-15.5 6.2L3 16" />
    <path d="M3 21v-5h5" />
  </svg>
)

/** The emoji field still exists in presence and storage; new players get this. */
export const NO_EMOJI = ''

/** "Photo by … on Unsplash", for the real photo of an Unsplash pair. Show it only after the reveal. */
export const PhotoCreditLine: React.FC<{ credit?: PhotoCredit | null; className?: string }> = ({ credit, className }) => {
  if (!credit) return null
  return (
    <p className={cn('text-[13px] font-medium leading-snug', className)}>
      Photo by{' '}
      <a className="underline underline-offset-2" href={credit.url} target="_blank" rel="noreferrer">
        {credit.name}
      </a>{' '}
      on{' '}
      <a className="underline underline-offset-2" href={UNSPLASH_HOME} target="_blank" rel="noreferrer">
        Unsplash
      </a>
    </p>
  )
}

/**
 * The verdict stamped on a revealed photo: an ink block with a tick on the real one, a paper
 * block with a cross on the AI one. Pair it with `reveal-real` / `reveal-fake` on the photo.
 */
export const RevealStamp: React.FC<{ real: boolean; size?: 'md' | 'lg'; className?: string }> = ({
  real,
  size = 'md',
  className,
}) => {
  const Icon = real ? Check : X
  return (
    <span
      className={cn(
        'reveal-stamp type-display inline-flex items-center leading-none whitespace-nowrap pointer-events-none',
        size === 'lg'
          ? 'gap-2 px-[clamp(10px,1vw,18px)] py-[clamp(6px,0.7vw,12px)] text-[clamp(18px,2vw,36px)]'
          : 'gap-1.5 px-2.5 py-1.5 text-sm md:text-base',
        real ? 'bg-ink text-paper' : 'bg-paper text-ink border-ink',
        !real && (size === 'lg' ? 'border-[clamp(3px,0.3vw,5px)]' : 'border-[3px]'),
        className,
      )}
    >
      <Icon aria-hidden="true" strokeWidth={3.5} className="size-[1em] shrink-0" />
      {real ? 'Real' : 'AI-made'}
    </span>
  )
}
