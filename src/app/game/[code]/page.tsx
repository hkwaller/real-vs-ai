import { ClientOnly } from "@/app/ClientOnly"
import { Suspense } from 'react'
import GameHost from '@/views/GameHost'
export const metadata = { robots: { index: false, follow: false } }
export default function Page() { return <ClientOnly><Suspense><GameHost /></Suspense></ClientOnly> }
