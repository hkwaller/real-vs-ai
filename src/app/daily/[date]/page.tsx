import { ClientOnly } from "@/app/ClientOnly"
import { Suspense } from 'react'
import DailyChallenge from '@/views/DailyChallenge'
export const metadata = { robots: { index: false, follow: false } }
export default function Page() { return <ClientOnly><Suspense><DailyChallenge /></Suspense></ClientOnly> }
