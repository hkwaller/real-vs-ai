import { roomPolicyRoute } from '../../../../lib/playam-room-policy'
import { readRoomState } from '../../../../lib/partyState'
import { PLAYAM_GAME_ID } from '../../../../lib/playamServer'
import { ROOM_CODE } from '../../../../lib/playam-room-code'

export const POST = roomPolicyRoute(PLAYAM_GAME_ID, async (room, gameSession) => {
  const state = await readRoomState<{ gameSession?: string | null; completed?: boolean; hostAccount?: string | null }>(room)
  if (!state?.gameSession || state.gameSession !== gameSession) return null
  return { completed: state.completed === true, hostUserId: state.hostAccount ?? null }
}, ROOM_CODE)
