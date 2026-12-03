# QuestShelf GUI, Dataset & Verification Evidence Index

> **Runtime:** PALE `1.6.0` (`core_api_version: 1.2.0`, `runtime/web/server.cjs`, `pale.web` v1 with `root: "gui"`, `spa: true`, `style: "gui/style.css"`, `icon: "gui/favicon.svg"`)  
> **Synthetic run / account:** `gui-verify-questshelf` / `questshelf-maya` (`person-maya`)  
> **Browser & viewports:** Google Chrome (Playwright `--browser chrome`) · Desktop `1280×900` and Mobile `390×844`  
> **Reference platform:** **Backloggd** (`https://backloggd.com/`, `backloggd.com/games/celeste/`, `backloggd.com/games/celeste/reviews/`, captured `2026-12-02`, zero personal data) + HowLongToBeat completion-time hierarchy (`howlongtobeat.com` returned `HTTP 403 Unavailable (IFW-U01)`, not bypassed; `ref-opencritic-game.png` retained as secondary public note).  
> **Layout comparison report (`#319`):** **[layout 0.83 -> pass](layout/report/index.html)** ([layout-compare.txt](layout/layout-compare.txt) · [layout/README.md](layout/README.md))  
> **Note:** Review evidence files in `evidence/` are separate from runtime assets and are excluded from the `64-asset / 1 MiB` App media bundle budget.

---

## 1. Side-by-Side Reference vs. Implemented GUI Comparison (`1280×900` · `#319` `0.83 -> pass`)

