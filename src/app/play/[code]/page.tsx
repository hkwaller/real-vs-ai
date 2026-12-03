import { ClientOnly } from "@/app/ClientOnly"
import { Suspense } from 'react'
import PlayerGame from '@/views/PlayerGame'
export const metadata = { robots: { index: false, follow: false } }
export default function Page() { return <ClientOnly><Suspense><PlayerGame /></Suspense></ClientOnly> }
