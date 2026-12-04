import type { CSSProperties } from 'react'
import { PlayamLegal, PlayamPrivacy, PrivacyBack, privacySections, privacyServices, servicesSection } from '@/lib/playam-privacy'

/** Split duel: ink on white paper, orange side A as the accent, blue links, square, Archivo wide at 900. */
const theme = {
  '--pp-ink': 'var(--ink)',
  '--pp-ink-2': '#262626',
  '--pp-muted': 'var(--text-muted)',
  '--pp-line': 'rgba(14, 14, 14, 0.16)',
  '--pp-accent': 'var(--side-a)',
  '--pp-accent-text': 'var(--side-b)',
  '--pp-on-accent': 'var(--ink)',
  '--pp-link': 'var(--side-b)',
  '--pp-card': 'var(--side-b)',
  '--pp-card-ink': 'var(--paper)',
  '--pp-card-line': 'var(--side-b)',
  '--pp-card-accent-text': 'var(--text-on-blue-muted)',
  '--pp-radius': '0px',
  '--pp-tick-radius': '0px',
  '--pp-display': "'Archivo', Arial, sans-serif",
  '--pp-display-weight': '900',
  '--pp-display-stretch': '125%',
  '--pp-display-case': 'uppercase',
  '--pp-display-tracking': '-0.01em',
  '--pp-body': "'Archivo', Arial, sans-serif",
  '--pp-max': '1040px',
} as CSSProperties

const back = <PrivacyBack>Real vs AI</PrivacyBack>

const s = privacySections('en', { game: 'Real vs AI', inPlayamApp: true, gameSummary: true, playamAccount: true, umami: true, posthog: true, host: 'Cloudflare', tv: true })

function Privacy() {
  return (
    <PlayamPrivacy
      game="Real vs AI"
      updated="2026-12-04"
      style={theme}
      top={back}
      lede={<p>You can play without an account. This page says what Real vs AI keeps, who else handles it and how long it stays.</p>}
      summary={[
        'Play as a guest. An account is optional.',
        'No ads, ad trackers or purchases in the game.',
        'Rooms are deleted an hour after the game ends.',
        'Cookieless statistics, never sold or used for ads.',
      ]}
      sections={[
        s.responsible,
        {
          id: 'device',
          title: 'On your device',
          body: <p>Your browser keeps a random player ID, the name you play under, your daily challenge results and streak, and which pictures you have already seen, so you can reload and rejoin as the same player and get fresh pairs. Clear this site’s data in your browser to remove them.</p>,
        },
        {
          id: 'rooms',
          title: 'Game rooms',
          body: <p>A room keeps its settings and, for each player, an ID, name, picks and score, so everyone can play together and reconnect. Everyone in the room sees player names and scores. Rooms run on Cloudflare and are deleted an hour after the game ends, or after 24 hours without activity.</p>,
        },
        {
          id: 'photos',
          title: 'Photos and credits',
          body: <p>The pictures in the game are stored by us in Supabase, so your browser does not fetch them from anyone else. Some real photos come from Unsplash; after each reveal we show the photographer’s name with links to their Unsplash profile. Opening those links takes you to Unsplash, which has its own <a href="https://unsplash.com/privacy">privacy policy</a>.</p>,
        },
        s.account,
        s.app,
        s.statistics,
        s.errors,
        s.ads,
        servicesSection('en', privacyServices('en', ['cloudflare', 'clerk', 'supabase', 'posthog', 'umami', 'sentry', 'playam']), s.technical.body),
        s.why,
        s.rights,
        s.changes,
      ]}
    />
  )
}

function Terms() {
  return (
    <PlayamLegal game="Real vs AI" title="Terms of use" style={theme} top={back}>
      <p>Last updated: 4 December 2026.</p>
      <p>Real vs AI is a game from Playam, operated by Amalies Utviklingsfabrikk in Oslo, Norway.</p>
      <h2>Fair play</h2>
      <p>Play fairly and treat other players respectfully. Do not disrupt rooms, automate cheating, impersonate others or attempt unauthorized access. Player names may be visible to everyone in the room.</p>
      <h2>Accounts</h2>
      <p>You are responsible for your account and any content you submit. Real vs AI sells nothing itself. Contact us for help with an account.</p>
      <h2>Content and availability</h2>
      <p>Image classification is part of a game, not a guarantee of authenticity outside the game. Content may contain errors. We may change features or interrupt access for maintenance or to address abuse. Third-party images, including photos from Unsplash, remain subject to their owners’ rights. These terms do not limit your applicable consumer rights.</p>
      <h2>Privacy and contact</h2>
      <p>Read our <a href="/privacy">privacy policy</a> and the <a href="https://playam.app/privacy">Playam privacy policy</a>. Questions: <a href="mailto:info@amaliesutviklingsfabrikk.no">info@amaliesutviklingsfabrikk.no</a>.</p>
    </PlayamLegal>
  )
}

export default function PublicLegal({ path }: { path: '/privacy' | '/terms' }) {
  return path === '/privacy' ? <Privacy /> : <Terms />
}
