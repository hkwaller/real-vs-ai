/**
 * Draws the social card and app icons into /public in the split duel design
 * (A orange with ink type, B blue with white type, a black VS block, Archivo 900 wide).
 *
 *  - og-image.png         1200x630  (Open Graph / Twitter card)
 *  - apple-touch-icon.png 180x180
 *  - icon-192.png         192x192   (web manifest)
 *  - icon-512.png         512x512   (web manifest)
 *  - favicon.svg          (written as is, no browser needed)
 *
 * Run with: node scripts/generate-og.mjs
 * Needs the network for the Archivo font. Puppeteer uses its own Chrome unless
 * PUPPETEER_EXECUTABLE_PATH points at another one.
 */
import puppeteer from 'puppeteer'
import { writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const PUBLIC = join(__dirname, '..', 'public')

// Tokens from src/index.css
const A = '#FF5A1F'
const B = '#1238FF'
const INK = '#0E0E0E'
const PAPER = '#FFFFFF'

const head = `
  <link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&display=swap" rel="stylesheet">
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body { font-family: 'Archivo', 'Arial Black', sans-serif; }
    .display { font-weight: 900; font-stretch: 125%; letter-spacing: -0.03em; text-transform: uppercase; line-height: 0.9; }
    .label { font-weight: 700; font-stretch: 110%; letter-spacing: 0.02em; text-transform: uppercase; }
  </style>
`

/** The same mountain lake twice. B is the generated one: a second sun and a reflection that does not match. */
const photo = (edited) => `
  <svg viewBox="0 0 100 100" width="100%" height="100%" preserveAspectRatio="none" style="display:block">
    <defs><linearGradient id="sky${edited ? 'b' : 'a'}" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8EC5FF"/><stop offset="1" stop-color="#FFE2C4"/></linearGradient></defs>
    <rect width="100" height="60" fill="url(#sky${edited ? 'b' : 'a'})"/>
    <circle cx="70" cy="20" r="8" fill="#FFF3B0"/>
    ${edited ? '<circle cx="25" cy="24" r="5.5" fill="#FFF3B0"/>' : ''}
    <polygon points="0,60 30,26 50,42 72,22 100,60" fill="#3E5A6B"/>
    <rect y="60" width="100" height="40" fill="#2F6F8F"/>
    <polygon points="0,60 ${edited ? 42 : 30},80.4 50,70.8 72,82.8 100,60" fill="#3E5A6B" fill-opacity="0.45"/>
  </svg>
`

const framed = (side, size, tilt) => {
  const isA = side === 'A'
  return `
    <div style="position:relative;width:${size}px;height:${size}px;border:${Math.round(size / 40)}px solid ${INK};transform:rotate(${tilt}deg);background:${INK}">
      ${photo(!isA)}
      <div class="display" style="position:absolute;top:0;left:0;width:${size * 0.2}px;height:${size * 0.2}px;
        display:flex;align-items:center;justify-content:center;font-size:${size * 0.12}px;
        background:${isA ? INK : PAPER};color:${isA ? A : B}">${side}</div>
    </div>
  `
}

const ogHtml = `<!doctype html><html><head>${head}</head><body>
  <div style="width:1200px;height:630px;display:flex;position:relative;overflow:hidden">
    <section style="flex:1;background:${A};color:${INK};display:flex;flex-direction:column;align-items:flex-end;padding:56px 64px 0 48px;gap:40px">
      <div class="display" style="font-size:132px">Real</div>
      ${framed('A', 300, -3)}
    </section>
    <section style="flex:1;background:${B};color:${PAPER};display:flex;flex-direction:column;align-items:flex-start;padding:56px 48px 0 64px;gap:40px">
      <div class="display" style="font-size:132px">AI</div>
      ${framed('B', 300, 3)}
    </section>
    <div class="display" style="position:absolute;left:50%;top:86px;transform:translateX(-50%);width:120px;height:120px;
      background:${INK};color:${PAPER};display:flex;align-items:center;justify-content:center;font-size:52px">VS</div>
    <div class="label" style="position:absolute;left:0;right:0;bottom:0;height:64px;background:${INK};color:${PAPER};
      display:flex;align-items:center;justify-content:space-between;padding:0 48px;font-size:24px">
      <span>Spot the fake. Beat your friends.</span><span>realvsai.playam.app</span>
    </div>
  </div>
</body></html>`

// The icon: the two sides and the VS block, nothing else (it has to read at 16px).
const iconSvg = (size) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="${size}" height="${size}">
  <rect width="32" height="64" fill="${A}"/>
  <rect x="32" width="32" height="64" fill="${B}"/>
  <rect x="14" y="20" width="36" height="24" fill="${INK}"/>
  <text x="32" y="32.5" font-family="'Archivo', 'Arial Black', sans-serif" font-size="17" font-weight="900" font-stretch="125%"
    fill="${PAPER}" text-anchor="middle" dominant-baseline="central">VS</text>
</svg>
`

const iconHtml = (size) => `<!doctype html><html><head>${head}</head><body>${iconSvg(size)}</body></html>`

async function render(browser, html, width, height, file) {
  const page = await browser.newPage()
  await page.setViewport({ width, height, deviceScaleFactor: 1 })
  await page.setContent(html, { waitUntil: 'networkidle0' })
  await page.evaluate(() => document.fonts.ready)
  await page.screenshot({ path: join(PUBLIC, file), clip: { x: 0, y: 0, width, height } })
  await page.close()
  console.log(`wrote public/${file}`)
}

writeFileSync(join(PUBLIC, 'favicon.svg'), iconSvg(64))
console.log('wrote public/favicon.svg')

const browser = await puppeteer.launch({ args: ['--no-sandbox'] })
try {
  await render(browser, ogHtml, 1200, 630, 'og-image.png')
  for (const [size, file] of [[180, 'apple-touch-icon.png'], [192, 'icon-192.png'], [512, 'icon-512.png']]) {
    await render(browser, iconHtml(size), size, size, file)
  }
} finally {
  await browser.close()
}
