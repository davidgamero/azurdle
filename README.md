# Azurdle ☁

**One Azure service. Five clues. A daily cloud challenge.**

[Play Azurdle](https://azurdle.cloud/)

A daily Azure-service guessing game with a compact Azure Portal-inspired interface.
Built with React, TypeScript, and Vite. Runs entirely on static GitHub Pages:
no backend, account, API keys, or runtime requests to Microsoft.

## Games

Use the three tabs to switch games. Each has its own daily progress and statistics,
practice mode, instructions, and spoiler-free results. Daily puzzles change at
00:00 UTC. Use **Game → Practice** to resume a practice board or **Copy link**
to share it with someone who has their own progress.

- [Azurdle](https://azurdle.cloud/): guess a service from five clues.
- [AzConnect](https://azurdle.cloud/?game=azconnect): pick four services that
  belong together to uncover their hidden theme. Groups can be solved in any
  order. Correct selections move into colored rows. A “One away” toast means
  three selected services belong together. Five misses end
  the round; three completed themes automatically finish the fourth. The ten
  authored boards rotate every ten days. Practice lets you choose and replay
  any board, e.g. `?game=azconnect&board=3`.
- [Guess the Icon](https://azurdle.cloud/?game=icons): find a named service
  in a 4×4 grid of distinct icons. Five guesses; yellow indicates a shared
  category, red means none, and green marks the correct icon. Practice links
  use a grid seed, e.g. `?game=icons&round=i1-1234abcd`.

## Play Azurdle

On your first visit, choose **Let's do it** in the welcome dialog to get started.
The welcome is remembered in this browser.

1. Identify a service from its official icon.
2. Search by name, acronym, or a supported historical name. Typo-tolerant search
   highlights the closest match. Tap/click a suggestion or press **Enter** to
   submit it immediately; arrow keys change the highlighted match.
   Suggestions omit the leading “Azure” and are text-only. They appear below
   the input in a scrollable, in-flow list. Visual-viewport sizing and keyboard
   scroll space keep suggestions reachable in mobile Safari. All matching
   services are available in the list, including broad or empty searches.
3. Each wrong guess or **Skip** consumes one of five attempts and reveals a clue:
   **icon → categories → description preview → full description → first letter**.
   The final clue shows one letter, ignoring a leading “Azure” or “Microsoft”.
   Preview and description replace whole words from the answer (case-insensitive,
   including its acronym) with `[hidden]` to prevent spoilers. A note explains this
   when the text clues unlock; the service directory keeps the original descriptions.
4. Each hint has its own row, with future hints grayed out. Your numbered guess
   and its service icon appear beneath the hint used. Skips are numbered too.
5. Share or copy a spoiler-free result message, or keep learning in unlimited
   practice mode. 🟥 incorrect · 🟨 right category · ⬜ skipped · 🟩 correct · ⬛ unused.

After a win or all five attempts, every clue unlocks and the text redactions are
removed. The game brings the answer into view with its name, icon, full
description, and product link. Losses explicitly say **The answer was**. The
complete reveal is also restored when reopening a finished puzzle; copied
results remain spoiler-free.

Copied messages use the daily puzzle number, score, and one compact row of used
attempts (`X/5` for a loss):

```text
Azurdle #20 3/5
⬜🟨🟩
https://azurdle.cloud/
```

**Share result** invokes the browser's native share sheet on supported mobile
devices. It sends the same result text plus the link once, as a separate URL
field. Unsupported or failed sharing falls back to copying, then to selectable
text if clipboard access is unavailable. Canceling the share sheet does not
copy anything. **Copy result** remains available alongside it.

The daily number comes from the displayed round's UTC date. Practice results
use their puzzle code instead of a daily number. A title-bar GitHub link opens
the source repository in a new tab; it becomes icon-only on small screens.

**Right category** means the guess shares at least one of Microsoft's published product
categories with the answer. The catalog contains 21 non-exclusive categories,
including Compute, Containers, Networking, Storage, Databases, and Security.
For example, Functions and Container Apps overlap in Compute and Containers.
Category-matching guesses consume an attempt and reveal the next hint; only the exact
service wins. Results and copied grids use the same classification.
Sources: [Azure product categories](https://azure.microsoft.com/en-us/products/),
[Compute](https://azure.microsoft.com/en-us/products/category/compute/), and
[Containers](https://azure.microsoft.com/en-us/products/category/containers/).

Use the command-bar menus: **Game** for daily/practice, **View** for statistics and the
service directory, and **Help** for instructions and credits. Menus support
arrow keys, Enter, and Escape. **Skip** sits beside search; guesses are submitted
only through the suggestions or Enter. On screens up to 700px tall, navigation
and the daily number merge into the top bar. Narrow layouts use a hamburger menu.
Hint text sits beside its label, with guesses underneath. The icon is also
inline on screens up to 800px tall; taller screens give it a full-width row.
Short screens use tighter spacing to keep the primary controls in reach.

The daily service is the same for everyone and changes at **00:00 UTC**.
Daily progress, stats, and practice progress are saved in browser local storage.
Streaks count consecutive daily wins. A skipped day or a loss breaks the streak;
an unfinished current day does not. Practice does not affect daily statistics.
Five-attempt games use the `azurdle:v2:` storage namespace. Previous six-attempt
saves remain intact under `azurdle:v1:` and are not mixed into the new scores.

## Share practice puzzles

Every practice round gets an opaque code and a URL such as:

```text
https://azurdle.cloud/?practice=p1-1k69htu-cafebabe
```

- **Copy link** shares the current puzzle before or after playing it. A fresh
  browser opens that exact practice service with no guesses filled in.
- **Copy result** and **Share result** label the round as practice, include its
  code, and use the same coded link.
- **New practice** creates a fresh code and a different service. Progress is
  saved per code, including when separate codes happen to use the same service.
- Browser back/forward and refresh preserve the linked puzzle. Choosing Daily
  removes the practice parameter; choosing Practice resumes the latest round.
- Invalid, unknown-version, or ambiguous codes show a message and the daily
  puzzle. Practice results never change daily statistics.
- If copying is unavailable, the link or result is shown as selectable text.

Example copied practice result:

```text
Azurdle practice p1-1k69htu-cafebabe 2/5
⬜🟩
https://azurdle.cloud/?practice=p1-1k69htu-cafebabe
```

The `p1` format hashes stable service IDs using a fixed FNV-1a-based mapping and
adds a random round nonce. Reordering or adding catalog entries does not change
existing codes. Keep IDs and the v1 hash scheme stable; collisions fail checks
rather than silently choosing a different answer. The all-zero nonce is reserved
for migrating the original single practice save. That save is retained, and its
guesses are copied into the code-scoped save when resumed.

## Link previews

The initial HTML includes Open Graph and Twitter card metadata, so previews
work without running JavaScript. `public/share-preview.png` is a 1200×630
spoiler-free card using the Azurdle icon. PNG/ICO favicons and a 180×180 Apple
touch icon provide app icons for browser and iOS surfaces.

Practice links use the same generic artwork. No fixed canonical or `og:url`
overrides the shared URL, so its practice-code query parameter stays intact.
Regenerate the checked-in assets from the favicon and SVG template with:

```sh
npx playwright install chromium
npm run assets:generate
```

The absolute preview-image URLs in `index.html` use `https://azurdle.cloud`.
Social platforms may cache earlier previews until they refresh their crawl.

## Develop

Requires Node.js 22+.

```sh
npm ci
npm run dev
```

```sh
npm test                          # Game rules, scheduling, catalog, persistence, stats
npm run build                     # TypeScript check and production build
npx playwright install --with-deps chromium webkit
npm run test:e2e                  # Desktop + mobile browser scenarios
npm run preview
```

Browser tests cover keyboard search, wins/losses, progressive clues, result
sharing, reloading, stats, UTC rollover, unavailable storage, directory filters,
short-screen layouts, and keyboard-accessible portal menus. Shared-practice tests
cover fresh recipients, URL/history navigation, per-code saves, legacy migration,
invalid codes, and clipboard fallbacks. WebKit tests cover suggestion placement,
a simulated keyboard viewport, compact navigation, and shared practice links.
Sharing checks verify the native-share payload and user gesture, daily numbering,
practice codes, cancellation, and clipboard/manual-copy fallbacks.
Full-catalog checks cover every service name, shortened label, alias, and an
eligible transposition typo; browser coverage verifies every service can be
highlighted and broad searches are not truncated.
Service icons are bundled
locally; the interface uses system fonts.

## Reuse the service catalog

Import from `src/catalog.ts` for every game. This module has no React, routing,
storage, or puzzle dependencies. It reads one JSON snapshot; all games use
the same assets in `public/icons/`.

```ts
import { byId, displayName, guessFeedback, iconUrl, searchServices } from './catalog';

const service = byId.get('azure-functions')!;
const label = displayName(service); // Functions
const image = iconUrl(service); // respects the Vite deployment base
const alternatives = searchServices('AKS');
const overlap = guessFeedback(service.id, 'azure-container-apps').sharedCategories;
```

Use `services` for text games, `servicesWithIcons` for visual games, `iconKey`
to deduplicate shared artwork, `categories` for the filter list, and `Service`
as the TypeScript type. React views can render `<ServiceIcon service={service}/>`
from `src/components.tsx`. For another project, take `catalog.ts`,
`data/catalog.json`, `public/icons/` and the third-party notices together;
`iconUrl(service, '/assets/')` can override the public base directory.

AzConnect boards in `src/data/azconnect-{a,b}.json` reference services by ID.
Keep board order stable for practice links. Tests check the IDs, group uniqueness,
and completion of each board. Review theme clarity by hand when adding boards.

## Catalog and scraper

The initial catalog includes **200 distinct products** from Microsoft's current
[Azure product directory](https://azure.microsoft.com/en-us/products/). Every
published product card with a description and product link is imported;
repeated cards are deduplicated by URL and their categories are merged.
The description clue uses the complete summary published in this directory,
rather than an entire product page, with answer words hidden during play.

**180 products have matched official icons** from the architecture icon pack or
Microsoft's documentation hub. Products without matched icons are still
searchable, but cannot be puzzle answers. Search results never show icons;
icons appear in the first puzzle clue and beside submitted guesses. Service
directory icons stay hidden until today's daily puzzle is completed, whether
won or lost. Practice completion does not unlock them, and they lock again at
00:00 UTC. Once unlocked, directory entries without a matched official icon use
the bundled fallback.
This catalog reflects Microsoft's published directory, including related
developer products. It is not a list of every Azure resource-provider type.

```sh
npm run catalog:refresh           # Download current official sources and regenerate
npm run catalog:refresh -- --cached  # Reuse cached sources when adjusting mappings
```

- `scripts/scrape-catalog.mjs`: repeatable import, source metadata, validation.
- `scripts/icon-mapping.json`: reviewed icon mappings and search aliases.
- `src/data/catalog.json`: committed catalog snapshot; no runtime scraping.
- `src/data/daily-pool.json`: frozen answer IDs, initially generated by the scraper.
- `public/icons/`: self-hosted, unmodified official icons and one original fallback.

The answer pool is shuffled deterministically in cycles; no answer repeats
within a cycle. **Do not regenerate the frozen daily pool after launch:** doing
so changes existing dates' answers. Add new services to practice freely; use
a new versioned schedule with a future activation date for new daily pools.
If a scrape removes or renames a frozen ID, it fails rather than silently
breaking the schedule. Preserve IDs and review renames before committing.
Some services share official icons; the later clues distinguish them.

Scraper output and all source changes are reviewed and committed explicitly.
Deployments build the committed snapshot rather than fetching a moving catalog.

## GitHub Pages

`.github/workflows/deploy.yml` runs tests, builds, runs desktop/mobile browser
tests, and deploys `dist/` on pushes to `main`. Enable **Settings → Pages →
Source → GitHub Actions**. Pull requests run checks without deploying.

Vite uses a relative base (`./`), so assets work at `/azurdle/` and at the root
of a future custom domain. For a domain, set it in GitHub Pages, configure the
required DNS records, and add `public/CNAME` containing the domain. No application
code changes are needed.

## License and credits

Original code/artwork: MIT. Microsoft service icons and product descriptions
retain their original terms.
See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

Independent educational fan project; not affiliated with Microsoft.
