import handler from '@/server/api/webhooks/stripe.js'
import { nodeRoute } from '@/server/nodeRoute'

export const dynamic = 'force-dynamic'
// Raw body: a parsed body breaks Stripe's signature check.
export const POST = nodeRoute(handler, { raw: true })
