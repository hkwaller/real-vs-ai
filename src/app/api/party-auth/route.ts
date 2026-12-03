import handler from '@/server/api/party-auth.js'
import { nodeRoute } from '@/server/nodeRoute'

export const dynamic = 'force-dynamic'
const route = nodeRoute(handler)
export { route as GET, route as POST, route as PUT, route as PATCH, route as DELETE }
