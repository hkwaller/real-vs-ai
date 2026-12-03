import LandingPage from '@/views/LandingPage'
import { seoMetadata } from '@/components/Seo'
export const metadata = seoMetadata({ title: 'Real or AI - Spot the fake. Beat your friends.', path: '/' })
export default function Page() { return <LandingPage /> }
