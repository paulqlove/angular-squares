# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

**Before any UI work (design or build), read [docs/ux-rules.md](docs/ux-rules.md) and [docs/DESIGN.md](docs/DESIGN.md).**

## Project Overview

Football Squares (Super Bowl Squares) - A real-time multiplayer game for managing squares pools. Built with Angular 17 (standalone components), Firebase (Auth + Realtime Database), and Tailwind CSS.

## Commands

```bash
npm start          # Dev server at localhost:4200
npm run build      # Production build to dist/angular-squares/
npm test           # Run Karma + Jasmine tests
```

**PR screenshots (dev only, Linux):** `node scripts/screenshot.mjs <url> <out-prefix> [--dark]` saves `<out-prefix>-phone.png` (412 px wide) and `<out-prefix>-desktop.png` (1440 px). Install Chromium first with `npm i --no-save @sparticuz/chromium` (kept out of package.json so CI never downloads it). The script drives it over Chromium's DevTools protocol, with no driver package, so it takes a still of a page as it loads: no taps, scrolling or sign-in. Point it at a local build (`npm run build`, then serve `dist/angular-squares/browser`) or a PR preview. Previews use the live database, so only open pages; never script writes.

## Architecture

### Directory Structure
- `src/app/core/` - Singleton services (AuthService, GameService) and route guards
- `src/app/features/` - Feature pages (welcome, dashboard, super-bowl-squares)
- `src/app/components/ui/` - Reusable UI components (toggle, dialog)
- `src/app/shared/` - Shared directives and utilities

### Key Services
- **AuthService** (`core/services/auth.service.ts`) - Firebase Auth + cookie-based guest mode. Uses Angular Signals for state.
- **GameService** (`core/services/game.service.ts`) - Multi-game CRUD with Firebase Realtime DB. Games stored at `games/{gameId}`, user index at `users/{userId}/games/`.
- **EspnService** (`core/services/espn.service.ts`) - Fetches live NFL scores from ESPN public API. No auth required.

### SSR Hydration Pattern (Critical)
Services use **lazy initialization** for Firebase objects to handle Angular SSR hydration:

```typescript
// DON'T: Constructor-based init breaks on hydration
private db!: Database;
constructor() {
  if (this.isBrowser) this.db = getDatabase(...); // Only runs during SSR, not client hydration
}

// DO: Lazy getter ensures init happens on first client-side use
private _db: Database | null = null;
private get db(): Database {
  if (!this._db && this.isBrowser) {
    this._db = getDatabase(...);
  }
  return this._db!;
}
```

**Why**: During SSR, `isBrowser` is `false` so Firebase isn't initialized. When Angular hydrates on the client, it reuses the same service instance without re-running the constructor, leaving Firebase undefined.

### State Management
- **Signals** for auth state and UI state (modern Angular approach)
- **RxJS BehaviorSubject** for game state subscriptions
- Local class properties for component state

### Routing (`app.routes.ts`)
- `/` - WelcomeComponent (redirects authenticated users via guestGuard)
- `/create` - CreateGameComponent (public, noindex). Set up a board signed out; Create opens the sign-in dialog, saves the entries (`qs_create_draft`, 2 h) and the dashboard finishes the create after sign-in
- `/tv/:token` - PresentComponent in kiosk mode (public, noindex): rotates the boards a host published with **Copy TV link** (`tvLinks/{token}`), at the interval the host chose; no sign-in or controls on the TV
- `/dashboard` - DashboardComponent (requires auth via authGuard)
- `/game/:gameId` - SuperBowlSquaresComponent (public access)

### Route Guards (`core/guards/auth.guard.ts`)
- `authGuard` - Requires authentication
- `guestGuard` - Redirects logged-in users away from welcome page
- `gameCreatorGuard` - Only authenticated non-guests can create games

## Code Organization

Engineering rules live in two skills: [quarterscore-engineering](.claude/skills/quarterscore-engineering/SKILL.md) for any code change (architecture, size limits, performance, security, tests, definition of done), and [consolidator](.claude/skills/consolidator/SKILL.md), the reviewer run on every PR before Paul sees it.

Follow the section-based structure in `instuctions.md`:
1. Constructors
2. Public Properties (alphabetical)
3. Public Functions (alphabetical)
4. Protected Properties/Functions
5. Private Properties/Functions (alphabetical)

Use access modifiers and type declarations on all properties/functions.

## Styling

Tailwind CSS with custom design tokens in `tailwind.config.js`:
- Semantic colors: `bg-page`, `bg-card`, `text-default`, `text-muted`, `border-default`
- Player colors: 31 color variants (bg-red-200, bg-blue-200, etc.) safelisted for dynamic assignment

## Firebase Structure

```
games/{gameId}/
  name, ownerId, ownerName, createdAt
  selectedSquares: { "row-col": "playerName" }
  homeNumbers/awayNumbers: number[]
  scores: { q1, q2, q3, q4 }
  playerColors, winners, paidPlayers
  paidSquares: number[] (by position in paidPlayers: squares that name held at the host's Confirm; more now = Unconfirmed)
  homeTeam, awayTeam, hostNote (free-text host note, max 140)
  isLocked, isRandomized, pricePerSquare
  quarterSplit (optional custom split), emptyQuarterRule: 'final' | 'redistribute' (default 'final')
  espnEventId: string (optional - links to ESPN game for live scores)
  espnLive: clock, period, status, per-quarter linescores (written by Cloud Functions)

  openListId (the board's More list: one of the owner's groups or their No group key)
  startedAt (when the board was last reset or cleared; a new game toward the season)

users/{userId}/games/{gameId}/
  createdAt, name
users/{userId}/seasonWelcomeSeen: true  (the Season Pass host closed the dashboard's one-time welcome dialog)

activeBoards/{uid}: gameId  (a free host's one active board; set in the same write as the create, never cleared; rules in database.rules.notes.md)

groupLists/{ownerId}/  ungrouped (write-once key), groups/{groupId}: { name, createdAt }  (owner + co-hosts read)
coHosts/{ownerId}/{uid}: true  (owner writes when assigning a co-host)
openLists/{listId}/{boardId}: ownerId  (shown boards; read one list by key, never listable)

seasonGames/{ownerId}/{season}/{gameId}_{startedAt}: true  (free host's games with players this season; owner adds, never removes)

liveGames/{espnId}/{boardId}/
  sport

purchases/{checkoutSessionId}: { uid, amount, currency, paymentIntentId, createdAt, expiresAt, status: 'paid' | 'refunded' }  (Season Pass sales; written only by the stripeWebhook function, admins read)
```

