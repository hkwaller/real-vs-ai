'use client'
import { useSyncExternalStore, type ReactNode } from 'react'

const subscribe = () => () => {}

/**
 * Renders its children in the browser only. The game screens came from a Vite SPA
 * and read localStorage, window and the room socket while rendering.
 */
export function ClientOnly({ children }: { children: ReactNode }) {
  const mounted = useSyncExternalStore(subscribe, () => true, () => false)
  return mounted ? <>{children}</> : null
}
