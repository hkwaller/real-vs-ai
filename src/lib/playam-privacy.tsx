/**
 * Playam privacy page: one layout and the shared paragraphs for every game's /privacy.
 *
 * Canonical in playam/Integration/playam-privacy.tsx. `python3 scripts/sync-adapter.py` copies it
 * into each game's lib/ (src/lib/ for Football Bingo and Real vs AI); do not edit the copies.
 *
 * - The game wraps <PlayamPrivacy> in its own header and footer and themes it with the `--pp-*`
 *   custom properties below (set them on a parent or pass `style`). Everything else is shared.
 * - `privacySections(lang, facts)` gives the paragraphs that are the same in every game
 *   (who runs it, the Playam app, statistics, error reports, ads, rights). Put the game's own
 *   sections between them, in the order a player would ask about them.
 * - No hooks and no 'use client': it renders the same on the server and in a client component.
 * - Keep the facts true to the code. When the platform changes (a new analytics or error tool,
 *   web ads), change them here once and sync.
 */
import type { CSSProperties, ReactNode } from 'react'

export type PrivacyLang = 'en' | 'nb' | 'sv'
export type PrivacySection = { id: string; title: string; body: ReactNode }
export type PrivacyService = { name: string; href?: string; purpose: string; where?: string }

export const PRIVACY_EMAIL = 'info@amaliesutviklingsfabrikk.no'
export const PLAYAM_PRIVACY_URL = 'https://playam.app/privacy'
const DATATILSYNET = { en: 'https://www.datatilsynet.no/en/', nb: 'https://www.datatilsynet.no/', sv: 'https://www.datatilsynet.no/en/' }
const LOCALE = { en: 'en-GB', nb: 'nb-NO', sv: 'sv-SE' } as const

const CHROME = {
  en: { kicker: 'Privacy', updated: 'Last updated', by: 'Amalies Utviklingsfabrikk · Oslo', short: 'In short', toc: 'On this page', services: 'Services we use', contactTitle: 'Questions about your data?', contactBody: 'Write to us and a person will answer. Tell us which game and account it is about, and never send a password.', email: 'Email us', platform: 'Playam privacy policy', authority: 'Datatilsynet' },
  nb: { kicker: 'Personvern', updated: 'Sist oppdatert', by: 'Amalies Utviklingsfabrikk · Oslo', short: 'Kort fortalt', toc: 'På denne siden', services: 'Tjenester vi bruker', contactTitle: 'Spørsmål om dataene dine?', contactBody: 'Skriv til oss, så svarer et menneske. Si hvilket spill og hvilken konto det gjelder, og send aldri passord.', email: 'Send e-post', platform: 'Personvern i Playam', authority: 'Datatilsynet' },
  sv: { kicker: 'Integritet', updated: 'Senast uppdaterad', by: 'Amalies Utviklingsfabrikk · Oslo', short: 'I korthet', toc: 'På den här sidan', services: 'Tjänster vi använder', contactTitle: 'Frågor om dina uppgifter?', contactBody: 'Skriv till oss så svarar en människa. Berätta vilket spel och vilket konto det gäller, och skicka aldrig lösenord.', email: 'Mejla oss', platform: 'Playams integritetspolicy', authority: 'Datatilsynet' },
} as const

/** Services most games use, with their privacy policies. Pick with `privacyServices(lang, [...])`. */
const SERVICE_INFO = {
  cloudflare: { name: 'Cloudflare', href: 'https://www.cloudflare.com/privacypolicy/', purpose: { en: 'Hosts the website and the live game rooms', nb: 'Drifter nettsiden og spillrommene', sv: 'Driver webbplatsen och spelrummen' } },
  'cloudflare-rooms': { name: 'Cloudflare', href: 'https://www.cloudflare.com/privacypolicy/', purpose: { en: 'Runs the live game rooms', nb: 'Kjører spillrommene', sv: 'Kör spelrummen' } },
  vercel: { name: 'Vercel', href: 'https://vercel.com/legal/privacy-policy', purpose: { en: 'Hosts the website', nb: 'Drifter nettsiden', sv: 'Driver webbplatsen' } },
  clerk: { name: 'Clerk', href: 'https://clerk.com/legal/privacy', purpose: { en: 'Optional sign-in, shared by Playam games and the Playam app', nb: 'Valgfri innlogging, felles for Playam-spillene og Playam-appen', sv: 'Valfri inloggning, gemensam för Playams spel och Playam-appen' } },
  'clerk-own': { name: 'Clerk', href: 'https://clerk.com/legal/privacy', purpose: { en: 'Optional sign-in', nb: 'Valgfri innlogging', sv: 'Valfri inloggning' } },
  supabase: { name: 'Supabase', href: 'https://supabase.com/privacy', purpose: { en: 'Database for saved results and game content', nb: 'Database for lagrede resultater og spillinnhold', sv: 'Databas för sparade resultat och spelinnehåll' } },
  posthog: { name: 'PostHog', href: 'https://posthog.com/privacy', purpose: { en: 'Product statistics, cookieless, through its EU servers', nb: 'Bruksstatistikk uten informasjonskapsler, via EU-servere', sv: 'Användningsstatistik utan kakor, via EU-servrar' } },
  umami: { name: 'Umami', purpose: { en: 'Visit and game statistics and error reports, run by us at analytics.playam.app', nb: 'Besøks- og spillstatistikk og feilrapporter, driftet av oss på analytics.playam.app', sv: 'Besöks- och spelstatistik och felrapporter, som vi driver på analytics.playam.app' } },
  sentry: { name: 'Sentry', href: 'https://sentry.io/privacy/', purpose: { en: 'Error reports, stored in the EU', nb: 'Feilrapporter, lagret i EU', sv: 'Felrapporter, lagrade i EU' } },
  anthropic: { name: 'Anthropic', href: 'https://www.anthropic.com/legal/privacy', purpose: { en: 'Claude, for the optional AI feature described above', nb: 'Claude, for den valgfrie KI-funksjonen beskrevet over', sv: 'Claude, för den valfria AI-funktionen som beskrivs ovan' } },
  playam: { name: 'Playam', href: PLAYAM_PRIVACY_URL, purpose: { en: 'Accounts, passes, game history and ads in the Playam app', nb: 'Kontoer, pass, spillhistorikk og reklame i Playam-appen', sv: 'Konton, pass, spelhistorik och annonser i Playam-appen' } },
} as const
export type PrivacyServiceId = keyof typeof SERVICE_INFO

