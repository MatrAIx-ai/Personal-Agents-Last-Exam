# QuestShelf GUI Layout Comparison Evidence (`gui-layout-compare`)

- **Result:** **average `0.83` over 3 pages** (pass mark `0.50`, ceiling `0.97`) → **`pass`**
- **Interactive HTML report:** [report/index.html](report/index.html) (open locally from checkout)
- **Score summary:** [layout-compare.txt](layout-compare.txt)
- **Host & runtime:** PALE `1.6.0` (`core_api_version: 1.2.0`, `runtime/web/server.cjs`, `pale.web` v1 with `root: "gui"`, `spa: true`, `style: "gui/style.css"`, `icon: "gui/favicon.svg"`)
- **Browser & viewport:** Google Chrome (Playwright `--browser chrome`), `1280×900`, settle time `2500 ms` (reference) / `1500 ms` (candidate)
- **Synthetic run / account:** `gui-layout-questshelf` / `questshelf-maya` (`person-maya`, `sandbox` profile)
- **Reference capture date:** `2026-12-02` (public, unauthenticated **Backloggd** pages; zero personal data)
- **Inaccessible / sign-in-gated pages note (justified N/A, omitted from `#319` numeric pairs):**
  - `https://howlongtobeat.com/` returned `HTTP 403 Unavailable (IFW-U01)` (firewall/anti-bot gate; not bypassed). QuestShelf integrates HowLongToBeat's exact 4-metric completion-time hierarchy (`Main Story`, `Main + Extra`, `Completionist`, `Typical Session`) inside `/games/:id`.
  - `https://backloggd.com/games/lib/popular/` returned a bot-check queue page (`measurement_error`, not bypassed).
  - Backloggd personal library shelves, friend co-op polls, and personalized recommendation queues require sign-in; those routes (`/library`, `/polls`, `/recommended`) are walked by `scripts/gui-clickthrough.cjs` ([results](../gui-clickthrough.json)).

## Measured Live UI Page Pairs

| Pair | Score | Reference URL (Backloggd) | Candidate Route (QuestShelf) |
| --- | --- | --- | --- |
| `home` | **0.91** | `https://backloggd.com/` | `/` |
| `game` | **0.74** | `https://backloggd.com/games/celeste/` | `/games/game-hades-ii` |
| `reviews` | **0.85** | `https://backloggd.com/games/celeste/reviews/` | `/journal` |

## Commands Used

```sh
# Step 2a — Measure live public Backloggd reference pages
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py \
  apps/questshelf/evidence/layout/reference.json \
  --width 1280 --height 900 --browser chrome --settle-ms 2500 \
  --shots apps/questshelf/evidence/layout/shots-backloggd-clean \
  home="https://backloggd.com/" \
  game="https://backloggd.com/games/celeste/" \
  reviews="https://backloggd.com/games/celeste/reviews/"

# Step 2b — Measure QuestShelf routes on runtime/web/server.cjs
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py \
  apps/questshelf/evidence/layout/candidate.json \
  --width 1280 --height 900 --browser chrome --settle-ms 1500 \
  --first "$QUESTSHELF_ACCESS_URL" \
  --shots apps/questshelf/evidence/layout/shots-app \
  home="$QUESTSHELF_URL/" \
  game="$QUESTSHELF_URL/games/game-hades-ii" \
  reviews="$QUESTSHELF_URL/journal"

# Step 3 — Compute scores and build report/index.html
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/questshelf/evidence/layout/reference.json \
  apps/questshelf/evidence/layout/candidate.json \
  --title "QuestShelf vs Backloggd (1280x900)" \
  --report apps/questshelf/evidence/layout/report \
  > apps/questshelf/evidence/layout/layout-compare.txt
```
