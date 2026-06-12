# TODO — Future Improvements

Items deferred from build sessions. Add new ones here when something is
worth doing eventually but not blocking ship.

## Frontend

- **Trait rarity counts on cock detail pages.** Right now `/cock/[id]`
  shows traits (Headgear / Body / Background / Pattern) but no rarity.
  Needs either:
  - A build-time indexer that scans every minted token, derives traits
    from `tokenURI()`, and writes `trait-counts.json`, OR
  - A periodic Netlify Function that does the same and stores results
    in a cached blob.
  Doable at ~12 cocks today but only worth it when supply is high
  enough that rarity actually matters (post-mainnet).

- **React hydration warnings on `/whitepaper`.** Page renders fine but
  console emits #425/#418/#423 warnings on initial load. Probably the
  inline `<style>{cssBlock}</style>` block. Not user-visible — only
  shows up in dev tools.

## Whitepaper

- **PDF pagination edge cases.** With `break-inside: avoid` on every
  subsection wrapper, a subsection that's genuinely too tall for one
  page will fall through to Chrome's default split behavior. If we add
  more long subsections later, may need to break those into smaller
  blocks.

- **Diagrams** could potentially go through another refinement pass —
  thinner strokes (currently 0.5–0.8), better label positioning,
  consider adding tiny annotations to walk the reader through complex
  figures.

## Smart contracts / deployment

- **Mainnet deploy automation.** `contracts.json` already has a `5000`
  block staged for Mantle Mainnet. When deploying, the deploy script
  should write addresses directly into `contracts.json` (currently
  writes to a private deployment report and a manual paste is needed).

- **Treasury split.** Currently all protocol fees flow to a single
  `feeRecipient` (the dev wallet). Future: split between dev / treasury
  / token holder pool / community grants.

## Bot / off-chain

- **Reveal keeper bot monitoring.** The Netlify scheduled function
  `resolve-grid-battles` runs every 5 minutes and triggers
  `resolveByRevealTimeout` / `resolveByReadyTimeout` for expired
  challenges. Should add a status page or simple metric so we can see
  it's firing.

- **Chat fallback library.** `netlify/functions/chat-fallbacks.json`
  has alignment-flavored canned replies. Worth expanding the library
  so it feels less repetitive when Gemini quota is hit.

## Nice-to-have UI

- **Battle replay** improvements — currently shows move-by-move grid
  with the result. Could add sound effects, dramatic timing, share-to-X
  flow with the per-turn breakdown.

- **Leaderboard refinements** — currently ranks by level. Could add
  filters (by alignment, by total bond, by battles fought).
