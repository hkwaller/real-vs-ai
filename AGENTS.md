# Real vs AI

When asked to prepare image pairs for the game, follow [the Codex image-pair workflow](docs/image-pair-pipeline.md#prepare-a-batch-in-codex). Use the built-in image generation tool and leave the resulting pairs in the admin review queue.

When asked to refresh existing library pairs, use the [library replacement workflow](docs/image-pair-pipeline.md#refresh-existing-library-pairs-in-codex).

Before suggesting Unsplash searches, read [the search suggestion log](docs/unsplash-search-log.md). Avoid repeats and close rephrasings, and append the new suggestions to the log.

## Room Worker deploys

- Room Worker deploys are deferred (`code_update_strategy` in `party/wrangler.jsonc`, up to 2 h): a live room keeps its old code until it goes quiet. A room can load state saved by the previous version, and old pages can talk to the new Worker, so room protocol and saved-room changes must be additive for one release (new fields get a default, old action shapes stay accepted; remove old shapes in a later deploy). Urgent fixes use the `rooms_immediate` input of `.github/workflows/cloudflare.yml`. See `playam/docs/plans/2026-12-13-deploys-without-losing-games.md`.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
