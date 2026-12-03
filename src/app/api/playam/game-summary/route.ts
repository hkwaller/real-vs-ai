import { gameSummaryRoute, type GameSummary as HelperSummary } from '../../../../lib/playam-room-policy'
import { readRoomState } from '../../../../lib/partyState'
import type { GameSummary } from '../../../../lib/playamSummary'
import { PLAYAM_GAME_ID } from '../../../../lib/playamServer'
import { ROOM_CODE } from '../../../../lib/playam-room-code'

// The Worker's copy of the type must stay assignable to the helper's.
const _check = (s: GameSummary): HelperSummary => s
void _check

export const POST = gameSummaryRoute(PLAYAM_GAME_ID, async (room, gameSession) => {
  const state = await readRoomState<{ gameSession?: string | null; summary?: GameSummary | null }>(room)
  if (!state?.gameSession || state.gameSession !== gameSession || !state.summary) return null
  return state.summary
}, ROOM_CODE)
