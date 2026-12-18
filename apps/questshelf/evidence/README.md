# QuestShelf GUI & Verification Evidence Index

> **Runtime:** PALE `1.6.0` (`core_api_version: 1.2.0`, `runtime/web/server.cjs`, `pale.web` v1 with `root: "gui"`, `spa: true`, `style: "gui/style.css"`)  
> **Reference product:** **Backloggd** (`backloggd.com/`, `backloggd.com/games/celeste/`, `backloggd.com/games/celeste/reviews/`) + HowLongToBeat completion-time bars  
> **Layout comparison report (`#319`):** **[layout 0.84 -> pass](layout/report/index.html)** (`home 0.91`, `game 0.75`, `reviews 0.85` — [layout-compare.txt](layout/layout-compare.txt))  
> **2025–2026 Dataset Coverage Report:** [coverage.md](coverage.md) (`36` real Steam games + `36` real local 2:3 covers + `24/24` months covered, `0` gaps, `7` real Nov–Dec 2026 release anchors)  
> **Note:** Review evidence files in `evidence/` are separate from runtime assets and are excluded from the `64-asset / 1 MiB` App media bundle budget (`assets/` holds 36 real vertical JPEG covers totaling `753.5 KiB`).

---

## 1. Side-by-Side Reference vs. Implemented GUI (`1280×900`)

### Home (`0.91`)
![QuestShelf vs Backloggd Home](layout/side-by-side-home.jpg)

### Game Detail (`0.75`)
![QuestShelf vs Backloggd Game Detail](layout/side-by-side-game.jpg)

### Play Log & Reviews (`0.85`)
![QuestShelf vs Backloggd Play Log & Reviews](layout/side-by-side-reviews.jpg)

| Page / Route | Layout (`#319`) | Implemented Highlights & Data Authenticity |
| --- | --- | --- |
| **Home (`/`)** | **0.91** | 6-column vertical 2:3 cover poster grid (`6/6` cards across, `24%` vs `27%` picture share = `89%`) populated with real Steam Store game covers (*Baldur's Gate 3*, *Hades II*, *Clair Obscur: Expedition 33*, *Outer Wilds*, *Stardew Valley*, *Hollow Knight: Silksong*, *A Short Hike*, *Celeste*, *Balatro*, *Blue Prince*, *Split Fiction*, *DAVE THE DIVER*). |
| **Game Detail (`/games/game-hades-ii`)** | **0.75** | 2-column Backloggd layout (`2/2` columns, `100%`), full banner & 2:3 vertical cover, HowLongToBeat 4-card bar, Steam release date & store link, shelf status, and multi-session play log. |
| **Play Log & Reviews (`/journal`)** | **0.85** | Natural multi-session play diary with real 56×84 cover thumbnails, irregular dates, varied session lengths (`0.4 h`–`36.5 h`), varied statuses (`Playing`, `Completed`, `Dropped`, `Backlog`), ratings, and unique human notes (zero daily `0 h` templates or `"Maya Chen logged <game>"` strings). |
| **Library, Recommendations, Friends & Polls, Mobile (`390×844`)** | E2E Verified | [01-home](gui/01-home-cover-grid.png), [02-game](gui/02-game-detail-hltb.png), [03-invalid-hours](gui/03-shelf-invalid-hours-error.png), [04-play-log](gui/04-play-log-journal.png), [05-recommended](gui/05-recommendations.png), [06-poll-conflict](gui/06-poll-conflict-rejected.png), [07-polls](gui/07-friends-and-poll-live.png), [08-mobile](gui/08-mobile-390x844.png). |

---

## 2. Verification Summary

- `npm run app:verify -- --app apps/questshelf`: **42/42 checks passed** (`36` real JPEG covers / `753.5 KiB < 1 MiB`)
- `node --test apps/questshelf/tests/business.test.cjs`: **14/14 passed**
- `node --test apps/questshelf/tests/mcp.test.cjs`: **3/3 passed** (36 real cover JPEGs listed via `resources/list` and byte-for-byte SHA-256 verified via `resources/read`, full 2025–2026 `env.load_seed`, 2025-06-15 & 2026-11-20 clock slices)
- `node --test apps/questshelf/tests/gui.test.cjs`: **1/1 passed** (CSRF, `403` admin denial, idempotency, `stale_version`, restart persistence, `scenario` read-only)
- Playwright E2E + UI Copy Audit (Desktop `1280×900` + Mobile `390×844` across all 6 routes): **0 console errors, 0 broken images, 0 horizontal overflow, 0 environment/MCP wording, 0 Play Log template strings**.
