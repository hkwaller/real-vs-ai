import { questionsRoute, type QuestionReport } from '../../../../lib/playam-questions'
import { readRoomState } from '../../../../lib/partyState'
import { PLAYAM_GAME_ID, platformRequest } from '../../../../lib/playamServer'
import { ROOM_CODE } from '../../../../lib/playam-room-code'

// Playam question quality (playam/docs/ANALYTICS.md): the host's client names a finished room, this reads the
// room's own per-pair counts on the server and forwards them to the Playam platform with PLAYAM_GAME_SECRET.
export const POST = questionsRoute(PLAYAM_GAME_ID, async (room, gameSession) => {
  const state = await readRoomState<{ gameSession?: string | null; questions?: QuestionReport | null }>(room)
  if (!state?.gameSession || state.gameSession !== gameSession) return null
  return state.questions ?? null
}, platformRequest, ROOM_CODE)
