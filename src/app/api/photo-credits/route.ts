import handler from '@/server/api/photo-credits.js'
import { nodeRoute } from '@/server/nodeRoute'

export const dynamic = 'force-dynamic'
const route = nodeRoute(handler)
export { route as GET }
