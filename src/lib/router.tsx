'use client'
/**
 * The few react-router calls the pages used, on top of next/navigation, so the
 * Vite pages moved to Next.js unchanged. Navigation state (`navigate(to, { state })`)
 * is kept in sessionStorage per path, so it survives a reload like history.state did.
 */
import NextLink from 'next/link'
import { useParams as useNextParams, usePathname, useRouter, useSearchParams as useNextSearchParams } from 'next/navigation'
import { useCallback, useEffect, useMemo, type ComponentProps } from 'react'

const STATE_KEY = 'rvai_nav_state:'

function saveState(to: string, state: unknown) {
  try {
    const path = to.split('?')[0]
    if (state === undefined) sessionStorage.removeItem(STATE_KEY + path)
    else sessionStorage.setItem(STATE_KEY + path, JSON.stringify(state))
  } catch {
    /* Storage blocked: the state is a convenience only. */
  }
}

function readState(path: string): unknown {
  try {
    const raw = sessionStorage.getItem(STATE_KEY + path)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

export type NavigateOptions = { replace?: boolean; state?: unknown }

export function useNavigate() {
  const router = useRouter()
  return useCallback(
    (to: string, options: NavigateOptions = {}) => {
      saveState(to, options.state)
      if (options.replace) router.replace(to)
      else router.push(to)
    },
    [router],
  )
}

export function useParams<T extends Record<string, string | undefined> = Record<string, string | undefined>>(): T {
  return (useNextParams() ?? {}) as T
}

export function useSearchParams(): [URLSearchParams] {
  const params = useNextSearchParams()
  return [useMemo(() => new URLSearchParams(params?.toString() ?? ''), [params])]
}

export function useLocation() {
  const pathname = usePathname() ?? '/'
  const params = useNextSearchParams()
  const search = params && params.toString() ? `?${params.toString()}` : ''
  const state = typeof window === 'undefined' ? null : readState(pathname)
  return { pathname, search, state }
}

export function Link({ to, ...props }: Omit<ComponentProps<typeof NextLink>, 'href'> & { to: string }) {
  return <NextLink href={to} {...props} />
}

export function Navigate({ to, replace }: { to: string; replace?: boolean }) {
  const navigate = useNavigate()
  useEffect(() => navigate(to, { replace }), [navigate, to, replace])
  return null
}
