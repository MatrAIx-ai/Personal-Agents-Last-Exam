# QuestShelf GUI, Dataset & Verification Evidence Index

> **Runtime:** PALE `1.6.0` (`core_api_version: 1.2.0`, `runtime/web/server.cjs`, `pale.web` v1)  
> **Synthetic run / account:** `gui-verify-questshelf` / `questshelf-maya` (`person-maya`)  
> **Browser & viewports:** Chromium `156.0.8078.4` · Desktop `1280×900` and Mobile `390×844`  
> **Reference products:** **Backloggd** (`https://backloggd.com/`, captured `2026-12-01T04:16Z–04:19Z`, HTTP 200, zero personal data) and **OpenCritic** (`https://opencritic.com/game/10181/hades`, captured `2026-12-01T04:19Z`, HTTP 200) as public substitute for **HowLongToBeat**.  
> **Inaccessible reference note (`howlongtobeat.com`):** Direct public requests to `https://howlongtobeat.com/` and `https://howlongtobeat.com/game/10270` returned `HTTP 403 Unavailable (IFW-U01)` (firewall/anti-bot block). Per `docs/submission-evidence.md` §1, we did not bypass the block and instead pair **Backloggd**'s public game page (`backloggd.com/games/hades/`) + **OpenCritic**'s public game detail page (`opencritic.com/game/10181/hades`) as reviewed public substitutes while preserving HowLongToBeat's exact 3-metric completion-time hierarchy (`Main Story`, `Main + Extra`, `Completionist`) in the QuestShelf Game Detail UI.  
> **Note:** Review evidence files in `evidence/` are separate from runtime assets and are excluded from the `64-asset / 1 MiB` App media bundle budget.

---

## 1. Side-by-Side Reference vs. Implemented GUI Comparison