export function privacyServices(lang: PrivacyLang, ids: (PrivacyServiceId | PrivacyService)[]): PrivacyService[] {
  return ids.map(id => (typeof id === 'string' ? { name: SERVICE_INFO[id].name, href: 'href' in SERVICE_INFO[id] ? (SERVICE_INFO[id] as { href: string }).href : undefined, purpose: SERVICE_INFO[id].purpose[lang] } : id))
}

/** What differs between games in the shared paragraphs. */
export type PrivacyFacts = {
  /** The game's name as players know it. */
  game: string
  /** Loaded inside the Playam app (catalogue games). */
  inPlayamApp: boolean
  /** The game sends Playam a summary of finished games for history and recaps (/api/playam/game-summary). */
  gameSummary?: boolean
  /** Joining from a Playam TV's QR code gives the player an evening guest id (playam-guest.ts). */
  guestKey?: boolean
  /** Sign-in uses the shared Playam Clerk account. */
  playamAccount?: boolean
  /** Umami statistics through playam-analytics.tsx. */
  umami?: boolean
  /** PostHog in cookieless mode. */
  posthog?: boolean
  /** Who hosts the website: their name for the technical-data sentence. */
  host: 'Cloudflare' | 'Vercel'
  /** The game has a TV / audience screen (nothing is sent from it). */
  tv?: boolean
}

const email = <a href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a>
const platform = (text: string) => <a href={PLAYAM_PRIVACY_URL}>{text}</a>

