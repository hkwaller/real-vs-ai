'use client'
import { useSyncExternalStore } from 'react'
import { onRematchHold, rematchHeld } from '@/lib/playam-host'

/**
 * True on the host's phone in Playam for the few seconds after the final results in which Playam checks the
 * finished room for its end-of-game ad and history; a rematch would clear it. Always false in a browser.
 */
export const useRematchHeld = () => useSyncExternalStore(onRematchHold, rematchHeld, () => false)
