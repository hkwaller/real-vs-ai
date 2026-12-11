'use client'
// Canonical source: playam/Integration/playam-app-promo.tsx. Run playam/scripts/sync-adapter.py, which also copies
// Integration/assets/* to each game's public/playam/. Never edit the copies.
//
// The "Get Playam" card, in Playam's own look on every game (cream, ink outline, hard shadow, pink). Two sizes, each
// showing itself only where it belongs, so a game just places both and keeps its own Host button logic:
// - <PlayamAppStrip>: phones and tablets where hosting is app-only (webHostGate() === 'gated'). Put it where the
//   Host button was, under the join field.
// - <PlayamAppBanner>: computers where web hosting is still open. A horizontal card; put it as its own block under
//   the hero's buttons, never inside a button row.
// Both render nothing inside Playam, in a native shell, on Android (there is no Android app) and before hydration.
// Each card is one link. Links and the QR code are App Store campaign links (playamAppLink in playam-web-gate.ts,
// docs/APP_LINKS.md): strip-<game>, banner-<game> and qr-<game>, so App Store Connect shows which game and card sent an install.
// Design: the "Get Playam box" canvas (https://claude.ai/artifact/7iQLRkL14VW7baQY17RP5Q).
import { Archivo_Black, IBM_Plex_Mono, Space_Grotesk } from 'next/font/google'
import { useEffect, useSyncExternalStore } from 'react'
import { playamAppLink, playamGameId, webHostGate, webPlatform, type WebHostGate, type WebPlatform } from './playam-web-gate'

const display = Archivo_Black({ subsets: ['latin', 'latin-ext'], weight: '400', display: 'swap' })
const body = Space_Grotesk({ subsets: ['latin', 'latin-ext'], weight: ['500', '700'], display: 'swap' })
const mono = IBM_Plex_Mono({ subsets: ['latin', 'latin-ext'], weight: '500', display: 'swap' })

const ASSETS = '/playam'

export type PromoLang = 'en' | 'nb' | 'sv'
const COPY = {
  en: {
    stripTitle: 'Host in Playam',
    stripSub: 'Free on iPhone. Friends join right here.',
    get: 'GET',
    kicker: 'PLAYAM · OR HOST FROM YOUR PHONE, FREE ON IPHONE',
    head: ['One app.', 'Every game night.'],
    reasons: '10 party games · AirPlay to the TV · no download for friends',
    scan: ['SCAN WITH', 'YOUR PHONE'],
    stripLabel: 'Host in Playam. Free on iPhone. Get it on the App Store',
    badgeAlt: 'Download Playam on the App Store',
    qrAlt: 'QR code to Playam on the App Store',
  },
  nb: {
    stripTitle: 'Start i Playam',
    stripSub: 'Gratis på iPhone. Vennene blir med her.',
    get: 'HENT',
    kicker: 'PLAYAM · ELLER START FRA MOBILEN, GRATIS PÅ IPHONE',
    head: ['Én app.', 'Hver spillkveld.'],
    reasons: '10 selskapsspill · AirPlay til TV-en · vennene trenger ingen app',
    scan: ['SKANN MED', 'MOBILEN'],
    stripLabel: 'Start i Playam. Gratis på iPhone. Last ned i App Store',
    badgeAlt: 'Last ned Playam i App Store',
    qrAlt: 'QR-kode til Playam i App Store',
  },
  sv: {
    stripTitle: 'Starta i Playam',
    stripSub: 'Gratis på iPhone. Vännerna går med här.',
    get: 'HÄMTA',
    kicker: 'PLAYAM · ELLER STARTA FRÅN MOBILEN, GRATIS PÅ IPHONE',
    head: ['En app.', 'Varje spelkväll.'],
    reasons: '10 sällskapsspel · AirPlay till tv:n · vännerna behöver ingen app',
    scan: ['SKANNA MED', 'MOBILEN'],
    stripLabel: 'Starta i Playam. Gratis på iPhone. Hämta i App Store',
    badgeAlt: 'Hämta Playam i App Store',
    qrAlt: 'QR-kod till Playam i App Store',
  },
} satisfies Record<PromoLang, unknown>

/** Accepts each game's own codes: `no` and `nb` are Norwegian, `sv` Swedish, anything else English. */
const pickCopy = (lang?: string) => COPY[lang === 'no' || lang === 'nb' ? 'nb' : lang === 'sv' ? 'sv' : 'en']

