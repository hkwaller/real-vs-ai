// Plain text about the game under the landing page, rendered on the server with the rest of the
// page so people (and search engines) who arrive before playing know what it is. Keep the facts in
// step with the game: scoring in src/lib/partyRoom.ts and src/lib/dailyChallenge.ts.
const linkCls = 'font-semibold underline underline-offset-4 hover:text-ink'

export default function AboutGame({ pairs }: { pairs: number }) {
  return (
    <section aria-labelledby="about-real-vs-ai" className="bg-paper text-ink border-t-4 border-ink">
      <div className="max-w-[1280px] mx-auto px-4 md:px-14 py-12 md:py-[72px] grid grid-cols-1 md:grid-cols-[1fr_1.4fr] gap-x-14 gap-y-8">
        <div className="flex flex-col gap-4">
          <span className="type-label text-base">About the game</span>
          <h2 id="about-real-vs-ai" className="type-display text-[clamp(40px,4.5vw,72px)] leading-[0.9] break-words">
            One real photo. One AI copy.
          </h2>
        </div>
        <div className="flex flex-col gap-5 font-medium text-[18px] leading-[1.55] text-text-muted max-w-[62ch]">
          <p>
            Real vs AI is a party game about telling a real photograph from an AI-generated one. Every
            round puts two pictures side by side on a shared screen, A and B. One is a real photo,
            the other was made by an image model from that same photo, so both show the same scene.
            You can&apos;t just look for the odd subject. You have to look closely, and quickly.
          </p>

          <h3 className="type-display text-[28px] leading-none text-ink">Ways to play</h3>
          <p>
            <strong className="text-ink">Party.</strong> The host opens a game on a TV or laptop,
            chooses up to 20 rounds and how many seconds each round lasts, and friends join on their
            phones with the QR code or a four-letter code. The host can hand control to a player in
            boss mode, swap a round or remove a player mid-game.
          </p>
          <p>
            <strong className="text-ink">Daily challenge.</strong> A new set of pairs every day, the
            same for everyone, with 15 seconds per pair, a streak calendar and an archive of past days.
            Pairs that have been in a daily challenge are never used in one again.
          </p>

          <h3 className="type-display text-[28px] leading-none text-ink">An example round</h3>
          <p>
            Two shots of a laundromat appear. Both have rows of round washing machine doors and a
            bench under a window. Most of the room votes A within two seconds because B looks almost
            too tidy. Then someone notices that the sign on the wall in A is gibberish and the dials on
            its machines don&apos;t line up. The answer flips: B was the real photo. A correct vote in
            the first three seconds is worth 100 points, after that the points fall towards zero as the
            clock runs down, and a wrong vote scores nothing. The leaderboard shows after every reveal.
          </p>
          <p>
            The library holds {pairs.toLocaleString('en-US')} pairs of everyday scenes: fish markets,
            flower shops at dusk, herons in shallow water, spiral staircases. The real photos were all
            uploaded before 2021, before AI pictures were everywhere, so they really were taken with a
            camera. Small print, repeated details like fingers and windows, and light that doesn&apos;t
            agree with the shadows are where AI still slips.
          </p>
          <p>
            Read the{' '}
            <a href="https://playam.app/games/real-vs-ai" className={linkCls}>
              Real vs AI page on Playam
            </a>
            , our guide on{' '}
            <a href="https://playam.app/blog/how-to-spot-ai-generated-images" className={linkCls}>
              how to spot an AI-generated image
            </a>
            , or{' '}
            <a href="https://playam.app/blog/how-we-built-real-vs-ai" className={linkCls}>
              how we built the game
            </a>
            .
          </p>
        </div>
      </div>
    </section>
  )
}