/** The paragraphs every Playam game shares. Use the ones that apply, in this order, around the game's own. */
export function privacySections(lang: PrivacyLang, f: PrivacyFacts) {
  const g = f.game
  const T = {
    en: {
      responsible: { id: 'who', title: 'Who is responsible', body: <><p>{g} is made and run by Amalies Utviklingsfabrikk in Oslo, Norway, as part of Playam. We decide how the information on this page is used. Write to {email} about anything here.</p></> },
      account: { id: 'account', title: 'If you sign in', body: <><p>An account is optional. {f.playamAccount ? <>Playam games and the Playam app share one account, run by Clerk. </> : <>Sign-in is run by Clerk. </>}Clerk handles your email address and the codes you sign in with; {g} gets your account ID and the name on your account, so it can recognise you and keep your results.</p>{f.playamAccount && <p>You can delete the account in the Playam app under Settings, Your account, or by writing to us. That removes it for every Playam game.</p>}</> },
      app: { id: 'playam-app', title: 'Playing in the Playam app', body: <><p>{g} can also be hosted from the Playam app for iPhone and iPad, which loads this same website. The app takes care of Playam accounts, passes and ads. {g} itself shows no ads and sells nothing. If you are signed in to the app, the game uses that same account.</p>{f.gameSummary && <p>When a game hosted in the app ends, {g} sends Playam a summary for the game history and the end-of-game recap: each player’s name, place and score, the account ID of players who are signed in, the mode, the language and when the game started and ended. The {platform('Playam privacy policy')} explains how Playam uses it.</p>}{f.gameSummary && f.guestKey && <p>If you join by scanning the QR code on a TV that Playam shows, the link passes through tv.playam.app, which keeps a random evening ID in a cookie there for 12 hours. {g} keeps it with your player and sends it with the summary, so the host’s scores for the evening count you as one player even if you change your name. It is not linked to an account or your device, it is never shown, it is used for nothing else, and Playam deletes it a day after the game.</p>}</> },
      statistics: { id: 'statistics', title: 'Statistics', body: <>{f.umami && <p>We count visits and games with Umami, which we run ourselves at analytics.playam.app, so no one else gets the data. It records which pages are opened (room codes in addresses are replaced and query strings dropped), the website you came from, your browser and device type and your approximate location (country). It also counts when a game is created, a player joins, a game starts or finishes, a daily puzzle is started, finished or shared{f.tv ? ' and a TV or computer screen is connected' : ''}, with only the game mode, the number of players and how many rounds were played. It also counts a few choices in the game, as fixed labels and numbers only: a rematch, an invite shared or copied, whether a player joined by link, typed code or QR code, the length, difficulty and number of categories the host picked, the rules being opened, one of the game’s features being used, a change of language, and being asked to host from the Playam app. On the website it also records roughly how long the first page took to load, as a range of seconds.{f.tv ? ' Nothing is sent from the TV screen.' : ''}</p>}{f.posthog && <p>{f.umami ? 'We also use' : 'We use'} PostHog, through its servers in the EU, to see how the game is used. It runs in cookieless mode, so it stores nothing on your device to recognise you.</p>}<p>{f.umami && f.posthog ? 'Neither tool sets cookies.' : 'No cookies are set for this.'} We do not link the statistics to your account, use them for ads or sell them.</p></> },
      errors: { id: 'errors', title: 'Error reports', body: <><p>When something breaks, the game sends an error report so we can fix it: the error message, where in our code it happened, the page (without the query string) and your browser and device type. Reports go to our own Umami and to Sentry, stored in the EU. They carry no name, account or IP address, and Sentry deletes them after 30 days.</p></> },
      ads: { id: 'ads', title: 'Ads', body: <><p>{g} has no ads, no ad trackers and no purchases. In the Playam app, Playam may show an ad between games, served by Google AdMob, and sells passes that turn ads off. The {platform('Playam privacy policy')} covers that. If we ever add ads to this website, we will update this page before they appear.</p></> },
      technical: { id: 'technical', title: 'Hosting and technical data', body: <><p>{f.host} hosts the website{f.host === 'Cloudflare' ? ' and the game rooms' : ''}. Like every website, it handles technical information such as your IP address and browser details to deliver the pages and protect them from abuse.</p></> },
      why: { id: 'why', title: 'Why we use information', body: <><p>We use information to run the game you ask for. Statistics and error reports are in our legitimate interest in keeping {g} working and making it better. We never sell personal information.</p></> },
      rights: { id: 'rights', title: 'Your rights', body: <><p>You can ask for a copy of your information, have it corrected or deleted, ask us to limit how we use it, or object to it. Write to {email} with enough detail for us to find the right account or game. Clearing your browser data removes what is stored on your device, but not what is stored on our servers or your account.</p><p>You can also complain to <a href={DATATILSYNET.en}>Datatilsynet</a>, the Norwegian Data Protection Authority, or to the authority where you live.</p></> },
      changes: { id: 'changes', title: 'Changes', body: <><p>When this page changes in a way that matters, the date at the top changes with it.</p></> },
    },
    nb: {
      responsible: { id: 'who', title: 'Hvem har ansvaret', body: <><p>{g} er laget og drives av Amalies Utviklingsfabrikk i Oslo, som en del av Playam. Vi bestemmer hvordan opplysningene på denne siden brukes. Skriv til {email} om alt her.</p></> },
      account: { id: 'account', title: 'Hvis du logger inn', body: <><p>Konto er valgfritt. {f.playamAccount ? <>Playam-spillene og Playam-appen deler én konto, som Clerk drifter. </> : <>Innloggingen driftes av Clerk. </>}Clerk håndterer e-postadressen din og kodene du logger inn med. {g} får konto-ID-en og navnet på kontoen, så spillet kjenner deg igjen og kan ta vare på resultatene dine.</p>{f.playamAccount && <p>Du kan slette kontoen i Playam-appen under Innstillinger, Kontoen din, eller ved å skrive til oss. Da forsvinner den fra alle Playam-spill.</p>}</> },
      app: { id: 'playam-app', title: 'Spill i Playam-appen', body: <><p>{g} kan også styres fra Playam-appen for iPhone og iPad, som laster den samme nettsiden. Appen tar seg av Playam-kontoer, pass og reklame. {g} viser ingen reklame og selger ingenting. Er du logget inn i appen, bruker spillet den samme kontoen.</p>{f.gameSummary && <p>Når et spill som styres fra appen er ferdig, sender {g} Playam et sammendrag til spillhistorikken og oppsummeringen etter spillet: hver spillers navn, plassering og poeng, konto-ID-en til spillere som er logget inn, spillmodus, språk og når spillet startet og sluttet. {platform('Personvernerklæringen til Playam')} forklarer hvordan Playam bruker det.</p>}{f.gameSummary && f.guestKey && <p>Blir du med ved å skanne QR-koden på en TV som Playam viser, går lenken via tv.playam.app, som legger en tilfeldig kvelds-ID i en informasjonskapsel der i 12 timer. {g} lagrer den sammen med spilleren din og sender den med sammendraget, så kveldens poeng hos verten teller deg som én spiller selv om du bytter navn. Den er ikke knyttet til en konto eller enheten din, den vises aldri, den brukes ikke til noe annet, og Playam sletter den et døgn etter spillet.</p>}</> },
      statistics: { id: 'statistics', title: 'Statistikk', body: <>{f.umami && <p>Vi teller besøk og spill med Umami, som vi drifter selv på analytics.playam.app, så ingen andre får dataene. Den registrerer hvilke sider som åpnes (romkoder i adresser erstattes og søkestrenger fjernes), nettstedet du kom fra, nettleser- og enhetstype og omtrentlig sted (land). Den teller også når et spill opprettes, en spiller blir med, et spill starter eller er ferdig, en dagens utfordring startes, fullføres eller deles{f.tv ? ' og en TV- eller datamaskinskjerm kobles til' : ''}, bare med spillmodus, antall spillere og hvor mange runder som ble spilt. Den teller også noen valg i spillet, bare som faste merkelapper og tall: en omkamp, en invitasjon som deles eller kopieres, om en spiller ble med via lenke, skrevet kode eller QR-kode, lengden, vanskelighetsgraden og antall kategorier verten valgte, at reglene åpnes, at en av spillets funksjoner brukes, bytte av språk, og at du blir bedt om å være vert fra Playam-appen. På nettsiden registrerer den også omtrent hvor lang tid den første siden brukte på å laste, som et intervall i sekunder.{f.tv ? ' Det sendes ingenting fra TV-skjermen.' : ''}</p>}{f.posthog && <p>{f.umami ? 'Vi bruker også' : 'Vi bruker'} PostHog, via servere i EU, for å se hvordan spillet brukes. Det kjører uten informasjonskapsler og lagrer ingenting på enheten din for å kjenne deg igjen.</p>}<p>{f.umami && f.posthog ? 'Ingen av verktøyene setter informasjonskapsler.' : 'Det settes ingen informasjonskapsler for dette.'} Vi knytter ikke statistikken til kontoen din, bruker den ikke til reklame og selger den ikke.</p></> },
      errors: { id: 'errors', title: 'Feilrapporter', body: <><p>Når noe går galt, sender spillet en feilrapport så vi kan rette det: feilmeldingen, hvor i koden vår den oppstod, siden (uten søkestreng) og nettleser- og enhetstype. Rapportene går til vår egen Umami og til Sentry, lagret i EU. De inneholder ikke navn, konto eller IP-adresse, og Sentry sletter dem etter 30 dager.</p></> },
      ads: { id: 'ads', title: 'Reklame', body: <><p>{g} har ingen reklame, ingen reklamesporing og ingen kjøp. I Playam-appen kan Playam vise en annonse mellom spill, levert av Google AdMob, og selger pass som skrur av reklamen. {platform('Personvernerklæringen til Playam')} dekker dette. Hvis vi en gang legger til reklame på denne nettsiden, oppdaterer vi siden før den vises.</p></> },
      technical: { id: 'technical', title: 'Drift og teknisk informasjon', body: <><p>{f.host} drifter nettsiden{f.host === 'Cloudflare' ? ' og spillrommene' : ''}. Som alle nettsider behandler den teknisk informasjon som IP-adresse og nettleserdetaljer for å levere sidene og beskytte dem mot misbruk.</p></> },
      why: { id: 'why', title: 'Hvorfor vi bruker opplysninger', body: <><p>Vi bruker opplysninger for å levere spillet du ber om. Statistikk og feilrapporter bruker vi ut fra vår berettigede interesse i å holde {g} i gang og gjøre det bedre. Vi selger aldri personopplysninger.</p></> },
      rights: { id: 'rights', title: 'Dine rettigheter', body: <><p>Du kan be om en kopi av opplysningene dine, få dem rettet eller slettet, be oss begrense bruken eller protestere mot den. Skriv til {email} med nok detaljer til at vi finner riktig konto eller spill. Sletter du nettleserdata, forsvinner det som ligger på enheten, men ikke det som ligger på serverne våre eller i kontoen din.</p><p>Du kan også klage til <a href={DATATILSYNET.nb}>Datatilsynet</a>.</p></> },
      changes: { id: 'changes', title: 'Endringer', body: <><p>Når denne siden endres på en måte som betyr noe, endres datoen øverst også.</p></> },
    },
    sv: {
      responsible: { id: 'who', title: 'Vem som ansvarar', body: <><p>{g} är gjort och drivs av Amalies Utviklingsfabrikk i Oslo, Norge, som en del av Playam. Vi bestämmer hur uppgifterna på den här sidan används. Skriv till {email} om allt här.</p></> },
      account: { id: 'account', title: 'Om du loggar in', body: <><p>Ett konto är valfritt. {f.playamAccount ? <>Playams spel och Playam-appen delar ett konto, som drivs av Clerk. </> : <>Inloggningen drivs av Clerk. </>}Clerk hanterar din e-postadress och koderna du loggar in med. {g} får ditt konto-ID och namnet på kontot, så att spelet känner igen dig och kan spara dina resultat.</p>{f.playamAccount && <p>Du kan radera kontot i Playam-appen under Inställningar, Ditt konto, eller genom att skriva till oss. Då försvinner det från alla Playams spel.</p>}</> },
      app: { id: 'playam-app', title: 'Spela i Playam-appen', body: <><p>{g} kan också styras från Playam-appen för iPhone och iPad, som laddar samma webbplats. Appen sköter Playam-konton, pass och annonser. {g} visar inga annonser och säljer ingenting. Är du inloggad i appen använder spelet samma konto.</p>{f.gameSummary && <p>När ett spel som styrs från appen är slut skickar {g} en sammanfattning till Playam för spelhistoriken och sammanfattningen efter spelet: varje spelares namn, placering och poäng, konto-ID för spelare som är inloggade, spelläge, språk och när spelet startade och slutade. {platform('Playams integritetspolicy')} förklarar hur Playam använder den.</p>}{f.gameSummary && f.guestKey && <p>Om du ansluter genom att skanna QR-koden på en tv som Playam visar går länken via tv.playam.app, som sparar ett slumpmässigt kvälls-ID i en kaka där i 12 timmar. {g} sparar det med din spelare och skickar det med sammanfattningen, så att värdens poäng för kvällen räknar dig som en spelare även om du byter namn. Det är inte kopplat till ett konto eller din enhet, det visas aldrig, det används inte till något annat, och Playam raderar det ett dygn efter spelet.</p>}</> },
      statistics: { id: 'statistics', title: 'Statistik', body: <>{f.umami && <p>Vi räknar besök och spel med Umami, som vi driver själva på analytics.playam.app, så ingen annan får uppgifterna. Den registrerar vilka sidor som öppnas (rumskoder i adresser ersätts och frågesträngar tas bort), webbplatsen du kom från, webbläsare och enhetstyp och ungefärlig plats (land). Den räknar också när ett spel skapas, en spelare ansluter, ett spel startar eller tar slut, en daglig utmaning startas, avslutas eller delas{f.tv ? ' och en tv- eller datorskärm ansluts' : ''}, med bara spelläge, antal spelare och hur många rundor som spelades. Den räknar också några val i spelet, bara som fasta etiketter och siffror: en returmatch, en inbjudan som delas eller kopieras, om en spelare anslöt via länk, inskriven kod eller QR-kod, längden, svårighetsgraden och antalet kategorier som värden valde, att reglerna öppnas, att en av spelets funktioner används, byte av språk, och att du ombeds vara värd från Playam-appen. På webbplatsen registrerar den också ungefär hur lång tid den första sidan tog att ladda, som ett intervall i sekunder.{f.tv ? ' Ingenting skickas från tv-skärmen.' : ''}</p>}{f.posthog && <p>{f.umami ? 'Vi använder också' : 'Vi använder'} PostHog, via servrar i EU, för att se hur spelet används. Det körs utan kakor och sparar inget på din enhet för att känna igen dig.</p>}<p>{f.umami && f.posthog ? 'Inget av verktygen sätter kakor.' : 'Inga kakor sätts för detta.'} Vi kopplar inte statistiken till ditt konto, använder den inte för annonser och säljer den inte.</p></> },
      errors: { id: 'errors', title: 'Felrapporter', body: <><p>När något går fel skickar spelet en felrapport så att vi kan rätta det: felmeddelandet, var i vår kod det hände, sidan (utan frågesträng) och webbläsare och enhetstyp. Rapporterna går till vår egen Umami och till Sentry, lagrade i EU. De innehåller inget namn, konto eller IP-adress, och Sentry raderar dem efter 30 dagar.</p></> },
      ads: { id: 'ads', title: 'Annonser', body: <><p>{g} har inga annonser, ingen annonsspårning och inga köp. I Playam-appen kan Playam visa en annons mellan spelen, levererad av Google AdMob, och säljer pass som stänger av annonserna. {platform('Playams integritetspolicy')} täcker det. Om vi någon gång lägger till annonser på den här webbplatsen uppdaterar vi sidan innan de visas.</p></> },
      technical: { id: 'technical', title: 'Drift och teknisk information', body: <><p>{f.host} driver webbplatsen{f.host === 'Cloudflare' ? ' och spelrummen' : ''}. Som alla webbplatser hanterar den teknisk information som IP-adress och webbläsaruppgifter för att leverera sidorna och skydda dem mot missbruk.</p></> },
      why: { id: 'why', title: 'Varför vi använder uppgifter', body: <><p>Vi använder uppgifter för att leverera spelet du ber om. Statistik och felrapporter använder vi utifrån vårt berättigade intresse av att hålla {g} igång och göra det bättre. Vi säljer aldrig personuppgifter.</p></> },
      rights: { id: 'rights', title: 'Dina rättigheter', body: <><p>Du kan begära en kopia av dina uppgifter, få dem rättade eller raderade, be oss begränsa hur vi använder dem eller invända mot det. Skriv till {email} med tillräckligt mycket detaljer för att vi ska hitta rätt konto eller spel. Rensar du webbläsardata försvinner det som finns på din enhet, men inte det som finns på våra servrar eller i ditt konto.</p><p>Du kan också klaga hos <a href={DATATILSYNET.sv}>Datatilsynet</a>, Norges dataskyddsmyndighet, eller hos myndigheten där du bor (i Sverige IMY).</p></> },
      changes: { id: 'changes', title: 'Ändringar', body: <><p>När den här sidan ändras på ett sätt som spelar roll ändras datumet överst också.</p></> },
    },
  }
  return T[lang] satisfies Record<string, PrivacySection>
}