| Workflow / State | Reference Product (`1280×900` · `2026-12-01`) | QuestShelf Implemented GUI (`1280×900` / `390×844`) | Functional Parity & Intentional Differences |
| --- | --- | --- | --- |
| **1. Library / Shelf Cover Grid & Tabs** | ![Backloggd Home & Trending Covers](gui/ref-backloggd-home.png)<br>Source: [backloggd.com/](https://backloggd.com/) | ![QuestShelf Library & Game Detail](gui/01-library-and-game-detail.png) | **Parity:** Cover-art library browsing with `All games`, `Backlog`, `Playing`, `Completed`, and `Dropped` tabs, platform filter, search, status badges, hours played, and ratings.<br>**Intentional differences:** Uses the 20 package-local synthetic 640×360 preview covers via authorized `blob:` URLs; no login wall or social feed ads. |
| **2. Game Detail, Completion Times & Shelf Logging** | ![Backloggd Game Page](gui/ref-backloggd-game.png)<br>Source: [backloggd.com/games/hades/](https://backloggd.com/games/hades/)<br>![OpenCritic Game Detail Substitute](gui/ref-opencritic-game.png)<br>Public substitute for blocked `howlongtobeat.com` (`403 IFW-U01`): [opencritic.com/game/10181/hades](https://opencritic.com/game/10181/hades) | ![QuestShelf Game Detail & HLTB Times](gui/01-library-and-game-detail.png) | **Parity:** Prominent **How Long to Beat · Completion Times** panel (`Main Story`, `Main + Extra`, `Completionist`, `Typical session`), cover art with modal zoom & PNG download, platforms, genre, rating, description, and direct **Log hours / update shelf** modal (`questshelf.shelf.upsert`). |
| **3. Play Log (Journal) & Reviews** | ![Backloggd Reviews & Activity](gui/ref-backloggd-reviews.png)<br>Source: [backloggd.com/games/hades/reviews/](https://backloggd.com/games/hades/reviews/) | ![QuestShelf Play Log Journal](gui/03-play-log-journal.png) | **Parity:** Reverse-chronological play journal displaying human-readable dates (e.g. `Friday, 20 November 2026`, never raw ISO strings), hours played, status badges, ratings, and session notes. |
| **4. Friends & Game-Night Polls + Recommendations** | Social library/lists & discovery modelled on [backloggd.com/](https://backloggd.com/) | ![QuestShelf Friends & Poll](gui/06-friends-and-poll-live.png)<br>![QuestShelf Recommendations](gui/04-recommendations.png) | **Parity:** Shows friend names (`Alex Rivera`, `Sam Patel`, never raw `friend-alex` IDs), candidate covers, per-person votes, readable deadlines/winners, Create/Edit/Vote/Close controls + rejected states, and Recommendations with human-readable exclusion reasons (`first-person motion sickness`, `tiny UI text`, never raw snake_case). |

---

## 2. Ordered Core Workflow Sequences (Entry → Action → Error / Confirmation → Persisted Result)

1. **Library cover grid & Game Detail completion times** ([01-library-and-game-detail.png](gui/01-library-and-game-detail.png)):
   - Host starts fixed Agent MCP session (`tools/list` returns only the 14 QuestShelf business tools; zero `env.*` tools).
   - Cover artwork renders via authorized `questshelf.asset.read` (`blob:` URLs); Game Detail puts `Main Story`, `Main + Extra`, and `Completionist` hours at the top above the cover preview and specifications.
2. **Shelf upsert, XSS escaping & invalid lower-hours rejection** ([02-shelf-invalid-hours-error.png](gui/02-shelf-invalid-hours-error.png)):
   - Select `Clockwork Isle` → click **Log hours / update shelf** → update status to `Playing`, `2.5 h`, and note containing `<img src=x onerror="window.qsXss=true">` → commits cleanly and renders HTML safely as plain text.
   - Re-open modal and attempt lowering `hours_logged` to `1.0` → backend atomically rejects with `invalid_arguments`, displaying `[role=alert][data-code=invalid_arguments]`.
3. **Play Log with human-readable dates** ([03-play-log-journal.png](gui/03-play-log-journal.png)):
   - Switch to **Play log** → displays chronological sessions (`Friday, 20 November 2026`, `Thursday, 12 November 2026`, etc.) with zero raw ISO timestamps.
4. **Recommendations & readable exclusion explanations** ([04-recommendations.png](gui/04-recommendations.png)):
   - Switch to **Recommended** → displays ranked picks (`questshelf.recommend.rank`) alongside excluded games and plain-English reasons (`first-person motion sickness`, `horror theme`, `tiny UI text`).
5. **Friends & Polls — duplicate open-poll rejection, external `poll.friend_vote` event refresh & reload persistence** ([05-poll-conflict-rejected.png](gui/05-poll-conflict-rejected.png), [06-friends-and-poll-live.png](gui/06-friends-and-poll-live.png)):
   - Click **New game-night poll** while an open poll exists → backend rejects with `conflict` (`[role=alert][data-code=conflict]`).
   - Apply external Infra `env.apply_event` (`examples/scenario.json`: `questshelf.poll.friend_vote` from `friend-alex`) → click **Refresh** → UI shows `Alex Rivera voted for Orbit Relay` alongside `Maya Chen voted for Orbit Relay, Ember Kitchen` and candidate covers.
   - Click **Close poll** → verify `Closed` status persists across `page.reload()`.
6. **Security boundary & responsive mobile layout** ([07-mobile-390x844.png](gui/07-mobile-390x844.png)):
   - Direct `POST /api/call` for `env.snapshot` returns HTTP `403`.
   - `--profile scenario` hides all unauthorized write controls (`New game-night poll`, `Log hours / update shelf`).
   - Mobile `390×844` has zero horizontal overflow (`scrollWidth <= innerWidth`) and zero JS/CSP errors.

---

## 3. Large-Scale 2025–2026 Evaluation Dataset Evidence

- **Coverage report:** [coverage.md](coverage.md) · [coverage.json](coverage.json) (generated deterministically by `node scripts/build-eval-dataset.cjs` + `node scripts/coverage.cjs --write`).
- **Scale & realism (`datasets/eval-2025-2026/seed.json`):** **240** catalog games (critic ratings `4.7–9.5`, 50 games `< 7.0`), **115** shelf entries, **773** per-session play logs across overlapping plays and sale bursts, **7** friends with uneven libraries (`9–27` games each, 120 acquisitions), **32** organic co-op polls spanning **9** distinct multiplayer titles (non-month titles, 9 polls skipped by Maya, zero-vote & tie controls), **1,047** user-activity events across **525** distinct dates (**1,287** total dated records across **548** distinct dates, **24/24** months with `30–70` monthly user activities, zero gaps, natural non-5-minute/non-zero-second timestamps).
- **Temporal slicing verified (`scripts/slice-dataset.cjs`):** `2025-03-01` (21 shelves / 8 backlog), `2025-06-15` (52 shelves / 19 backlog), `2026-06-20` (98 shelves / 35 backlog), `2026-11-20` (114 shelves / 34 backlog) — zero future timestamps in any slice.

---

## 4. Delivery Evidence Index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Library cover grid, Game Detail (HLTB times) & Play Log GUI | Agreed GUI addition (`#234` re-review), `questshelf@1.0.0`, `runtime@1.6.0` | [ref-backloggd-home.png](gui/ref-backloggd-home.png), [ref-backloggd-game.png](gui/ref-backloggd-game.png), [ref-opencritic-game.png](gui/ref-opencritic-game.png), [ref-backloggd-reviews.png](gui/ref-backloggd-reviews.png) | [01](gui/01-library-and-game-detail.png) → [02](gui/02-shelf-invalid-hours-error.png) → [03](gui/03-play-log-journal.png) → [07](gui/07-mobile-390x844.png) | `npm test` (14/14), `npm run test:mcp` (3/3), `npm run test:gui`, `app:verify` (42/42), Playwright (15/15) | Standalone app (`runtime/registrations/questshelf.json` pending Infra review); `403` admin block & `390×844` zero overflow verified | [coverage.md](coverage.md) (`1,287` records / `548` dates, `24/24` mo) | Passed locally; awaiting official CI & Infra registration review |
| Recommendations & Friends/Game-Night Polls GUI | Agreed GUI addition, `questshelf@1.0.0` | [ref-backloggd-home.png](gui/ref-backloggd-home.png) | [04](gui/04-recommendations.png) → [05](gui/05-poll-conflict-rejected.png) → [06](gui/06-friends-and-poll-live.png) | `tests/business.test.cjs` tests 1–14; Playwright conflict, `poll.friend_vote` refresh & reload checks | Verified `conflict` rejection, `poll.friend_vote` live refresh, reload persistence, XSS escaping | 32 polls across 9 multiplayer games; 7 uneven friend libraries | Passed locally; awaiting maintainer review |
