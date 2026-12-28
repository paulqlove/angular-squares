# ESPN score functions

Live quarter scores are written by a scheduled Cloud Function, not by each open browser. The function is **not** deployed by GitHub Actions. Paul deploys it by hand.

Project: `squares-4e4f7` (Blaze, Realtime Database). The Admin SDK writes scores and bypasses security rules.

## Deploy

`serverScoring` is `false` in both environment files. Merging this change leaves the browser ESPN poller in place. Turn the poller off only after the function is live.

From the repo root, with the Firebase CLI logged in as a project owner:

1. Deploy the function. This does not deploy Hosting.

```bash
cd functions && npm ci && npm test && cd ..
firebase deploy --only functions --project squares-4e4f7
```

2. Set `serverScoring` to `true` in `src/environments/environment.ts` and `src/environments/environment.prod.ts`.

3. Merge that flag change, or redeploy hosting so the built client picks it up. Until that hosting release is live, browsers keep writing scores.

That functions command deploys `syncEspnScores` only. It does not change the GitHub workflows. Those workflows (`firebase-hosting-pr.yml`, `firebase-hosting-merge.yml`) stay hosting-only. Do not add a functions deploy step to them.

`firebase.json` runs `npm run build` in `functions/` before a functions deploy. The runtime is Node 20 (`functions/package.json` `engines.node`).

To turn the browser poller back on later, set `serverScoring` to `false` again and redeploy hosting. The function can stay deployed.

## What the function does

`syncEspnScores` runs every minute (`onSchedule`, `every 1 minutes`, `us-central1`, 256MiB, 0.167 vCPU, 30s timeout, max 1 instance).

1. Read `liveGames/{espnId}/{boardId}`. If that node is empty, it returns without calling ESPN.
2. Group the rows by sport and fetch the ESPN scoreboard **once per league** (NFL, NBA, NCAA football, UFL, WNBA, AFL). Two boards linked to the same ESPN id share that one response.
3. For each linked `games/{id}`, compute cumulative quarter scores and winners with the same rules as `syncFromEspn()` / `calculateWinnersFromEspn()`:
   - Linescores are per quarter. The board stores running totals in `scores.q1`–`scores.q4`.
   - When ESPN says the game is final, `q4` is the final total (overtime and a 3-period game included).
   - Q1–Q3 winners are set only after that period has passed. The Q4 winner is set only when ESPN marks the game completed.
   - The winning square is `awayNumbers[row] === awayScore % 10` and `homeNumbers[col] === homeScore % 10`. The key is `row-col`. An open square or an unrandomized board produces no winner.
4. Write `scores`, `winners`, and `espnLive` (clock, period, status, per-quarter linescores for the Box Score tab) only when the new value differs.
5. When the game is final, the same update deletes `liveGames/{espnId}/{boardId}` so the function stops fetching it. A final game that is already stored is removed from the index even if the scores did not change.

Games that are linked but not on the current league scoreboard are left in the index and skipped until ESPN lists them.

## Index

```
liveGames/{espnId}/{boardId}: { sport: "nfl" | "nba" | "ncaaf" | "ufl" | "wnba" | "afl" }
```

The client maintains this when a board is created with an ESPN game, when the dashboard saves a new or cleared link, and when a board is deleted. Owners and managers may write only their own board id. Clients cannot read the index. The Admin SDK can.

Boards linked before this shipped are added the next time the owner opens the dashboard or the game page. Until that happens the function does not know about them.

Clearing the ESPN game on edit (switching sport, which clears the selection, then saving) removes `espnEventId` and the index row. Manual score entry on a board with no ESPN link is unchanged.

## Client flag

`environment.serverScoring` defaults to `false` in both `environment.ts` and `environment.prod.ts`. Both files talk to `squares-4e4f7`. Leave the flag false until `firebase deploy --only functions` has succeeded, then set it to `true` and merge or redeploy hosting.

When the flag is false, the 30-second browser poller (`syncFromEspn`) writes scores, which is the current behavior.

When the flag is true, the game page does not poll ESPN to write scores. It still listens to Realtime Database. The Box Score tab uses `espnLive` from the function. If that snapshot is not there yet, the page fetches ESPN once for display and does not write. With the flag true and the function not deployed, linked boards stop receiving scores.

## Tests

```bash
cd functions && npm test
```

`scoring.test.ts` covers cumulative scores, overtime and 3-period finals, quarter completion, last-digit winners, and write-if-changed. `sync.test.ts` covers one fetch per league, deduped ESPN ids, and dropping a final game from the index.

## Cost

Cloud Scheduler cannot run faster than once a minute. One job is inside the 3 free jobs per billing account ($0.10 per extra job per month).

A tighter loop would mean keeping the instance awake between polls. At 256MiB and 0.167 vCPU, staying up for the whole minute is about 670,000 GiB-seconds and 450,000 vCPU-seconds a month. That is past the Cloud Run free tier (360,000 GiB-seconds and 180,000 vCPU-seconds on request-based billing) by roughly **$7/month**, almost all of it idle time. One short run per minute stays in the free tier, and football scores do not need a faster tick.

Expected bill for this app: **$0/month**.

