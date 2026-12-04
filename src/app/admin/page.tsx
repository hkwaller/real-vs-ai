import { ClientOnly } from "@/app/ClientOnly"
import AdminView from '@/views/AdminView'
export const metadata = { title: 'Admin - Real vs AI', robots: { index: false, follow: false } }
export default function Page() { return <ClientOnly><AdminView /></ClientOnly> }
