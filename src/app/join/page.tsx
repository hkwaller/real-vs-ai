import { ClientOnly } from "@/app/ClientOnly"
import { Suspense } from 'react'
import JoinGame from '@/views/JoinGame'
import { seoMetadata } from '@/components/Seo'
export const metadata = seoMetadata({ title: 'Join a game - Real vs AI', path: '/join', noindex: true })
export default function Page() { return <ClientOnly><Suspense><JoinGame /></Suspense></ClientOnly> }
