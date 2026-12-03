import PublicLegal from '@/views/PublicLegal'
import { seoMetadata } from '@/components/Seo'
export const metadata = seoMetadata({ title: 'Terms - Real vs AI', description: 'Terms for playing Real vs AI.', path: '/terms' })
export default function Page() { return <PublicLegal path="/terms" /> }
