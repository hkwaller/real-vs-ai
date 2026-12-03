# Real vs AI

Two photos, one real and one AI-generated: spot the fake. A party game (a big screen plus phones) and a daily challenge, at https://realvsai.playam.app, and one of the games in the Playam app.

- **Site:** Next.js (App Router, `src/app`) on Cloudflare Workers through OpenNext, Worker `real-vs-ai-web` (`wrangler.jsonc`). The screens in `src/views` came from the earlier Vite app and render client-side.
- **Rooms:** PartyServer Worker `real-vs-ai-party`, see [party/README.md](party/README.md).
- **API:** `src/app/api/*` route handlers wrap the Node-style handlers in `src/server/api` (`src/server/nodeRoute.ts`).

## Develop

```sh
npm install
npm run both        # site on http://localhost:3321, room Worker on 2221
npm run typecheck && npm run party:check && npm run build
```

`.env.local` needs the values in `.env.example`, and `party/.dev.vars` the same `PARTY_SECRET`.

## Deploy

Push to `main`. `.github/workflows/cloudflare.yml` deploys the room Worker, then builds (`npm run cf:build`, public values from `cloudflare/build.production.env`) and deploys the site.
