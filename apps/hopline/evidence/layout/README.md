# Hopline layout comparison with the MBTA rider site

Measured with the [`gui-layout-compare`](../../../../skills/env/skills/gui-layout-compare/SKILL.md) skill, as `docs/gui-standard.md` §3 asks. The report page is [`report/index.html`](report/index.html): it shows each Hopline page beside the MBTA page it follows, with the score and the structure table. GitHub shows it as source, so open it from a checkout.

**Result: average 0.82 over 7 pairs, pass mark 0.50 → pass.** Every expected pair is scored; none failed. Two pairs carry the tool's "more alike another reference page" warning; the section after the table gives the cause of each.

| Pair | Hopline page | MBTA page (live) | Score | Worst rows and why |
| :--- | :--- | :--- | :---: | :--- |
| `home` | `/` | <https://www.mbta.com/> | 0.90 | picture share 44% vs 10%. The pictures are the same size on screen: a 380 px photo across the top, a 420 px banner and two 471 × 297 px feature photos on both sites. MBTA paints its top photo and banner as CSS backgrounds that repeat (`background-repeat: repeat`, the default), which the measure treats as a texture and leaves out; only its two feature `<img>` count (2 × 471 × 297 px = 9.1% of 1280 × 2400). Counting MBTA's two backgrounds (1280 × 384 and 1280 × 425 px) gives 43%, against Hopline's 44% |
| `planner` | `/trip-planner` | <https://www.mbta.com/trip-planner> | 0.85 | card width 359 vs 248 px: neither is a real card grid. On Hopline the repeated blocks are street lines in the drawn map; on MBTA they are its site menu sections (`m-menu__feature`) |
| `results` | `/trip-planner?from=pl-elm-3rd&to=pl-harbor-sq&when=leave&date=2026-11-16&time=07:20&access=1` | MBTA Trip Planner results, Wood Island → Government Center, leave at 8:00 AM, "Prefer accessible routes" (`plan=` link built by `measure.sh` for the next day) | 0.95 | the same "cards" as on `planner` (map street lines vs MBTA's menu sections), here 249 vs 248 px |
| `station` | `/stops/st-central` | <https://www.mbta.com/stops/place-gover> | 0.70 | cards 3 × 309 px vs 1 × 195 px; picture share 10% vs 17%. See "Warnings" |
| `access` | `/alerts/access` | <https://www.mbta.com/alerts/access> | 0.86 | row height 147 vs 43 px: each Hopline outage row also says when it is expected back |
| `line` | `/schedules/rt-blue/line` | <https://www.mbta.com/schedules/Blue/line> | 0.75 | 2 columns vs 1. See "Warnings" |
| `linealerts` | `/schedules/rt-blue/alerts` | <https://www.mbta.com/schedules/Blue/alerts> | 0.73 | cards 1 × 248 px on MBTA only: they are the sections of MBTA's site menu (`m-menu__feature`), measured on its planner pages too; Hopline's header has no such menu. Rows agree (674 vs 630 px wide, 105 vs 109 px tall) |

## Warnings: `line` and `station` are more alike another reference page

Both were checked in the browser, by running the skill's measuring code on the MBTA pages with the intermediate values printed.

**`line` (0.75; more alike `linealerts`, 0.83).**
- **Cause:** the two pages measure differently because of how MBTA builds its line page, not because of what it shows. On screen, MBTA's line page has two columns, like Hopline's: stations and departures on the left (578 px) and a news, PDF and fares column on the right (330 px).
- **Why the tool reads one column:** MBTA's two columns are floated `div.col-md-7` and `div.col-md-5` boxes inside a wrapper `div` that is 0 px tall, because the floats are not cleared. The measure keeps only visible boxes, so it drops the 0 px wrapper and never sees the columns. MBTA's line page therefore measures as one column, 952 px wide.
- **Why `linealerts` matches better:** MBTA's alerts page lays its two columns out in a normal row, so they are measured: 2 columns, 660 px. Hopline's line page has the same two columns as MBTA's on screen, so the `columns` and `widest column` rows agree with `linealerts` and score 0 against `line`.
- **What changed in this round:**
  - Each station row now has three columns, as on MBTA: the name, connections and travel time; then "View departures"; then the accessibility marks and "+N min". Cells per row went from 1 to 3 (MBTA: 3), and the row height from 74 to 100 px (MBTA: 101).
  - The map is taller, so the picture share went from 13% to 15% (MBTA: 21%, which includes map tiles that spill outside its map box).
  - The score rose from 0.69 to 0.75.
- **What would remove the warning:** only hiding Hopline's columns from the measure, which would not change what the page looks like, so it was not done.

**`station` (0.70; more alike `results`, 0.78).**
- **Cards:** MBTA's largest repeated block is not its information cards (which Hopline has in the same 3 × 310 px grid) but the Green Line shapes in its Leaflet map. These are SVG paths drawn in `#00843D`, one per branch on top of each other, each 195 × 420 px. Hopline's largest repeated block is the information cards, so `cards across`, `card width` and `card height` agree at 33%, 63% and 30%.
- **Picture share:** MBTA's 17% counts two things not on screen:
  - a 958 × 537 px service diagram (`GL-CentralTunnel_Dec4-7_Diagram.png`) inside the collapsed Green Line suspension alert at the top;
  - Leaflet map tiles that extend outside the map box.
  
  Hopline's station map is larger than MBTA's (544 × 500 px against 540 × 350 px) and measures 10%.
- **Why `results` matches better:** the results reference's spurious cards (MBTA's menu sections, 248 × 184 px) and its 11% picture share happen to sit closer to Hopline's station page.
- **What changed in this round:** the station map is taller (500 px), and the score went from 0.69 to 0.70. Matching the warning away would mean adding pictures MBTA does not show, so it was not done.

