# QuestShelf GUI & Verification Evidence Index

> **Runtime:** PALE `1.6.0` (`core_api_version: 1.2.0`, `runtime/web/server.cjs`, `pale.web` v1 with `root: "gui"`, `spa: true`, `style: "gui/style.css"`)  
> **Reference product:** **Backloggd** (`backloggd.com/`, `backloggd.com/games/celeste/`, `backloggd.com/games/celeste/reviews/`) + HowLongToBeat completion-time bars  
> **Layout comparison report (`#319`):** **[layout 0.83 -> pass](layout/report/index.html)** (`home 0.91`, `game 0.74`, `reviews 0.85` — [layout-compare.txt](layout/layout-compare.txt))  
> **2025–2026 Dataset Coverage Report:** [coverage.md](coverage.md) (`259` real + `1` mixed Steam games + `260` real local 2:3 covers + `260` wide `920×260` Steam hero banners + `24/24` months covered, `0` gaps, `7` real Nov–Dec 2026 release anchors)  
> **Note:** Review evidence files in `evidence/` are separate from runtime assets and are excluded from the `64-asset / 1 MiB` App media bundle budget (`assets/` holds 36 real vertical JPEG covers totaling `753.5 KiB`).

---

## 1. Side-by-Side Reference vs. Implemented GUI (`1280×900`)

### Home (`0.91`)
![QuestShelf vs Backloggd Home](layout/side-by-side-home.jpg)

### Game Detail (`0.74`)
![QuestShelf vs Backloggd Game Detail](layout/side-by-side-game.jpg)

### Play Log & Reviews (`0.85`)
![QuestShelf vs Backloggd Play Log & Reviews](layout/side-by-side-reviews.jpg)

| Page / Route | Layout (`#319`) | Implemented Highlights & Data Authenticity |
| --- | --- | --- |
| **Home (`/`)** | **0.91** | 6-column vertical 2:3 cover poster grid (`6/6` cards across, `28%` vs `27%` picture share = `97%`) populated with real Steam Store game covers, each shown whole. |
| **Game Detail (`/games/game-hades-ii`)** | **0.74** | 2-column Backloggd layout (`2/2` columns, `100%`), full banner & 2:3 vertical cover, 4-card playtime and completion estimates, Steam release date & store link, shelf status, and multi-session play log. |
| **Play Log & Reviews (`/journal`)** | **0.85** | Natural multi-session play diary with real 56×84 cover thumbnails, irregular dates, varied session lengths (`0.4 h`–`36.5 h`), varied statuses (`Playing`, `Completed`, `Dropped`, `Backlog`), ratings, and unique human notes (zero daily `0 h` templates or `"Maya Chen logged <game>"` strings). |
| **Library, Recommendations, Friends & Polls, Mobile (`390×844` & `768×1024`)** | E2E Verified | [01-home](gui/01-home-cover-grid.png), [02-game](gui/02-game-detail-hltb.png), [03-invalid-hours](gui/03-shelf-invalid-hours-error.png), [04-play-log](gui/04-play-log-journal.png), [05-recommended](gui/05-recommendations.png), [06-poll-conflict](gui/06-poll-conflict-rejected.png), [07-polls](gui/07-friends-and-poll-live.png), [08-kf3-hero](gui/08-desktop-killing-floor-3-sharp-hero.png), [09-mobile-kf3](gui/09-mobile-390-killing-floor-3-first-screen.png), [10-mobile-poll](gui/10-mobile-390-poll-selected-in-view.png). |

---

## 2. Verification Summary

- `npm run app:verify -- --app apps/questshelf`: **42/42 checks passed** (`36` real JPEG covers / `753.5 KiB < 1 MiB`)
- `node --test apps/questshelf/tests/business.test.cjs`: **30/30 passed**
- `node --test apps/questshelf/tests/mcp.test.cjs`: **3/3 passed** (36 real cover JPEGs listed via `resources/list` and byte-for-byte SHA-256 verified via `resources/read`, full 2025–2026 `env.load_seed`, 2025-06-15 & 2026-11-20 clock slices)
- `node --test apps/questshelf/tests/gui.test.cjs`: **3/3 passed** (CSRF, `403` admin denial, idempotency, `stale_version`, restart persistence, `scenario` read-only)
- `node apps/questshelf/scripts/gui-clickthrough.cjs` (headless Chrome, default and evaluation seeds, `1280×900` and `390×844`): writes and reads, double clicks, blank text, out-of-date pages, a drop taken back and made again, a friend event, the voting deadline, covers and filters, compared with what the Agent tools return. Result of the last run: [gui-clickthrough.json](gui-clickthrough.json).

## Console platform verification

On 2027-01-01, the full evaluation seed returned all 11 added game and console combinations through MCP catalog search. The [source list](../datasets/eval-2025-2026/console-sources.json) maps Steam IDs to official listings. The estimate label applies to the completeness of each list, including games with individual console confirmations.

In Chrome, search for Abiotic Factor in Games and select the platform. Open the game, choose **Log hours / update shelf**, select just that platform, save, and reload. The owned copy persists while the supported platforms still include both PS5 and Xbox.

| Viewport | Search | After saving and reloading |
| --- | --- | --- |
| 1280 × 900 | [PS5 filter](gui/platforms/filter1280.png) | [PS5 copy](gui/platforms/saved1280.png) |
| 390 × 844 | [Xbox filter](gui/platforms/filter390.png) | [Xbox copy](gui/platforms/saved390.png) |

The full-seed layout check averaged 0.82 at 1280 × 900 against the recorded desktop Backloggd reference and 0.74 at 390 × 844 against a fresh mobile capture of the same three reference URLs. The mobile game page scored 0.79. The [original layout report](layout/README.md) documents the earlier baseline.
