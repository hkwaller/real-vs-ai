# Real or AI realtime rooms

Multiplayer runs on PartyServer on Cloudflare Workers, the same setup as our other games: one hibernating SQLite Durable Object per room code. The room rules live in `src/lib/partyRoom.ts` and are shared by the Worker and the browser. The Worker validates and applies every action, computes scores from its own clock, saves the room and sends every socket its view of it (`src/lib/roomView.ts`).

## Codes and lifetime

Codes are the shared Playam four consonants (`KXQT`, playam `docs/ROOM_CODES.md`). The site mints one with `POST /api/rooms`, and the room claims it atomically (`POST /parties/room/<CODE>` with `Authorization: Bearer PARTY_SECRET`: 201, or 409 while live). Sockets and tickets for unclaimed codes get 404. A room releases its code an hour after the game finishes, or after 24 hours idle.

## What a socket sees

The full state never leaves the Worker. Round ids become HMACs, and only the current round has pictures, as sealed `/api/pair-image/<token>` URLs already placed on their A and B sides, so no URL says `/real/` or `/ai/`. Which side was real arrives with the reveal. In "votes after the round" mode, other people's choices stay hidden until then.

## Playam

- **Host phone:** `/playam` claims a room and opens `/host/<CODE>`, which hosts it (the same `useHostDriver` as the web big screen) and lets the host play. `open` with `playam: true` makes every phone show the pair, since a TV is optional.
- **TV:** `/playam/tv/<CODE>` (no query) connects with a signed display ticket from `/api/playam/display`. Display sockets get a `rvai-display-v1` message with `readOnly: true`, never count as players or host, and any message from them gets `READ_ONLY`. `/health` reports `displayProtocol`.
- **Ads and history:** the Worker sets a new `gameSession` on every `start`. Tickets carry the host's Playam `account` (from `/api/playam/session`), stored outside the broadcast state. `GET /parties/room/<CODE>` with `x-party-secret` returns `{gameSession, completed, hostAccount, summary}` for `/api/playam/room-policy` and `/api/playam/game-summary`.

## How a device gets in

- Each device keeps a secret guest key in localStorage. The host screen has one (`rvai_host_key`), and each join creates a new one, stored with the player's name under `rvai_player_<pid>`.
- Before every (re)connect, the client posts `{ room, key }` to `/api/party-auth` (`api/party-auth.js`). The route returns a one-hour HMAC ticket for `g_<hash of key>`.
- The Worker checks the ticket (`party/roomTicket.js`) before the socket reaches the room. Nobody needs an account.
- The screen that opens the lobby becomes `hostId`. While that screen is online, another screen gets "This code is already in a game". Once it goes offline, a new screen that opens the code starts a clean room.

## Local development

1. Generate a secret with `openssl rand -hex 32`. Put the same `PARTY_SECRET` in `.env.local` and `party/.dev.vars`. Git ignores both files.
2. Set `NEXT_PUBLIC_PARTY_HOST=localhost:2221` in `.env.local`.
3. Run `npm run both` (site on 3321, Worker on 2221).
4. Open the lobby in one tab and join from another. Play a full game, reload both mid-round, try the boss controls and the kick.

## Validation

```sh
npm run typecheck
npm run party:check
npm run build
npx wrangler deploy --dry-run --config party/wrangler.jsonc --outdir /tmp/real-vs-ai-party-bundle
```

## Deployment

1. Deploy the Worker with `npm run party:deploy` on the Playam Cloudflare account. It is named `real-vs-ai-party`.
2. Run `npx wrangler secret put PARTY_SECRET --config party/wrangler.jsonc` and enter a new secret.
3. The site is the `real-vs-ai-web` Worker (Next.js through OpenNext, `wrangler.jsonc`) on `realvsai.playam.app`. Pushing to `main` runs `.github/workflows/cloudflare.yml`: tests, the room Worker, then the site. Secrets for both Workers come from `playam/scripts/sync-secrets.mjs`.

The room Worker goes live before the site, so keep Worker changes compatible with clients and rooms that are already running.
