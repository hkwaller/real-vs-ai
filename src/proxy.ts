import type { NextFetchEvent, NextRequest } from 'next/server'
import { NextResponse } from 'next/server'
import { clerkMiddleware, createRouteMatcher } from '@clerk/nextjs/server'

// Signed-in pages. Everything else (playing, joining, daily, the API, which checks
// its own bearer tokens) never needs a Clerk handshake.
const isProtected = createRouteMatcher(['/dashboard(.*)', '/admin(.*)'])
const needsClerk = createRouteMatcher(['/dashboard(.*)', '/admin(.*)', '/sign-in(.*)', '/sign-up(.*)', '/create'])

const clerkProxy = clerkMiddleware(async (auth, req) => {
  if (isProtected(req)) await auth.protect()
})

export default function proxy(request: NextRequest, event: NextFetchEvent) {
  if (!needsClerk(request)) return NextResponse.next()
  return clerkProxy(request, event)
}

export const config = {
  matcher: ['/((?!_next|ingest|api/|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest|txt|xml)).*)'],
}
