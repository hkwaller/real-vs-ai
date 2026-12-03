import { ClientOnly } from "@/app/ClientOnly"
import { Suspense } from 'react'
import Lobby from '@/views/Lobby'
export const metadata = { robots: { index: false, follow: false } }
export default function Page() { return <ClientOnly><Suspense><Lobby /></Suspense></ClientOnly> }
