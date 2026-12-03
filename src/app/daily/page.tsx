import { ClientOnly } from "@/app/ClientOnly"
import { Suspense } from 'react'
import DailyChallenge from '@/views/DailyChallenge'
import { seoMetadata } from '@/components/Seo'
export const metadata = seoMetadata({ title: 'Daily Challenge - Real or AI', description: 'Play a fresh Real-or-AI challenge each day. Compare photographs, spot the AI-generated image and build your streak.', path: '/daily', noindex: true })
export default function Page() { return <ClientOnly><Suspense><DailyChallenge /></Suspense></ClientOnly> }