const noSubscribe = () => () => {}
function useGate(): { gate: WebHostGate; platform: WebPlatform | null } {
  const gate = useSyncExternalStore<WebHostGate>(noSubscribe, webHostGate, () => 'pending')
  const platform = useSyncExternalStore<WebPlatform | null>(noSubscribe, webPlatform, () => null)
  return { gate, platform }
}

/** Umami events where the game has Playam analytics (playam-analytics.tsx); a no-op elsewhere. */
function track(event: 'app_promo_shown' | 'app_promo_clicked', variant: 'strip' | 'banner') {
  try {
    ;(window as { umami?: { track: (name: string, data?: Record<string, string>) => void } }).umami?.track(event, { variant })
  } catch {}
}
function useShown(show: boolean, variant: 'strip' | 'banner') {
  useEffect(() => {
    if (show) track('app_promo_shown', variant)
  }, [show, variant])
}

const CSS = `
.pa-strip{display:flex;align-items:center;gap:14px;box-sizing:border-box;width:100%;max-width:400px;padding:18px;background:#faf6ec;border:3px solid #141311;border-radius:16px;box-shadow:4px 4px 0 #141311;color:#141311;text-decoration:none;text-align:left;transition:transform 140ms cubic-bezier(.16,1,.3,1),box-shadow 140ms cubic-bezier(.16,1,.3,1)}
.pa-strip:hover{transform:translate(-2px,-2px);box-shadow:6px 6px 0 #141311}
.pa-strip:active{transform:translate(2px,2px);box-shadow:2px 2px 0 #141311}
.pa-strip:focus-visible,.pa-banner:focus-visible{outline:3px solid #141311;outline-offset:5px;box-shadow:0 0 0 5px #faf6ec}
.pa-icon{flex:none;display:block;box-sizing:border-box;border:2px solid #141311}
.pa-strip .pa-icon{width:54px;height:54px;border-radius:13px}
.pa-text{flex:1;min-width:0;display:flex;flex-direction:column;gap:5px}
.pa-title{font-size:15px;line-height:1.15;text-transform:uppercase;color:#141311}
.pa-sub{font-size:13.5px;line-height:1.38;font-weight:500;color:#57524a}
.pa-get{flex:none;display:flex;align-items:center;height:44px;box-sizing:border-box;padding:0 16px;background:#ff4fa0;border:3px solid #141311;border-radius:12px;box-shadow:3px 3px 0 #141311;font-weight:700;font-size:15px;letter-spacing:.04em;color:#141311}
.pa-banner{position:relative;display:block;overflow:hidden;box-sizing:border-box;width:100%;max-width:1044px;container-type:inline-size;border:3px solid #141311;border-radius:18px;box-shadow:6px 6px 0 #141311;background:repeating-linear-gradient(-45deg,#faf6ec 0 26px,#f4eddc 26px 52px);color:#141311;text-decoration:none;text-align:left;cursor:pointer;transition:transform 140ms cubic-bezier(.16,1,.3,1),box-shadow 140ms cubic-bezier(.16,1,.3,1)}
.pa-banner:hover{transform:translate(-2px,-2px);box-shadow:8px 8px 0 #141311}
.pa-banner:active{transform:translate(2px,2px);box-shadow:3px 3px 0 #141311}
.pa-row{box-sizing:border-box;min-height:170px;display:flex;align-items:center;gap:22px;padding:0 26px}
.pa-banner .pa-icon{width:76px;height:76px;border-radius:18px;border-width:3px}
.pa-copy{flex:1;min-width:220px;display:flex;flex-direction:column;gap:8px;padding:20px 0}
.pa-kicker{font-size:12px;letter-spacing:.08em;color:#57524a}
.pa-head{display:block;margin:0;font-size:26px;line-height:1.05;text-transform:uppercase;font-weight:400;color:#141311}
.pa-swipe{background:#ff4fa0;padding:0 5px;-webkit-box-decoration-break:clone;box-decoration-break:clone}
.pa-reasons{font-size:15px;font-weight:500;color:#57524a}
.pa-peek{flex:none;width:132px;align-self:stretch;position:relative}
.pa-phone{position:absolute;left:6px;top:18px;width:120px;transform:rotate(6deg);border:5px solid #141311;border-radius:22px;overflow:hidden;background:#141311;line-height:0;box-shadow:7px 7px 0 #ff4fa0}
.pa-phone img{width:100%;height:auto;display:block;border-radius:17px}
.pa-scan{flex:none;display:flex;align-items:center;gap:14px}
.pa-qr{width:92px;height:92px;box-sizing:border-box;display:block;background:#fff;border:3px solid #141311;border-radius:12px;padding:6px}
.pa-scan-side{display:flex;flex-direction:column;gap:10px;align-items:flex-start}
.pa-scan-label{font-size:12px;line-height:1.35;letter-spacing:.06em;color:#57524a}
.pa-badge{display:block;line-height:0}
.pa-badge img{height:40px;width:auto;display:block}
/* Sized by the card's own width, not the window's: games place it in columns of every width. */
@container (max-width:880px){.pa-peek{display:none}}
@container (max-width:680px){.pa-row{flex-wrap:wrap;gap:16px;padding:22px}.pa-copy{flex:1 1 220px;padding:0}.pa-scan{flex-basis:100%}}
@media (prefers-reduced-motion:reduce){.pa-strip,.pa-banner{transition:none}.pa-strip:hover,.pa-strip:active,.pa-banner:hover,.pa-banner:active{transform:none}}
`
const Style = () => <style>{CSS}</style>