## Game Logic

- **Square selection**: Key format is `"row-col"` (e.g., "3-7")
- **Winner calculation**: Match last digit of each team's score to row/column numbers
- **Points split**: Q1: 20%, Q2: 20%, Q3: 20%, Q4: 40% of the board total (points, never money)
- **Empty quarters**: a finished quarter whose winning square is unclaimed moves its points per `emptyQuarterRule` (`effectiveQuarterShares` in `core/plans.ts`). `final` rolls them into Q4, and an empty Q4 is split among the other quarters. `redistribute` splits them across the other quarters in proportion to their shares. `database.rules.json` validates the field; CI deploys hosting only, so deploy rules separately
- **Probability heatmap**: Historical NFL data in `features/super-bowl-squares/utils/probability.utils.ts`

## ESPN Live Scores

Game owners can link a board to an ESPN game. `environment.serverScoring` defaults to false, so the browser poller in `syncFromEspn()` keeps writing scores. After `syncEspnScores` in `functions/` is deployed, set the flag to true and redeploy hosting. Deploy steps: [docs/FUNCTIONS.md](docs/FUNCTIONS.md). Do not add functions to the GitHub hosting workflows.

- **API**: `https://site.api.espn.com/apis/site/v2/sports/football/nfl/scoreboard` (public, no auth). The function fetches this once per league per minute.
- **Index**: `liveGames/{espnId}/{boardId}` so the function does not scan every game. Maintained on link, unlink, and delete.
- **Linking**: Owner links an ESPN game from the **dashboard** (game create/edit form)
- **Box Score tab**: Game page displays live scores on the **Box Score** tab with quarter-by-quarter scores and status indicator (`espnLive`)
- **Pro Bowl handling**: The client and the function share `syncFromEspn()`'s rule: per-quarter linescores accumulate into q1–q4, and a final game stores the ESPN final total in q4.

## Documentation

- [Enhancement Plan](@./ENHANCEMENT_PLAN.md) - Full roadmap with technical specs
- [TODO](@./docs/TODO.md) - Current task tracking
- [Future Features](@./docs/FUTURE.md) - Product roadmap and monetization tiers
- [Weekly report](@./docs/REPORTS.md) - One command for the board's metrics (`node scripts/report/report.mjs`), optional Google Analytics and Search Console
- [Checking signups](@./docs/CHECKING_SIGNUPS.md) - How to read Notify-me signups and upgrade-dialog views (fake-door test)

## Deployment

- **Platform**: Firebase Hosting, project `squares-4e4f7` (custom domain: quarterscore.com)
- **Base href**: `/` (critical — custom domain serves from root, not a subdirectory)
- **Build command**: `npm run build` outputs to `dist/angular-squares/`
- **Deploy**: merging to `main` runs `.github/workflows/firebase-hosting-merge.yml`, which builds and deploys to the `live` channel. PRs get a preview channel from `firebase-hosting-pr.yml`. There is no manual deploy command, and `ng deploy` / GitHub Pages is no longer used.
- **Prerender routes**: `npm start` and builds run `scripts/build-content.mjs`, which fails on any route it doesn't know. Add client-only routes to its `clientRoutes` set.
- **AI agent files**: the same script writes `src/llms.txt` and `src/llms-full.txt` from the page data (`scripts/agent-files.mjs`). When a feature changes, update its `FACTS` list, `public/skills/football-squares/SKILL.md` and the WebApplication JSON-LD on the welcome page. The agent manifest is `public/.well-known/ard.json`, linked from `index.html` (`rel="ard ai-catalog"`). Keep `specVersion: "1.0"` and an entry `type` that both Lighthouse 13.5 and 13.6 accept (`text/markdown; profile="urn:air:agent-skills"`). Don't add `Agentmap:` to `robots.txt`: Lighthouse's robots.txt audit calls it an unknown directive and SEO drops to 92.

## Prompt Gaps

When you encounter a situation where you had to backtrack, made an incorrect assumption, or needed clarification mid-task, append an entry to `PROMPT_GAPS.md` with: what you got wrong, what assumption you made, and what instruction in CLAUDE.md would have prevented it. Write it as a suggested CLAUDE.md addition, not a bug report.

## Team

Paul's agent team (Chief of Staff, marketing, engineering, CFO, coach, skeptic, etc.) lives in the private repo `paulqlove/team-hq`. On Paul's Mac it's already available (`~/.claude/team`). In a cloud or phone session, when Paul asks for the team, a vote, or an agent: clone `https://github.com/paulqlove/team-hq` (e.g. `gh repo clone paulqlove/team-hq ../team-hq`), read its `CLAUDE.md` and `CHARTER.md`, and use the agents and skills in its `.claude/` folder. Commit and push team-hq changes there, not here.
