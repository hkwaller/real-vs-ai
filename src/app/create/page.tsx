import { HostRoute } from '@/components/HostGate'
import { ClientOnly } from "@/app/ClientOnly"
import CreateGame from '@/views/CreateGame'
import { seoMetadata } from '@/components/Seo'
export const metadata = seoMetadata({ title: 'Create a game - Real vs AI', path: '/create', noindex: true })
export default function Page() { return <ClientOnly><HostRoute><CreateGame /></HostRoute></ClientOnly> }