/** Phone card for where hosting is app-only. Renders only when webHostGate() is 'gated'. */
export function PlayamAppStrip({ lang, className = '' }: { lang?: string; className?: string }) {
  const { gate } = useGate()
  const show = gate === 'gated'
  useShown(show, 'strip')
  if (!show) return null
  const c = pickCopy(lang)
  return (
    <>
      <Style />
      <a href={playamAppLink('strip')} aria-label={c.stripLabel} onClick={() => track('app_promo_clicked', 'strip')} className={`pa-strip ${body.className} ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element -- small static asset, no optimisation needed */}
        <img src={`${ASSETS}/playam-app-icon.png`} alt="" width={54} height={54} className="pa-icon" />
        <span className="pa-text">
          <span className={`pa-title ${display.className}`}>{c.stripTitle}</span>
          <span className="pa-sub">{c.stripSub}</span>
        </span>
        <span className="pa-get" aria-hidden="true">{c.get}</span>
      </a>
    </>
  )
}

/** Computer card for where web hosting is still open. Renders only when hosting is open and the visitor is on a computer.
 *  The whole card is one link; its QR code (per game, scripts/app-store-qr.mjs) is for the visitor's phone. */
export function PlayamAppBanner({ lang, className = '' }: { lang?: string; className?: string }) {
  const { gate, platform } = useGate()
  const show = gate === 'open' && platform === 'desktop'
  useShown(show, 'banner')
  if (!show) return null
  const c = pickCopy(lang)
  const game = playamGameId()
  return (
    <>
      <Style />
      <a href={playamAppLink('banner')} aria-label={`Playam. ${c.head.join(' ')} ${c.badgeAlt}`} onClick={() => track('app_promo_clicked', 'banner')} className={`pa-banner ${body.className} ${className}`}>
        <div className="pa-row">
          {/* eslint-disable-next-line @next/next/no-img-element -- small static asset */}
          <img src={`${ASSETS}/playam-app-icon.png`} alt="" width={76} height={76} className="pa-icon" />
          <div className="pa-copy">
            <span className={`pa-kicker ${mono.className}`}>{c.kicker}</span>
            <span className={`pa-head ${display.className}`}>
              {c.head[0]} <span className="pa-swipe">{c.head[1]}</span>
            </span>
            <span className="pa-reasons">{c.reasons}</span>
          </div>
          <div className="pa-peek" aria-hidden="true">
            <div className="pa-phone">
              {/* eslint-disable-next-line @next/next/no-img-element -- small static asset */}
              <img src={`${ASSETS}/playam-app-screen.jpg`} alt="" width={420} height={853} />
            </div>
          </div>
          <div className="pa-scan">
            {/* eslint-disable-next-line @next/next/no-img-element -- static QR code */}
            <img src={`${ASSETS}/app-store-qr${game ? `-${game}` : ''}.svg`} alt={c.qrAlt} width={92} height={92} className="pa-qr" />
            <div className="pa-scan-side">
              <span className={`pa-scan-label ${mono.className}`}>
                {c.scan[0]}
                <br />
                {c.scan[1]}
              </span>
              <span className="pa-badge">
                {/* eslint-disable-next-line @next/next/no-img-element -- Apple's badge, used unmodified */}
                <img src={`${ASSETS}/app-store-badge.svg`} alt="" width={120} height={40} />
              </span>
            </div>
          </div>
        </div>
      </a>
    </>
  )
}
