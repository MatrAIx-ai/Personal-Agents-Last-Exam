# Hopline layout comparison with the MBTA rider site

Measured with the [`gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) skill, as `docs/gui-standard.md` §3 asks. The report page is [`report/index.html`](report/index.html): it shows each Hopline page beside the MBTA page it follows, with the score and the structure table. GitHub shows it as source, so open it from a checkout.

**Result: average 0.81 over 7 pairs, pass mark 0.50 → pass.** Every expected pair is scored; none failed.

| Pair | Hopline page | MBTA page (live) | Score | Worst rows and why |
| :--- | :--- | :--- | :---: | :--- |
| `home` | `/` | <https://www.mbta.com/> | 0.90 | picture share 44% vs 10%: Hopline's hero, banner and two feature pictures are measured at 44% of the first 2400 px; MBTA's home photos (its hero is a background image behind the panel) at 10% |
| `planner` | `/trip-planner` | <https://www.mbta.com/trip-planner> | 0.85 | card width 359 vs 248 px: neither is a real card grid. On Hopline the repeated blocks are street lines in the drawn map; on MBTA they are its site menu sections (`m-menu__feature`) |
| `results` | `/trip-planner?from=pl-elm-3rd&to=pl-harbor-sq&when=leave&date=2026-11-16&time=07:20&access=1` | MBTA Trip Planner results, Wood Island → Government Center, leave at 8:00 AM, "Prefer accessible routes" (`plan=` link built by `measure.sh` for the next day) | 0.95 | the same "cards" as on `planner` (map street lines vs MBTA's menu sections), here 249 vs 248 px |
| `station` | `/stops/st-central` | <https://www.mbta.com/stops/place-gover> | 0.69 | card grid 3 × 309 px vs 1 × 195 px: on MBTA's page the largest repeated block is the set of line shapes drawn in its map (195 × 420 px SVG paths); on Hopline's it is the station information cards, which MBTA also has below. Picture share 8% vs 17%: Hopline's map is smaller |
| `access` | `/alerts/access` | <https://www.mbta.com/alerts/access> | 0.85 | row height 147 vs 43 px: each Hopline outage row also says when it is expected back |
| `line` | `/schedules/rt-blue/line` | <https://www.mbta.com/schedules/Blue/line> | 0.69 | 2 columns vs 1: Hopline's right column (service picture, hours, fares, alerts) is as tall as the diagram, MBTA's news column is shorter; cells per row 1 vs 3 (MBTA puts bus connections on their own line) |
| `linealerts` | `/schedules/rt-blue/alerts` | <https://www.mbta.com/schedules/Blue/alerts> | 0.73 | cards 1 × 248 px on MBTA only: they are the sections of MBTA's site menu (`m-menu__feature`), measured on its planner pages too; Hopline's header has no such menu. Rows agree (674 vs 630 px wide, 105 vs 109 px tall) |

## Pages with no MBTA page to measure (N/A)

These pages are listed in the GUI evidence index with the screenshots of the sequence. They are omitted from both measurement lists, as the skill asks.

| Hopline page | Screenshot | Why there is no original to measure |
| :--- | :--- | :--- |
| My cards `/account`, a card `/account/cards/<card>` and its tasks (add value, pass, autoreload, reduced fare, report lost, activity) | [G3-1](../gui/G3-1-cards.png), [G3-2](../gui/G3-2-card.png), [G3-4](../gui/G3-4-pending-receipt.png), [G4-1](../gui/G4-1-pass-refused.png), [G5-1](../gui/G5-1-report-lost-confirm.png), [G6-2](../gui/G6-2-autoreload-on.png) | MyCharlie's card pages open only for a signed-in account with a registered physical CharlieCard. The contributor's account has no card (its signed-in dashboard and Auto-pay page are [R8b](../reference/R8b-mycharlie-signed-in-no-card.png) and [R8c](../reference/R8c-mycharlie-auto-pay-none.png), captured by hand, not as MHTML). With a card the pages would hold a real card number and history. MyCharlie also no longer adds value or passes online (R13). |
| Saved trips `/account/trips` | [G1-1](../gui/G1-1-saved-trips.png), [G7-2](../gui/G7-2-saved.png) | mbta.com has no saved places or saved trips. |
| Alert subscriptions `/account/alerts` | [G8-1](../gui/G8-1-subscriptions.png), [G8-2](../gui/G8-2-paused.png) | T-Alerts subscription management (alerts.mbta.com) needs a signed-in T-Alerts account; signing up needs a real phone number or email. The public source of its subscription cards is cited in the evidence index. |
| Notices `/account/notices` | [G2-5](../gui/G2-5-notice.png) | T-Alerts sends text messages and email; there is no web inbox to compare. |

## How it was measured

- **App commit:** `4333573bddda1f5f3e2f8cff427e5a05e3d0e08e` (the pages; this folder's results were added in the next commit).
- **Host:** the shared Web Host `runtime/web/server.cjs` (runtime 1.6.0, Core API 1.2.0), Node v22.23.2, profile `sandbox`, run `layout-hopline`.
- **Synthetic state:** the smoke fixture `hopline-dana` (`fixtures/minimal.json`), virtual time Mon Nov 16, 2026, 05:30 EST, with the eight Infra events in [`disruption.json`](disruption.json) applied in order (three escalators and EL-12 out of service, an upcoming Blue Line weekend closure, a moved Route 40 stop, Route 12 delays and one late Route 12 trip). The MBTA pages show live disruptions of the same kinds, so both sides are measured with alerts present. The events change no file; [`serve.cjs`](serve.cjs) applies them to a fresh run.
- **Browser and viewport:** Chromium 141.0.7390.37 (Playwright 1.56, headless), 1280 × 900, on both sides. Settle time 4000 ms for the MBTA pages (maps and the planner load late) and the default 1200 ms for Hopline.
- **References:** the live MBTA pages listed above, measured on 2026-12-02 between 22:55 and 22:56 UTC. No account and no MHTML were used, so nothing is kept outside the repository. The pictures in `report/shots/` are what was measured.
- **Files:** `reference.json`, `candidate.json` (facts version 9), `layout-compare.txt` (the full score tables), `report/` (the report page and its pictures).

Commands, from the repository root (`measure.sh` runs steps 2 and 3 of the skill for both sides):

```sh
pip install playwright==1.56.0 && python3 -m playwright install chromium
node apps/hopline/evidence/layout/serve.cjs --events apps/hopline/evidence/layout/disruption.json --port 4317 &
sh apps/hopline/evidence/layout/measure.sh "http://127.0.0.1:4317/#access=<token printed by serve.cjs>"
```

which runs:

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py reference.json --width 1280 --height 900 --browser chromium --settle-ms 4000 --shots shots-ref \
  home=https://www.mbta.com/ planner=https://www.mbta.com/trip-planner "results=https://www.mbta.com/trip-planner?plan=…" \
  station=https://www.mbta.com/stops/place-gover access=https://www.mbta.com/alerts/access \
  line=https://www.mbta.com/schedules/Blue/line linealerts=https://www.mbta.com/schedules/Blue/alerts
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py candidate.json --width 1280 --height 900 --browser chromium --shots shots-app \
  --first "http://127.0.0.1:4317/#access=…" home=http://127.0.0.1:4317/ planner=http://127.0.0.1:4317/trip-planner \
  "results=http://127.0.0.1:4317/trip-planner?from=pl-elm-3rd&to=pl-harbor-sq&when=leave&date=2026-11-16&time=07:20&access=1" \
  station=http://127.0.0.1:4317/stops/st-central access=http://127.0.0.1:4317/alerts/access \
  line=http://127.0.0.1:4317/schedules/rt-blue/line linealerts=http://127.0.0.1:4317/schedules/rt-blue/alerts
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate.json --title "Hopline and the MBTA rider site" --report report > layout-compare.txt
```

The MBTA results link is the planner's own `plan=` parameter for the trip above; `measure.sh` sets its date to the next day, because the planner refuses a past time.