| Piece | This function | Free tier |
| --- | --- | --- |
| Invocations | ~44,600 / month | 2,000,000 |
| CPU | ~2,200 vCPU-seconds when the index is empty (~0.3s each). A few thousand more on game days. | 180,000 vCPU-seconds |
| Memory | ~3,300 GiB-seconds when idle | 360,000 GiB-seconds |
| Scheduler | 1 job | 3 jobs |
| Realtime Database | One small index read per minute, plus a game read only while a board is linked. Writes happen when a score, winner, or clock actually changes. | 10 GB downloaded |

ESPN egress is the only line that can leave the free tier, and only if a board stays linked all month. One league scoreboard (~150KB) every minute is about 6GB, just over the 5GiB outbound allowance, on the order of **$0.20**. Five leagues linked every minute of the month would be a few dollars. A normal NFL Sunday is tens of megabytes. Off-season minutes do not call ESPN.

Prices checked against [Cloud Run request-based billing](https://cloud.google.com/run/pricing), [Cloud Scheduler](https://cloud.google.com/scheduler/pricing), and the [Cloud Run functions free tier](https://cloud.google.com/functions). Region is `us-central1`.

## Auto-manage (Season Pass)

A separate scheduled job, `runAutoManage` (every minute, `functions/src/auto-manage-run.ts`), runs Auto-manage. Before it locks a board it checks the linked game's kickoff with ESPN. A host switches it on per board (create form, game page Edit game, dashboard Edit game; a linked ESPN game is required). The app saves the picked game's kickoff plus 5 minutes as `games/{id}/autoManage = { enabled, resize, runAt }` and as `autoManageQueue/{id} = runAt`, so the job only reads queue rows whose time has come (`orderByValue().endAt(now)`, indexed with `.indexOn: [".value"]`). Until ESPN sets a kickoff time there is no `runAt`, and the queue row only says when to look.

When a row is due the job writes once: `isLocked`, then (when `resize` is on, the numbers are not drawn and the picks fit) a smaller `boardSize` with the squares reshuffled at random, then `homeNumbers`/`awayNumbers`/`isRandomized`, and it removes the queue row. It always ends by writing `games/{id}/autoManageResult` (`done`, `skipped` or `missed` with a note); a board with a result is never touched again. The host cancels by switching it off, which clears the fields and the queue row. An empty board is left open. If the job is down for more than 90 minutes past `runAt`, the run is recorded as `missed` and nothing is locked. A queue row with no matching board, or whose board has Auto-manage off, is just removed.

**Following the kickoff (`functions/src/kickoff.ts`).** Just before a board runs, and once an hour for boards due in the next 48 hours, the job reads the linked game's ESPN summary (one request per game) and compares:

- Time not set (`timeValid: false`, which comes with a midnight ET stand-in date): the board never locks. Any saved `runAt` is removed, and once its day has come it is looked at again every hour.
- Time set or moved: `runAt` and the queue row move to the real kickoff plus 5 minutes.
- ESPN can't be reached: the saved `runAt` stands, so a normal board still locks on time.

This also corrects boards saved with the stand-in before Dec 28, 2026, with no data change. It runs after kickoff on purpose: boards often fill right at kickoff and the numbers are not drawn yet, so nothing is lost.

Switching it on needs an admin, an active Season Pass or an active gifted pass: `database.rules.json` checks that when `games/{id}/autoManage` is written. Deploy rules (`firebase deploy --only database`) before the app, and the job with `firebase deploy --only functions:runAutoManage`. The job does not re-check the pass, so a pass that expires after the switch was turned on still runs that one board. It adds one Cloud Scheduler job.

## Guest sign-in keeps the guest's squares (Nov 8, 2026)

A guest is a Firebase anonymous account, and their squares are recorded under that uid (`playerUserIds`). Signing in used to create a new account and strand those squares. Now sign-in attaches Google or the emailed link to the guest's own account (`linkWithPopup` / `linkWithCredential`), so the uid and the squares stay theirs (`src/app/core/utils/auth-link.ts`).

- **Emailed links work once, and a failed attempt to attach one uses it up.** So `sendSignInLink` adds `acct=1` to the link when the address already has an account and `acct=0` when it does not (`getUserByEmail`), and the app only attaches a guest when the link says `acct=0`. A link without the hint (sent before it existed, or while the function is not yet deployed) is never linked, so the app is safe to deploy before the function. If an account appears between sending and opening, the person sees "link used up, ask for a new one" and the guest stays signed in. The hint only goes to the address's owner. Deploy the function with `firebase deploy --only functions:sendSignInLink`; until it is deployed, guests signing in by email behave as before (no linking). Google linking does not depend on it.
- **Google that already has an account** signs into that account, and the guest's earlier squares stay on their boards under the typed name but are not reachable from the account.
- Tests: `npm run test:auth` runs the real sign-in logic against the real Firebase Auth SDK and the Auth emulator (no Java needed). `npm run test:rules` covers the database side. `ng test` and `functions` tests cover the rest.

## Link previews (Nov 15, 2026)

`gamePreviewImage` (HTTPS, `functions/src/preview-*.ts`) draws a board's link-preview picture: the dashboard Grid card at 1200x630, light or dark, per Creative's spec in the engineering channel (`engineering/share-preview/`).

- **URL:** `/og/game/{id}/{light|dark}-{version}.png`. The version is a short hash of name, teams, size, open count and state (`previewVersion`). It only changes the URL so chat apps that cache per URL (Slack, Facebook, Discord) fetch a fresh picture once the board changes; the picture is always drawn from the board as it is now.
- **Reads:** only `name`, `boardSize`, `isLocked`, `awayTeam`, `homeTeam`, `espnSport`, `espnEventId` and `selectedSquares` (counted, names never drawn).
- **Logos:** NFL teams by code from ESPN's team endpoint; other leagues from the linked game's ESPN summary. Logos must be on ESPN's image host and are inlined before drawing. If ESPN or a logo fails, the row shows the code alone.
- **Rendering:** `satori` lays the card out and `@resvg/resvg-js` turns it into a PNG. Fonts are TrueType copies of the site fonts in `functions/fonts/`. The renderer is imported on first request, so the score jobs' cold starts don't load it.
- **Caching:** `public, max-age=3600, s-maxage=86400`. If drawing fails, the request redirects to `/assets/og-image.png`.
- **Deploy:** `firebase deploy --only functions:gamePreviewImage`. Nothing serves it until the Hosting rewrite for `/og/game/**` ships (a later PR), so deploy the function before merging that.

`gamePage` (HTTPS, `functions/src/preview-page.ts`) serves every `/game/{id}` page once Hosting rewrites `/game/**` to it. It fetches the site's own `game.html` from the same host (the live site or a preview channel, nothing else), and swaps in the board's name as `og:title`/`twitter:title`, the picture URL as `og:image`/`twitter:image`, and alt text with the open count. Host-typed text is HTML-escaped. A missing board gets the plain shell; if `game.html` can't be fetched it answers 502. The theme comes from the share link (`?theme=dark`), light otherwise.

- **Cost and speed:** every game page view now runs this function (one small read and one fetch of `game.html`). Warm, that adds tens of milliseconds; a cold start adds about a second. Invocations stay far inside the free tier. `minInstances: 1` would remove cold starts but bills an always-on instance, so it is left off.
- **Deploy order:** `firebase deploy --only functions:gamePage,functions:gamePreviewImage` **before** merging the Hosting rewrite. Preview channels call the live functions, so the rewrite PR's preview only works after this deploy, and merging it first would break every game link.

## Season Pass checkout (Stripe, Nov 18, 2026)

Two functions sell the $5.99 Season Pass through Stripe Checkout with Managed Payments (Stripe is the seller of record and handles sales tax; the price is tax-inclusive). Every pass ends June 30 of the season it is bought in.

- **`createCheckoutSession`** (callable): a signed-in, non-guest host with no running pass (paid or gifted) gets a Stripe Checkout URL. It never grants anything.
- **`stripeWebhook`** (HTTPS): checks Stripe's signature, then on `checkout.session.completed` or `checkout.session.async_payment_succeeded` (paid) writes `purchases/{sessionId}` once and sets `entitlements/{uid}` to `{ plan: 'season', expiresAt: July 1 }`. On a full `charge.refunded` it marks the purchase refunded and ends the pass now, unless the host's pass no longer comes from that purchase. Partial refunds change nothing. Repeated or out-of-order events are safe.

Logic: `functions/src/season-pass.ts` and `stripe-events.ts` (pure, unit-tested); Stripe calls in `stripe-checkout.ts`, loaded on first use.

**One-time setup (Paul, in Stripe test mode first):**
1. Activate Managed Payments (Settings, Managed Payments).
2. Create the product "Season Pass" with a one-time $5.99 USD price, tax behavior **inclusive**, and a tax code marked eligible for Managed Payments. Copy its `price_...` id.
3. Add a webhook endpoint `https://us-central1-squares-4e4f7.cloudfunctions.net/stripeWebhook` with events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `charge.refunded`. Copy its signing secret.
4. From the repo on `main`: `npx firebase-tools functions:secrets:set STRIPE_SECRET_KEY --project squares-4e4f7` and `npx firebase-tools functions:secrets:set STRIPE_WEBHOOK_SECRET --project squares-4e4f7` (each prompts for the value; nothing is stored in the repo).
5. `npx firebase-tools deploy --only database,functions:createCheckoutSession,functions:stripeWebhook --project squares-4e4f7`. The first deploy asks for `STRIPE_PRICE_ID` and saves it in `functions/.env.squares-4e4f7` (not a secret). Paste the price id from step 2 there, the one that starts with `price_`; checkout refuses anything else and logs why.

The browser needs no Stripe key: it calls `createCheckoutSession` and goes to the returned URL. For live mode, repeat steps 2 to 4 with live keys, then redeploy.

The buy button follows `checkoutEnabled` in `src/environments/` (on since Nov 18, 2026, so testers can buy). While the functions hold test keys, only Stripe's test cards work and nobody is charged; once live keys are set, it sells for real. To hide it again, set the flag to false; the admin still sees it.
