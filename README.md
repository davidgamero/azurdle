# [Azurdle.cloud](https://azurdle.cloud/)

How many Azure icons do you actually recognize?

| Play | The challenge |
| --- | --- |
| [Azurdle](https://azurdle.cloud/) | See the icon. Name the service in five guesses. |
| [AzConnect](https://azurdle.cloud/?game=azconnect) | Sort 16 services into four hidden groups. Figure out what they have in common. |
| [AzIcon](https://azurdle.cloud/?game=icons) | Know the name? Find its icon among 16 lookalikes. |
| [Cloud Weave](https://azurdle.cloud/weave/) | Find four links between service names. Spelling counts. |

Daily puzzles change at **00:00 UTC**. No account needed. Azurdle, AzConnect,
and AzIcon save progress and streaks in your browser.

## A few clues

**Azurdle:** Type a name, abbreviation, or old product name. Try `AKS` or `Azure AD`.
Tap a suggestion or press Enter to guess. Each miss or skip unlocks another clue:
category, description preview, full description, then the first letter.

**AzConnect:** Pick four services and press **Check**. “One away” means three
belong together. Solve a group to see the connection, then open **Why they
connect** for the details. Five misses end the round. The daily rotation has
110 boards.

**AzIcon:** Pick an icon to reveal its name. You get five guesses. In both
icon games, 🟩 means correct, 🟨 means a shared category, and 🟥 means no overlap.
For example, Functions and Container Apps both count as Compute and Containers.

**Cloud Weave** by Scott Hanselman: Pick four names and **Check thread**.
Think about what the services do, but also look for hidden words, initials,
and patterns. Four distinct mistakes reveal the answers. Six boards rotate
daily. **Random board** starts practice. Reloading clears your round.

## Challenge a friend

In Azurdle, AzConnect, or AzIcon, choose **Game → Practice**, then **Copy link**. Your friend gets the same
puzzle with a fresh start. Practice doesn’t touch your daily streak.

Finished the daily? **Share result** keeps the answer secret:

```text
Azurdle #20 3/5
⬜🟨🟩
https://azurdle.cloud/
```

That’s a skip, a near miss, and a win. Your turn.

## Run locally

Use Node.js 22 or newer.

```sh
npm ci
npm run dev
```

The games run in the browser with React, TypeScript, and Vite. The catalog
and icons ship with the site, so you don’t need Azure credentials.

```sh
npm test
npm run build
npx playwright install --with-deps chromium webkit
npm run test:e2e
```

The browser tests use the production build. GitHub Actions runs the checks
and deploys `main` to GitHub Pages.

## Add a puzzle or game

All four games use [the same catalog](src/catalog.ts): 200 products, 21
categories, and 180 services with matched icons.

```ts
import { byId, iconUrl, searchServices } from './catalog';

const functions = byId.get('azure-functions')!;
const icon = iconUrl(functions);
const matches = searchServices('AKS');
```

- **New game:** Use `services` for names, `servicesWithIcons` for artwork,
  `iconKey` to avoid duplicate images, and `guessFeedback` for category matches.
  React views can use [ServiceIcon](src/components.tsx).
- **New AzConnect board:** Follow [this example](src/data/azconnect-a.json).
  Write four groups, each with a label, an explanation, and four service IDs.
  Append boards in [connect.ts](src/connect.ts) to preserve practice links.
  Tests catch repeated groups, missing IDs, and alternate solutions made from
  published groups. Play the board to check for other convincing answers.
- **New Cloud Weave board:** Add four groups to [weave.json](src/data/weave.json)
  and matching rules to [weave.test.ts](tests/weave.test.ts). Each rule is
  tested against all 16 names, including the decoys.
- **Refresh services:** `npm run catalog:refresh` imports the
  [Azure product directory](https://azure.microsoft.com/en-us/products/).
  Use `-- --cached` to reuse downloads. Review [aliases and icon mappings](scripts/icon-mapping.json)
  and the generated changes before committing. Keep service IDs and the
  [frozen daily pool](src/data/daily-pool.json) stable so old links and daily
  answers still work.

## Credits

Independent fan project. Microsoft doesn’t sponsor or endorse it.
Original code and artwork are [MIT licensed](LICENSE). Microsoft’s icons,
product descriptions, and trademarks have [separate terms](THIRD_PARTY_NOTICES.md).
