'use client'
import { ClerkProvider } from '@clerk/nextjs'
import type { ReactNode } from 'react'
import { clerkAppearance } from '@/lib/clerkAppearance'
import '@/lib/analytics'

export function Providers({ children }: { children: ReactNode }) {
  return (
    <ClerkProvider signInUrl="/sign-in" signUpUrl="/sign-in" appearance={clerkAppearance}>
      {children}
    </ClerkProvider>
  )
}