## Pages with no MBTA page to measure (N/A)

These pages are listed in the GUI evidence index with the screenshots of the sequence. They are omitted from both measurement lists, as the skill asks.

| Hopline page | Screenshot | Why there is no original to measure |
| :--- | :--- | :--- |
| My cards `/account`, a card `/account/cards/<card>` and its tasks (add value, pass, autoreload, reduced fare, report lost, activity) | [G3-1](../gui/G3-1-cards.png), [G3-2](../gui/G3-2-card.png), [G3-4](../gui/G3-4-pending-receipt.png), [G4-1](../gui/G4-1-pass-refused.png), [G5-1](../gui/G5-1-report-lost-confirm.png), [G6-2](../gui/G6-2-autoreload-on.png) | MyCharlie's card pages open only for a signed-in account with a registered physical CharlieCard. The contributor's account has no card (its signed-in dashboard and Auto-pay page are [R8b](../reference/R8b-mycharlie-signed-in-no-card.png) and [R8c](../reference/R8c-mycharlie-auto-pay-none.png), captured by hand, not as MHTML). With a card the pages would hold a real card number and history. MyCharlie also no longer adds value or passes online (R13). |
| Saved trips `/account/trips` | [G1-1](../gui/G1-1-saved-trips.png), [G7-2](../gui/G7-2-saved.png) | mbta.com has no saved places or saved trips. |
| Alert subscriptions `/account/alerts` | [G8-1](../gui/G8-1-subscriptions.png), [G8-2](../gui/G8-2-paused.png) | T-Alerts subscription management (alerts.mbta.com) needs a signed-in T-Alerts account; signing up needs a real phone number or email. The public source of its subscription cards is cited in the evidence index. |
| Notices `/account/notices` | [G2-5](../gui/G2-5-notice.png) | T-Alerts sends text messages and email; there is no web inbox to compare. |

## How it was measured

- **App commit:** `5019e4af7a6a6f7c582f84f4a7840b46d47653e6` (the pages; this folder's results were added in the next commit).
- **Host:** the shared Web Host `runtime/web/server.cjs` (runtime 1.6.0, Core API 1.2.0), Node v22.23.2, profile `sandbox`, run `layout-hopline`.
- **Synthetic state:** the smoke fixture `hopline-dana` (`fixtures/minimal.json`), virtual time Mon Nov 16, 2026, 05:30 EST, with the eight Infra events in [`disruption.json`](disruption.json) applied in order (three escalators and EL-12 out of service, an upcoming Blue Line weekend closure, a moved Route 40 stop, Route 12 delays and one late Route 12 trip). The MBTA pages show live disruptions of the same kinds, so both sides are measured with alerts present. The events change no file; [`serve.cjs`](serve.cjs) applies them to a fresh run.
- **Browser and viewport:** Chromium 141.0.7390.37 (Playwright 1.56, headless), 1280 × 900, on both sides. Settle time 4000 ms for the MBTA pages (maps and the planner load late) and the default 1200 ms for Hopline.
- **References:** the live MBTA pages listed above, measured on 2026-12-03 between 04:11 and 04:13 UTC. No account and no MHTML were used, so nothing is kept outside the repository. The pictures in `report/shots/` are what was measured.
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
