import { expect, it } from 'vitest'
import { signRoomTicket, verifyRoomTicket } from '../lib/roomTicket'
import { claimRoom, refuseUnclaimed, releaseAt } from '../lib/roomLifecycle'
import { ROOM_FINISHED_MS, ROOM_IDLE_MS } from '../lib/playam-room-code'

it('carries the Playam account for players and never for displays', async () => {
  const player = await signRoomTicket({ room: 'KXQT', id: 'g_1', account: 'user_1' }, 's')
  expect(await verifyRoomTicket(player, 'KXQT', 's')).toEqual({ id: 'g_1', account: 'user_1' })
  const display = await signRoomTicket({ room: 'KXQT', id: 'display_1', role: 'display', account: 'user_1' }, 's')
  expect(await verifyRoomTicket(display, 'KXQT', 's')).toEqual({ id: 'display_1', role: 'display' })
  expect(await verifyRoomTicket(player, 'BCDF', 's')).toBeNull()
  expect(await verifyRoomTicket(player, 'KXQT', 'other')).toBeNull()
})

function memory() {
  const data = new Map<string, unknown>()
  let alarm = 0
  return {
    data,
    alarm: () => alarm,
    get: async <T,>(k: string) => data.get(k) as T | undefined,
    put: async <T,>(k: string, v: T) => void data.set(k, v),
    setAlarm: async (t: number) => void (alarm = t),
  }
}

it('claims a code once (201, then 409), refuses sockets to unclaimed codes, and releases after the game', async () => {
  const storage = memory()
  const socket = new Request('https://x/parties/room/KXQT', { headers: { Upgrade: 'websocket' } })
  expect((await refuseUnclaimed(storage, socket))?.status).toBe(404)
  expect((await claimRoom(storage, 'KXQT', 100)).status).toBe(201)
  expect(storage.alarm()).toBe(100 + ROOM_IDLE_MS)
  expect((await claimRoom(storage, 'KXQT', 200)).status).toBe(409)
  expect(await refuseUnclaimed(storage, socket)).toBeNull()
  expect((await claimRoom(storage, 'AEIO', 200)).status).toBe(404)
  expect(releaseAt({ status: 'finished', endedAt: 1000 }, 2000)).toBe(1000 + ROOM_FINISHED_MS)
  expect(releaseAt({ status: 'waiting', endedAt: 1000 }, 2000)).toBe(2000 + ROOM_IDLE_MS)
})
