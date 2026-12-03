import PublicLegal from '@/views/PublicLegal'
import { seoMetadata } from '@/components/Seo'
export const metadata = seoMetadata({ title: 'Privacy - Real vs AI', description: 'How Real vs AI handles your information.', path: '/privacy' })
export default function Page() { return <PublicLegal path="/privacy" /> }