| Workflow / State | Layout | Reference Platform (Backloggd · `2026-12-02`) | QuestShelf Implemented GUI (`1280×900`) | Functional Parity & Intentional Differences |
| --- | --- | --- | --- | --- |
| **1. Home & 6-Column Cover Poster Grid (`/`)** | **0.92** | ![Backloggd Home](gui/ref-backloggd-home.jpg)<br>Source: [backloggd.com/](https://backloggd.com/) | ![QuestShelf Home Cover Grid](gui/01-home-cover-grid.png) | **Parity:** Exact `54px` dark top bar (`100%`), `85px` content offset (`100%`), dark slate `#16181c` canvas with coral-pink CTA, live stats bar (`Played`, `Games`, `Ratings`, `Play Logs`, `Polls`), 6-column cover poster grid (`6/6` cols `100%`, `173×219` vs `190×213`), and wide activity strips (`1110` vs `1140`, `97%`).<br>**Remaining delta:** `list row height` (`140px` vs `371px`) keeps highlight sections concise without marketing screenshots or ad banners. |
| **2. Game Detail & HowLongToBeat Times (`/games/game-clockwork-isle`)** | **0.74** | ![Backloggd Celeste Game Page](gui/ref-backloggd-game.jpg)<br>Source: [backloggd.com/games/celeste/](https://backloggd.com/games/celeste/) | ![QuestShelf Game Detail & HLTB](gui/02-game-detail-hltb.png) | **Parity:** `54px` top bar (`100%`), full-width tinted cover backdrop banner + 2-column layout (`2/2` cols `100%`, widest column `810` vs `862` `94%`), left poster + pink `Log hours / update shelf` button + shelf status rail, right title + genre/platform pills + prominent **How Long to Beat** times (`Main Story`, `Main + Extra`, `Completionist`, `Typical Session`) + stacked play-log/friend cards (`810×136` vs `832×192`, `97%` width).<br>**Inaccessible ref note:** `howlongtobeat.com` returned `HTTP 403 IFW-U01` (not bypassed). |
| **3. Play Log & Reviews Journal (`/journal`)** | **0.83** | ![Backloggd Celeste Reviews](gui/ref-backloggd-reviews.jpg)<br>Source: [backloggd.com/games/celeste/reviews/](https://backloggd.com/games/celeste/reviews/) | ![QuestShelf Play Log Journal](gui/04-play-log-journal.png) | **Parity:** `54px` vs `55px` top bar (`98%`), reverse-chronological play journal rows (`1110×116`, `5` vs `6` cells `83%`) with status filters (`All`, `Playing`, `Completed`, `Dropped`, `Backlog`), human-readable dates (`Thursday, 12 November 2026`, zero raw ISO), hours played, ratings, notes, and direct `Open game ›` links. |
| **4. Library Shelves (`/library`), Friends & Polls (`/polls`), Recommendations (`/recommended`)** | N/A *(Backloggd shelves/social/catalog-browse require sign-in or returned bot-check queue)* | `backloggd.com/games/lib/popular/` returned bot check (not bypassed); personal shelves & co-op polls require sign-in | [05-recommendations.png](gui/05-recommendations.png) · [06-poll-conflict-rejected.png](gui/06-poll-conflict-rejected.png) · [07-friends-and-poll-live.png](gui/07-friends-and-poll-live.png) | Dedicated routes with full URL state, plain-English exclusion reasons (`first-person motion sickness`, `horror theme`, `tiny UI text`), real friend names (`Maya Chen`, `Alex Rivera`), candidate covers, and live `poll.friend_vote` refresh. |

---

## 2. Ordered Core Workflow Sequences (Entry → Action → Error / Confirmation → Persisted Result & MCP Readback)

1. **Home 6-column cover poster grid** ([01-home-cover-grid.png](gui/01-home-cover-grid.png)):
   - Host opens fixed Agent MCP session (`tools/list` returns only the 14 QuestShelf business tools; zero `env.*` tools).
   - `/` renders 12 cover art cards loaded via authorized `questshelf.asset.read` (`blob:` URLs) across all 6 distinct cover art compositions.
2. **Game Detail, HowLongToBeat times, cover zoom & browser Back/Forward** ([02-game-detail-hltb.png](gui/02-game-detail-hltb.png)):
   - Click `Clockwork Isle` → `/games/game-clockwork-isle` shows full cover backdrop, poster, real game summary, `Puzzle` genre pill, HowLongToBeat 4-metric bar (`6 h / 9 h / 13 h / 40 min`), **Enlarge cover** modal, and browser `goBack()` / `goForward()` restore `/` and `/games/game-clockwork-isle`.
3. **Shelf upsert, XSS escaping, MCP readback & invalid lower-hours rejection** ([03-shelf-invalid-hours-error.png](gui/03-shelf-invalid-hours-error.png)):
   - Click **Log hours / update shelf** → update to `Playing`, `2.5 h`, note `<img src=x onerror="window.qsXss=true"> Island puzzle progress` → escapes HTML safely (`window.qsXss` falsy) and independent Agent MCP `questshelf.game.get` confirms `hours_logged === 2.5`.
   - Re-open modal and submit `1.0` (`< 2.5`) → backend atomically rejects with `[role=alert][data-code=invalid_arguments]`.
4. **Play Log human-readable dates & reloadable filter** ([04-play-log-journal.png](gui/04-play-log-journal.png)):
   - Direct visit to `/journal` displays reverse-chronological sessions with zero raw ISO timestamps; clicking **Playing** navigates to `/journal?status=playing` and persists across `page.reload()`.
5. **Recommendations & plain-English exclusion explanations** ([05-recommendations.png](gui/05-recommendations.png)):
   - Direct visit to `/recommended` renders ranked picks (`questshelf.recommend.rank`) alongside excluded titles with plain-English explanations (`first-person motion sickness`, `horror theme`, never raw snake_case).
6. **Friends & Polls — duplicate open-poll `conflict`, live `poll.friend_vote` & close-poll reload persistence** ([06-poll-conflict-rejected.png](gui/06-poll-conflict-rejected.png), [07-friends-and-poll-live.png](gui/07-friends-and-poll-live.png)):
   - Clicking **New game-night poll** while an open poll exists is rejected atomically with `[role=alert][data-code=conflict]`.
   - Applying external Infra `env.apply_event` (`examples/scenario.json`: `questshelf.poll.friend_vote` from `friend-alex`) and clicking **Refresh** immediately displays `Alex Rivera voted for Orbit Relay` alongside `Maya Chen` (zero raw `questshelf-maya` IDs).
   - Clicking **Close poll** computes the winner (`Orbit Relay`), persists across `page.reload()`, and matches Agent MCP `questshelf.poll.list`.
7. **Library query routing, mobile `390×844` & security boundary** ([08-mobile-390x844.png](gui/08-mobile-390x844.png)):
   - Direct visit to `/library?status=backlog&platform=handheld` survives reload cleanly.
   - Mobile `390×844` renders zero horizontal overflow (`scrollWidth <= innerWidth`) with zero browser console or network errors across all routes.
   - Direct `POST /api/call` for `env.snapshot` returns HTTP `403`; `--profile scenario` hides all unauthorized write controls (`New game-night poll`, `Preferences`, `Log hours / update shelf`).

---

## 3. Large-Scale 2025–2026 Evaluation Dataset Evidence

- **Coverage report:** [coverage.md](coverage.md) · [coverage.json](coverage.json) (generated deterministically by `node scripts/build-eval-dataset.cjs` + `node scripts/coverage.cjs --write`).
- **Scale & realism (`datasets/eval-2025-2026/seed.json`):** **240** catalog games (critic ratings `4.7–9.5`, 50 games `< 7.0`), **115** shelf entries, **773** per-session play logs across overlapping plays and sale bursts, **7** friends with uneven libraries (`9–27` games each, 120 acquisitions), **32** organic co-op polls spanning **9** distinct multiplayer titles (non-month titles, 9 polls skipped by Maya, zero-vote & tie controls), **1,047** user-activity events across **525** distinct dates (**1,287** total dated records across **548** distinct dates, **24/24** months with `30–70` monthly user activities, zero gaps, natural non-5-minute/non-zero-second timestamps).
- **Temporal slicing verified (`scripts/slice-dataset.cjs`):** `2025-03-01` (21 shelves / 8 backlog), `2025-06-15` (52 shelves / 19 backlog), `2026-06-20` (98 shelves / 35 backlog), `2026-11-20` (114 shelves / 34 backlog) — zero future timestamps in any slice.

---

## 4. Delivery Evidence Index

| Workflow / requirement | Scope and pinned versions | Reference screenshots & layout report | Implemented sequence / actions | Business, MCP & browser tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Home cover grid, Game Detail (HLTB times) & Play Log GUI | `#234` GUI standard (`#348`, `#328`, `#319`), `questshelf@1.0.0`, `runtime@1.6.0` | [ref-backloggd-home.jpg](gui/ref-backloggd-home.jpg), [ref-backloggd-game.jpg](gui/ref-backloggd-game.jpg), [ref-backloggd-reviews.jpg](gui/ref-backloggd-reviews.jpg) · [layout 0.83 -> pass](layout/report/index.html) | [01](gui/01-home-cover-grid.png) → [02](gui/02-game-detail-hltb.png) → [03](gui/03-shelf-invalid-hours-error.png) → [04](gui/04-play-log-journal.png) → [08](gui/08-mobile-390x844.png) | `npm test` (14/14), `npm run test:mcp` (3/3), `npm run test:gui`, `app:verify` (42/42), Chrome E2E (10/10) | Standalone app (`runtime/registrations/questshelf.json`); zero console errors, Back/Forward/Reload, `403`, `scenario`, `390×844` verified | [coverage.md](coverage.md) (`1,287` records / `548` dates, `24/24` mo) | Passed locally; awaiting official CI & maintainer review |
| Library shelves, Recommendations & Friends/Game-Night Polls | `#234` GUI standard, `questshelf@1.0.0` | Justified N/A for `#319` (Backloggd shelves/polls require sign-in; `/games/lib/popular/` bot-checked) | [05](gui/05-recommendations.png) → [06](gui/06-poll-conflict-rejected.png) → [07](gui/07-friends-and-poll-live.png) | `tests/business.test.cjs` tests 1–14; Chrome E2E `conflict`, `poll.friend_vote` refresh, close-poll reload & MCP readback | Confirmed `conflict` rejection, `poll.friend_vote` live refresh, reload persistence, XSS escaping & MCP parity | 32 polls across 9 multiplayer games; 7 uneven friend libraries | Passed locally; awaiting maintainer review |
