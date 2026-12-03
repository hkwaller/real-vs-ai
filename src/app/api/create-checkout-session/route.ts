import handler from '@/server/api/create-checkout-session.js'
import { nodeRoute } from '@/server/nodeRoute'

export const dynamic = 'force-dynamic'
const route = nodeRoute(handler)
export { route as GET, route as POST, route as PUT, route as PATCH, route as DELETE }