/** The services list as a section body. */
export function PrivacyServices({ services, intro }: { services: PrivacyService[]; intro?: ReactNode }) {
  return (
    <>
      {intro}
      <ul className="pp-services">
        {services.map(s => (
          <li key={s.name + s.purpose} className="pp-service">
            <span className="pp-service-name">{s.href ? <a href={s.href}>{s.name}</a> : s.name}</span>
            <span className="pp-service-purpose">{s.purpose}{s.where && <span className="pp-service-where"> · {s.where}</span>}</span>
          </li>
        ))}
      </ul>
    </>
  )
}

export function servicesSection(lang: PrivacyLang, services: PrivacyService[], intro?: ReactNode): PrivacySection {
  const fallback = {
    en: 'Each of these handles information for us to run the parts named here. Their privacy policies are linked.',
    nb: 'Hver av disse behandler opplysninger for oss for å drive delene som er nevnt her. Personvernerklæringene deres er lenket.',
    sv: 'Var och en av dessa hanterar uppgifter åt oss för att driva de delar som nämns här. Deras integritetspolicyer är länkade.',
  }[lang]
  return { id: 'services', title: CHROME[lang].services, body: <PrivacyServices services={services} intro={intro ?? <p>{fallback}</p>} /> }
}

/** A back link styled for `top`. */
export function PrivacyBack({ href = '/', children }: { href?: string; children: ReactNode }) {
  return <a className="pp-back" href={href}><svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" /></svg>{children}</a>
}

