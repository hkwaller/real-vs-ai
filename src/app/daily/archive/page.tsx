import { ClientOnly } from "@/app/ClientOnly"
import DailyChallengeArchive from '@/views/DailyChallengeArchive'
import { seoMetadata } from '@/components/Seo'
export const metadata = seoMetadata({ title: 'Daily Challenge Archive - Real or AI', description: 'Browse and replay past Real-or-AI daily challenges. Practise spotting AI-generated photos.', path: '/daily/archive', noindex: true })
export default function Page() { return <ClientOnly><DailyChallengeArchive /></ClientOnly> }
