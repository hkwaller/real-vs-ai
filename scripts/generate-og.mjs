/**
 * Generates the share image and app icons into /public, in the Split duel
 * design (the "Real vs AI" design system artifact): orange A, blue B, ink,
 * Archivo 900 at 125% width, flat and square.
 *
 * Run with:  node scripts/generate-og.mjs
 * (set PUPPETEER_EXECUTABLE_PATH to use an installed Chromium)
 *
 *  - og-image.png         1200x630  (Open Graph / Twitter card)
 *  - apple-touch-icon.png  180x180
 *  - icon-192.png          192x192  (web manifest)
 *  - icon-512.png          512x512  (web manifest, Playam's GameIcon-real-vs-ai)
 *
 * public/favicon.svg is drawn by hand to match the icon.
 */
import puppeteer from 'puppeteer'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'

const __dirname = dirname(fileURLToPath(import.meta.url))
const PUBLIC = join(__dirname, '..', 'public')

// Tokens from tokens.json in the design system.
const SIDE_A = '#FF5A1F'
const SIDE_B = '#1238FF'
const INK = '#0E0E0E'
const PAPER = '#FFFFFF'
const ON_BLUE_MUTED = '#E3E8FF'
const ON_INK_MUTED = '#BDBDBD'

const head = `<meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,400..900&display=block" rel="stylesheet">
<style>
  * { margin: 0; box-sizing: border-box; }
  body { font-family: 'Archivo', Arial, sans-serif; overflow: hidden; }
  .wide { font-weight: 900; font-stretch: 125%; text-transform: uppercase; }
  .label { font-weight: 700; font-stretch: 110%; text-transform: uppercase; letter-spacing: 0.02em; }
</style>`

// The share card: the split, the question across the seam, the VS disc, an ink band.
const ogHtml = `<!doctype html><html><head>${head}</head>
<body style="width:1200px;height:630px;display:flex;flex-direction:column;">
  <div style="flex:1;display:flex;position:relative;">
    <div style="flex:1;background:${SIDE_A};color:${INK};padding:44px 40px 0 48px;display:flex;flex-direction:column;align-items:flex-end;text-align:right;">
      <div class="label" style="font-size:20px;align-self:flex-start;">Real vs AI</div>
      <div class="wide" style="margin-top:auto;margin-bottom:64px;font-size:96px;line-height:0.9;letter-spacing:-0.03em;">Which<br>one's</div>
    </div>
    <div style="flex:1;background:${SIDE_B};color:${PAPER};padding:44px 48px 0 40px;display:flex;flex-direction:column;align-items:flex-start;">
      <div class="label" style="font-size:20px;align-self:flex-end;color:${ON_BLUE_MUTED};">A party game on Playam</div>
      <div class="wide" style="margin-top:auto;margin-bottom:64px;font-size:96px;line-height:0.9;letter-spacing:-0.03em;">Real?</div>
    </div>
    <div style="position:absolute;left:50%;top:52px;transform:translateX(-50%);width:132px;height:132px;border-radius:9999px;
      background:${PAPER};border:8px solid ${INK};display:flex;align-items:center;justify-content:center;">
      <span class="wide" style="font-size:40px;line-height:1;color:${INK};letter-spacing:-0.02em;">VS</span>
    </div>
  </div>
  <div style="height:112px;background:${INK};color:${PAPER};display:flex;align-items:center;justify-content:space-between;padding:0 48px;">
    <div style="font-size:24px;font-weight:600;color:${ON_INK_MUTED};">Two photos. One is AI. Vote from your phone.</div>
    <div class="wide" style="font-size:30px;line-height:1;background:${SIDE_A};color:${INK};padding:22px 26px;">Spot the fake.</div>
  </div>
</body></html>`

// The icon: the split with an ink VS block on the seam.
const iconHtml = (px) => `<!doctype html><html><head>${head}</head>
<body style="width:${px}px;height:${px}px;display:flex;position:relative;">
  <div style="flex:1;background:${SIDE_A};"></div>
  <div style="flex:1;background:${SIDE_B};"></div>
  <div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:${px * 0.5}px;height:${px * 0.36}px;
    background:${INK};display:flex;align-items:center;justify-content:center;">
    <span class="wide" style="font-size:${px * 0.22}px;line-height:1;color:${PAPER};letter-spacing:-0.02em;">VS</span>
  </div>
</body></html>`

async function shoot(page, html, width, height, out) {
  await page.setViewport({ width, height, deviceScaleFactor: 1 })
  await page.setContent(html, { waitUntil: 'load' })
  await page.evaluate(async () => {
    await document.fonts.load('900 40px Archivo')
    await document.fonts.ready
  })
  await page.screenshot({ path: join(PUBLIC, out), type: 'png' })
  console.log('wrote', out)
}

const browser = await puppeteer.launch({
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
})
const page = await browser.newPage()

await shoot(page, ogHtml, 1200, 630, 'og-image.png')
await shoot(page, iconHtml(512), 512, 512, 'icon-512.png')
await shoot(page, iconHtml(192), 192, 192, 'icon-192.png')
await shoot(page, iconHtml(180), 180, 180, 'apple-touch-icon.png')

await browser.close()