export type PlayamPrivacyProps = {
  game: string
  lang?: PrivacyLang
  /** ISO date, YYYY-MM-DD. */
  updated: string
  title?: string
  lede: ReactNode
  /** Three to five short facts for the "In short" card. */
  summary: ReactNode[]
  sections: PrivacySection[]
  /** Where "Playam privacy policy" in the contact card points. Defaults to playam.app/privacy. */
  platformHref?: string | null
  /** Shown above the heading inside the column, for a back link when the site has no header of its own. */
  top?: ReactNode
  className?: string
  style?: CSSProperties
}

/** The page body (no site header or footer): heading, "In short", contents, numbered sections, contact. */
export function PlayamPrivacy({ game, lang = 'en', updated, title, lede, summary, sections, platformHref = PLAYAM_PRIVACY_URL, top, className, style }: PlayamPrivacyProps) {
  const c = CHROME[lang]
  const date = new Date(`${updated}T12:00:00Z`).toLocaleDateString(LOCALE[lang], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
  return (
    <div className={`pp${className ? ` ${className}` : ''}`} style={style} lang={lang === 'nb' ? 'nb' : lang}>
      <style dangerouslySetInnerHTML={{ __html: PRIVACY_CSS }} />
      <div className="pp-wrap">
        {top && <div className="pp-top">{top}</div>}
        <header className="pp-head">
          <p className="pp-kicker">{game} · {c.kicker}</p>
          <h1 className="pp-title">{title ?? c.kicker}</h1>
          <div className="pp-lede">{lede}</div>
          <p className="pp-meta">
            <span>{c.updated} <time dateTime={updated}>{date}</time></span>
            <span aria-hidden="true" className="pp-dot" />
            <span>{c.by}</span>
          </p>
        </header>

        <section className="pp-glance" aria-labelledby="pp-glance-title">
          <h2 id="pp-glance-title" className="pp-glance-title">{c.short}</h2>
          <ul>
            {summary.map((item, i) => (
              <li key={i}>
                <svg className="pp-tick" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /></svg>
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </section>

        <div className="pp-body">
          <nav className="pp-toc" aria-label={c.toc}>
            <p className="pp-toc-title">{c.toc}</p>
            <ol>
              {sections.map(s => <li key={s.id}><a href={`#${s.id}`}>{s.title}</a></li>)}
            </ol>
          </nav>
          <div className="pp-sections">
            {sections.map((s, i) => (
              <section key={s.id} id={s.id} className="pp-section" aria-labelledby={`${s.id}-title`}>
                <p className="pp-num" aria-hidden="true">{String(i + 1).padStart(2, '0')}</p>
                <h2 id={`${s.id}-title`}>{s.title}</h2>
                <div className="pp-prose">{s.body}</div>
              </section>
            ))}
            <aside className="pp-contact" aria-labelledby="pp-contact-title">
              <div>
                <h2 id="pp-contact-title">{c.contactTitle}</h2>
                <p>{c.contactBody}</p>
              </div>
              <div className="pp-contact-actions">
                <a className="pp-button" href={`mailto:${PRIVACY_EMAIL}`}>
                  <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2.2" /><path d="M4 7l8 6 8-6" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" /></svg>
                  {c.email}
                </a>
                <span className="pp-address">{PRIVACY_EMAIL}</span>
                <span className="pp-contact-links">
                  {platformHref && <a href={platformHref}>{c.platform}</a>}
                  <a href={DATATILSYNET[lang]}>{c.authority}</a>
                </span>
              </div>
            </aside>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Plain legal pages (terms) in the same look: heading, then the children's <p>, <section> and <h2>
 * styled like the privacy sections. Same theme properties as <PlayamPrivacy>.
 */
export function PlayamLegal({ game, title, lang = 'en', top, children, className, style }: { game: string; title: string; lang?: PrivacyLang; top?: ReactNode; children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <div className={`pp${className ? ` ${className}` : ''}`} style={style} lang={lang}>
      <style dangerouslySetInnerHTML={{ __html: PRIVACY_CSS }} />
      <div className="pp-wrap pp-legal">
        {top && <div className="pp-top">{top}</div>}
        <header className="pp-head">
          <p className="pp-kicker">{game}</p>
          <h1 className="pp-title">{title}</h1>
        </header>
        <div className="pp-prose">{children}</div>
        <p className="pp-meta pp-legal-contact"><a href={`mailto:${PRIVACY_EMAIL}`}>{PRIVACY_EMAIL}</a><span aria-hidden="true" className="pp-dot" /><span>{CHROME[lang].by}</span></p>
      </div>
    </div>
  )
}

/**
 * Theme with these custom properties (defaults in brackets):
 * --pp-ink (#14161c) headings · --pp-ink-2 (ink at 82%) body text · --pp-muted (ink at 60%) meta
 * --pp-line (ink at 14%) rules · --pp-accent (#ff5a36) kicker, numbers, ticks, contact card
 * --pp-accent-text (accent) accent used as text on the page background · --pp-on-accent (#fff)
 * --pp-link (ink) · --pp-card (#fff) / --pp-card-ink (ink) / --pp-card-line "In short" card
 * --pp-card-border-width (1px) · --pp-card-border-style (solid) · --pp-title-shadow (none) · --pp-radius (18px) · --pp-shadow (none) on the card · --pp-contact-border / --pp-contact-shadow (none) · --pp-display (inherit) heading font
 * --pp-display-weight (800) · --pp-display-stretch (normal) · --pp-tick-radius (50%) · --pp-display-case (none) · --pp-display-tracking (-0.02em)
 * --pp-body (inherit) text font · --pp-label (body font) kicker / numbers font · --pp-max (1080px)
 */
const PRIVACY_CSS = `
.pp{--_ink:var(--pp-ink,#14161c);--_ink2:var(--pp-ink-2,color-mix(in srgb,var(--_ink) 82%,transparent));--_muted:var(--pp-muted,color-mix(in srgb,var(--_ink) 62%,transparent));--_line:var(--pp-line,color-mix(in srgb,var(--_ink) 14%,transparent));--_accent:var(--pp-accent,#ff5a36);--_atext:var(--pp-accent-text,var(--_accent));--_on:var(--pp-on-accent,#fff);--_card:var(--pp-card,#fff);--_cink:var(--pp-card-ink,var(--_ink));--_cline:var(--pp-card-line,var(--_line));--_r:var(--pp-radius,18px);--_display:var(--pp-display,inherit);--_body:var(--pp-body,inherit);--_label:var(--pp-label,var(--_body));color:var(--_ink2);font-family:var(--_body);font-weight:var(--pp-body-weight,400);-webkit-text-size-adjust:100%;text-align:left}
.pp *,.pp *::before,.pp *::after{box-sizing:border-box}
.pp-wrap{max-width:var(--pp-max,1080px);margin:0 auto;padding:clamp(28px,6vw,72px) clamp(16px,4vw,40px) clamp(56px,8vw,96px)}
.pp-top{margin-bottom:clamp(24px,4vw,40px)}
.pp .pp-back{display:inline-flex;align-items:center;gap:8px;min-height:44px;font-weight:700;font-size:15px;color:var(--_ink);text-decoration:none}
.pp .pp-back:hover{text-decoration:underline}
.pp-head{max-width:780px}
.pp-kicker{margin:0;font:700 13px/1.2 var(--_label);letter-spacing:.12em;text-transform:uppercase;color:var(--_atext)}
.pp-title{margin:14px 0 0;font-family:var(--_display);font-weight:var(--pp-display-weight,800);font-size:clamp(48px,9vw,96px);line-height:.92;letter-spacing:var(--pp-display-tracking,-.02em);text-transform:var(--pp-display-case,none);font-stretch:var(--pp-display-stretch,normal);color:var(--_ink);text-shadow:var(--pp-title-shadow,none);text-wrap:balance}
.pp-lede{margin-top:20px;font-size:clamp(18px,2.3vw,22px);line-height:1.5;color:var(--_ink2);max-width:58ch;text-wrap:pretty}
.pp-lede p{margin:0}
.pp-meta{display:flex;flex-wrap:wrap;align-items:center;gap:6px 12px;margin:20px 0 0;font-size:14px;line-height:1.4;color:var(--_muted)}
.pp-dot{width:4px;height:4px;border-radius:50%;background:currentColor;opacity:.7}
.pp-glance{margin-top:clamp(32px,5vw,48px);padding:clamp(20px,3.5vw,32px);background:var(--_card);color:var(--_cink);border:var(--pp-card-border-width,1px) var(--pp-card-border-style,solid) var(--_cline);border-radius:var(--_r);box-shadow:var(--pp-shadow,none)}
.pp-glance-title{margin:0 0 16px;font:700 13px/1.2 var(--_label);letter-spacing:.12em;text-transform:uppercase;color:var(--pp-card-accent-text,var(--_atext))}
.pp-glance ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:14px 28px}
.pp-glance li{display:flex;gap:12px;align-items:flex-start;font-size:16px;line-height:1.45;font-weight:600;color:var(--_cink)}
.pp-tick{flex:none;width:26px;height:26px;padding:4px;margin-top:-1px;border-radius:var(--pp-tick-radius,50%);background:var(--_accent);color:var(--_on)}
.pp-body{display:grid;grid-template-columns:200px minmax(0,1fr);gap:clamp(32px,6vw,72px);margin-top:clamp(40px,6vw,64px)}
.pp-toc{position:sticky;top:var(--pp-sticky-top,24px);align-self:start}
.pp-toc-title{margin:0 0 12px;font:700 12px/1.2 var(--_label);letter-spacing:.12em;text-transform:uppercase;color:var(--_muted)}
.pp-toc ol{list-style:none;margin:0;padding:0;counter-reset:pp;display:grid;gap:2px}
.pp-toc li{counter-increment:pp}
.pp .pp-toc a{display:flex;gap:10px;padding:6px 0;font-size:14px;line-height:1.35;color:var(--_muted);text-decoration:none}
.pp .pp-toc a::before{content:counter(pp,decimal-leading-zero);flex:none;min-width:2ch;font:600 12px/1.6 var(--_label);color:var(--_atext);opacity:.85;font-variant-numeric:tabular-nums}
.pp .pp-toc a:hover{color:var(--_ink)}
.pp-sections{min-width:0}
.pp-section{padding:clamp(24px,3.5vw,36px) 0;border-top:1px solid var(--_line);scroll-margin-top:var(--pp-sticky-top,24px)}
.pp-section:first-child{border-top:0;padding-top:0}
.pp-num{margin:0;font:700 13px/1 var(--_label);letter-spacing:.1em;color:var(--_atext);font-variant-numeric:tabular-nums}
.pp-section h2{margin:10px 0 14px;font-family:var(--_display);font-weight:var(--pp-display-weight,800);font-size:clamp(24px,3vw,32px);line-height:1.1;letter-spacing:var(--pp-display-tracking,-.02em);text-transform:var(--pp-display-case,none);font-stretch:var(--pp-display-stretch,normal);color:var(--_ink);text-wrap:balance}
.pp-prose{font-size:17px;line-height:1.65;color:var(--_ink2);max-width:68ch}
.pp-prose>*{margin:0}
.pp-prose>*+*{margin-top:14px}
.pp-prose p{margin-bottom:0;text-wrap:pretty}
.pp-prose ul:not(.pp-services){list-style:none;padding:0;display:grid;gap:10px}
.pp-prose ul:not(.pp-services)>li{position:relative;padding-left:22px}
.pp-prose ul:not(.pp-services)>li::before{content:"";position:absolute;left:3px;top:.62em;width:8px;height:8px;border-radius:50%;background:var(--_accent)}
.pp-prose strong{color:var(--_ink);font-weight:700}
.pp a{color:var(--pp-link,var(--_ink));text-decoration:underline;text-decoration-thickness:1.5px;text-underline-offset:3px;overflow-wrap:anywhere}
.pp a:hover{text-decoration-thickness:2.5px}
.pp-services{list-style:none;padding:0;border:1px solid var(--_line);border-radius:calc(var(--_r) * .7);overflow:hidden}
.pp-service{display:grid;grid-template-columns:150px minmax(0,1fr);gap:4px 20px;padding:14px 18px;border-top:1px solid var(--_line);font-size:16px;line-height:1.45}
.pp-service:first-child{border-top:0}
.pp-service-name{font-weight:700;color:var(--_ink)}
.pp-service-where{color:var(--_muted)}
.pp-contact{display:flex;flex-wrap:wrap;align-items:flex-end;justify-content:space-between;gap:24px 32px;margin-top:clamp(32px,5vw,48px);padding:clamp(24px,4vw,40px);border-radius:var(--_r);background:var(--_accent);color:var(--_on);border:var(--pp-contact-border,0);box-shadow:var(--pp-contact-shadow,none)}
.pp-contact>div:first-child{flex:1 1 300px}
.pp-contact h2{margin:0;font-family:var(--_display);font-weight:var(--pp-display-weight,800);font-size:clamp(26px,3.4vw,36px);line-height:1.05;letter-spacing:var(--pp-display-tracking,-.02em);text-transform:var(--pp-display-case,none);font-stretch:var(--pp-display-stretch,normal);color:inherit}
.pp-contact p{margin:12px 0 0;font-size:16px;line-height:1.5;max-width:46ch;opacity:.92}
.pp-contact-actions{display:flex;flex-direction:column;align-items:flex-start;gap:10px}
.pp .pp-button{display:inline-flex;align-items:center;gap:10px;min-height:48px;padding:0 22px;border-radius:999px;background:var(--_on);color:var(--_accent);font-weight:800;font-size:16px;text-decoration:none}
.pp .pp-button:hover{text-decoration:none;filter:brightness(.96)}
.pp-button svg{width:20px;height:20px}
.pp-address{font-size:14px;opacity:.85;overflow-wrap:anywhere}
.pp-contact-links{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:14px}
.pp .pp-contact a:not(.pp-button){color:inherit}
.pp-legal .pp-head{margin-bottom:clamp(28px,5vw,48px)}
.pp-legal .pp-prose>section{padding:clamp(22px,3vw,32px) 0;border-top:1px solid var(--_line)}
.pp-legal .pp-prose h2{margin:0 0 12px;font-family:var(--_display);font-weight:var(--pp-display-weight,800);font-size:clamp(22px,2.8vw,28px);line-height:1.1;letter-spacing:var(--pp-display-tracking,-.02em);text-transform:var(--pp-display-case,none);font-stretch:var(--pp-display-stretch,normal);color:var(--_ink)}
.pp-legal .pp-prose section>*+*{margin-top:12px}
.pp-legal .pp-prose>h2{margin-top:32px;padding-top:28px;border-top:1px solid var(--_line)}
.pp-legal-contact{margin-top:40px}
@media (max-width:860px){.pp-body{grid-template-columns:minmax(0,1fr)}.pp-toc{display:none}}
@media (max-width:560px){.pp-service{grid-template-columns:minmax(0,1fr)}.pp-prose{font-size:16px}.pp-contact{align-items:stretch}.pp-contact-actions{width:100%}.pp .pp-button{width:100%;justify-content:center}}
@media (prefers-reduced-motion:no-preference){.pp-toc a,.pp a{transition:color .15s,text-decoration-thickness .15s}}
`
