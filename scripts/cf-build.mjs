// Cloudflare (OpenNext) build for one environment: `npm run cf:build -- <production>`.
// Loads the committed public values from cloudflare/build.<env>.env (they are inlined into the
// client bundle at build time), then runs `opennextjs-cloudflare build`. Runtime secrets are not
// involved: they live on the Worker. Vercel never runs this script.
import { spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'

const root = fileURLToPath(new URL('../', import.meta.url))
const env = process.argv[2] || 'production'
const file = new URL(`../cloudflare/build.${env}.env`, import.meta.url)
if (!/^[a-z0-9-]+$/.test(env) || !existsSync(file)) {
  console.error(`No cloudflare/build.${env}.env. Usage: npm run cf:build -- <production>`)
  process.exit(1)
}

// OpenNext copies .env files into the server bundle, so a developer's local secrets would be
// deployed with the Worker. Refuse to build next to them (CI and worktrees have none).
const local = ['.env', '.env.local', '.env.production', '.env.production.local'].filter(f => existsSync(new URL(`../${f}`, import.meta.url)))
if (local.length && process.env.CF_BUILD_ALLOW_DOTENV !== '1') {
  console.error(`Refusing to build: ${local.join(', ')} would be bundled into the Worker. Build from a clean worktree or CI.`)
  process.exit(1)
}

const values = {}
for (const line of readFileSync(file, 'utf8').split('\n')) {
  const m = line.match(/^\s*([A-Z0-9_]+)=(.*)$/)
  if (!m) continue
  if (!m[1].startsWith('NEXT_PUBLIC_')) {
    console.error(`cloudflare/build.${env}.env may only hold NEXT_PUBLIC_* values, found ${m[1]}`)
    process.exit(1)
  }
  values[m[1]] = m[2].trim()
}

console.log(`Cloudflare build "${env}": ${Object.keys(values).join(', ')}`)
// The landing page's picture count, taken from the live image set on every build.
spawnSync('node', ['scripts/count-pictures.mjs'], { cwd: root, stdio: 'inherit', env: { ...process.env, ...values } })
const result = spawnSync('npx', ['opennextjs-cloudflare', 'build'], { cwd: root, stdio: 'inherit', env: { ...process.env, ...values } })
process.exit(result.status ?? 1)
