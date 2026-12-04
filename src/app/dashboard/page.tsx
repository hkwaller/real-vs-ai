import { ClientOnly } from "@/app/ClientOnly"
import Dashboard from '@/views/Dashboard'
export const metadata = { title: 'Dashboard - Real vs AI', robots: { index: false, follow: false } }
export default function Page() { return <ClientOnly><Dashboard /></ClientOnly> }
