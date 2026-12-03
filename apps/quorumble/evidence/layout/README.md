# Layout comparison: Quorumble and the reference web portal

**Status: incomplete, references pending.** The Quorumble side of all 10 pairs is measured (`candidate.json`): the eight pages, with Meetings and Recordings measured once per tab. No reference page is measured yet, because the owner's signed-in captures of the reference web portal do not exist. No pair is scored, and this run claims no layout score and no pass.

## Method

- **Tool:** the `gui-layout-compare` skill added in PR #319 (`skills/env/skills/gui-layout-compare/`), facts version 9.
- **What it measures:** both sides are opened in a real browser at the same viewport. The tool records the structure the browser laid out:
  - the top bar;
  - the side rail;
  - columns;
  - where the content starts and its width;
  - card grids;
  - list rows and their cells;
  - the share of pictures.
- **Scoring:** each pair gets a score from 0 to 1. Thirteen facts are weighted the same; a fact present on one side only agrees 0. A run passes when every requested pair is scored and the average reaches 0.5; the build's own target is 0.6 on every pair. Colours and type sizes are listed but not scored.
- **What it is not:** a layout result, not App acceptance. It adds to the reference comparison and the ordered GUI sequences in `../README.md`; it does not replace them.
- **Look:** Quorumble keeps its own mark, palette and icons, on the reference portal's structure: a full-width top bar, a left navigation, then breadcrumbs, title, tabs and a toolbar (`../../gui/README.md`, "Intentional differences from the reference"). When a pair is scored, each low structure row is either fixed or recorded as an intentional difference, with the reason beside the pair.

## Reference source

- **What each reference will be:** an MHTML file the owner saves from a live, signed-in session of the reference web portal (Chrome: Save as, "Webpage, Single File"). Each file is named after its pair and kept by the owner outside the repository, because an MHTML holds the whole page and can hold personal data. Screenshots and archived copies cannot be measured (the skill's `references/what-does-not-work.md`).
- **What follows when they arrive:** `reference.json` (the facts derived from the MHTML), `layout-compare.txt` and `layout-compare.json`, and each pair's score in the evidence index. The facts files are enough to rerun the comparison.
- **Pictures:** the comparison report (`report/`) shows the reference pages' pictures. Whether third-party pictures go in the repository is the owner's decision, so this run commits no reference picture and no `report/`.
- **Help-article captures are not references.** The 23 public help-article captures listed in `../README.md` §5 are documentation captures only. They show workflow steps and rules, not the product's pages (the skill: "A help article about a step is not that step's page").

## Pairs

One pair per GUI workflow page; Meetings and Recordings are measured once per tab. Pair names are the names of the owner's MHTML files.

| Pair | Quorumble page (candidate route) | Reference page (MHTML from the owner's signed-in session) | Status |
| --- | --- | --- | --- |
| `meetings_upcoming` | Meetings, Upcoming (`#page=meetings&tab=upcoming`) | the Meetings list, Upcoming tab | candidate measured; reference pending (owner's signed-in capture) |
| `meetings_previous` | Meetings, Previous (`#page=meetings&tab=previous`) | the Meetings list, Previous tab | candidate measured; reference pending (owner's signed-in capture) |
| `meeting_detail` | Meeting detail (`#page=meeting&item=mtg-halvorsen-review`) | one scheduled meeting's page | candidate measured; reference pending (owner's signed-in capture) |
| `schedule_form` | Schedule and edit (`#page=schedule`) | the schedule-a-meeting form | candidate measured; reference pending (owner's signed-in capture) |
| `recording_detail` | Recording detail (`#page=recording&item=rec-studio-1116`) | one cloud recording's page | candidate measured; reference pending (owner's signed-in capture). The reference shows cloud recordings only on a paid plan: N/A with that reason if the owner's account cannot open one |
| `meeting_history` | Previous meeting (`#page=history&item=inst-studio-1116`) | the meeting history page for one past meeting | candidate measured; reference pending (owner's signed-in capture) |
| `recordings_list` | Recordings, Cloud recordings (`#page=recordings`) | the cloud recordings list | candidate measured; reference pending (owner's signed-in capture). A paid plan on the reference: N/A with that reason if unreachable |
| `recordings_trash` | Recordings, Trash (`#page=recordings&tab=trash`) | the recordings trash | candidate measured; reference pending (owner's signed-in capture). A paid plan on the reference: N/A with that reason if unreachable |
| `summaries` | Summaries (`#page=summary`) | the meeting summaries page | candidate measured; reference pending (owner's signed-in capture). A paid plan on the reference: N/A with that reason if unreachable |
| `settings_recording` | Settings, Recording tab (`#page=settings&tab=recording`) | Settings, Recording tab | candidate measured; reference pending (owner's signed-in capture) |

**N/A pairs**

| Page | Reason |
| --- | --- |
| Recordings, Shared with me (`#page=recordings&tab=shared`) | No reference equivalent: Quorumble lists the recordings and summaries shared with her, where the reference emails a link. This is an approved intentional difference (proposal §4, "Intentional differences from the reference": "Shared with me lists received recordings (the reference emails a link)"), and the proposal's GUI table names no reference article for it. |

A pair whose reference page cannot be reached becomes N/A with its reason. The reason may be that the page needs a paid plan, or that the account holds no such record. The owner records which pages could not be saved.

## Candidate run (`candidate.json`)

| Item | Value |
| --- | --- |
| Date | 2026-12-02 |
| App state | The evaluation dataset `data/default-seed.json` at its clock, 2026-11-30T08:30:00-06:00: SHA-256 `0f2876db5601a5bd193191ff90e221977eb85eeb19bc8f180ae502db113b81c7`, 3,911,998 bytes, 1,876 records. Account `acct-leona` (Leona Marsh, America/Chicago); policy profile `sandbox`. It runs in a temporary registry copy started by `examples/web-demo.cjs`; no writes were made, and the copy is deleted on exit |
| App revision | `apps/quorumble` as committed with this file, measured again after the last GUI changes (the Chat row of Previous meeting, Shared with me listing summaries as well as recordings, and panels that clip without scrolling). `gui/` and `data/` have not changed since this measurement. Every fact of the 10 pages equals the measurement before those changes; only the loopback port in the URLs differs |
| Host | the public Web Host `runtime/web/server.cjs` (runtime 1.6.0), started by `node apps/quorumble/examples/web-demo.cjs --seed default` on Node 22.23.5. It serves on a loopback port that changes per run; `candidate.json` records that run's URLs |
| Browser | Chromium 141.0.7390.37 (headless), through Playwright for Python 1.56.0 on Python 3.12.3, `--browser chromium`. The GUI capture uses the same Chromium build through Playwright 1.56.1 for Node |
| Viewport and settle time | 1280x900 (the GUI evidence viewport), `--settle-ms 2500` |
| Pages measured | 10 of 10 candidate pages, each at facts version 9, with no measurement error |

Commands, from the repository root, with Python 3.9+ and `pip install playwright` (Chromium installed with `python3 -m playwright install chromium`):

```sh
# 1. Start the Host on the evaluation dataset; it prints the access URL http://<loopback>:<port>/#access=<token>
node apps/quorumble/examples/web-demo.cjs --seed default
# 2. Measure the ten pages in that session (ACCESS is the printed URL, BASE the same URL without its #access fragment)
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py candidate.json --width 1280 --height 900 --browser chromium \
  --settle-ms 2500 --shots shots-app --first "$ACCESS" \
  meetings_upcoming="${BASE}#page=meetings&tab=upcoming" meetings_previous="${BASE}#page=meetings&tab=previous" \
  meeting_detail="${BASE}#page=meeting&item=mtg-halvorsen-review" schedule_form="${BASE}#page=schedule" \
  recording_detail="${BASE}#page=recording&item=rec-studio-1116" meeting_history="${BASE}#page=history&item=inst-studio-1116" \
  recordings_list="${BASE}#page=recordings" recordings_trash="${BASE}#page=recordings&tab=trash" \
  summaries="${BASE}#page=summary" settings_recording="${BASE}#page=settings&tab=recording"
# 3. When the owner's MHTML files exist: measure them with the same viewport and score the pairs
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py reference.json --width 1280 --height 900 --browser chromium \
  --settle-ms 2500 --shots shots-ref meetings_upcoming=file:///<owner's folder>/meetings_upcoming.mhtml ...
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate.json \
  --title "Quorumble and the reference web portal" > layout-compare.txt
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate.json \
  --title "Quorumble and the reference web portal" --json > layout-compare.json
```

The candidate pictures (`shots-app/`, named in `candidate.json`) are not committed; step 2 writes them again. The GUI evidence screenshots in `../screenshots/` show these pages through the ordered sequences.

**Measured structure,** as `candidate.json` records it. Every page has the 64 px white top bar and the 240 px left navigation. Type is 14 px body and 24 px headings, on the page background `rgb(250, 247, 242)`.

| Pair | Columns (widest) | Content starts at / width | Card grid | List rows (width x height, cells) | Pictures | Page height |
| --- | --- | --- | --- | --- | --- | --- |
| `meetings_upcoming` | 1 (724 px) | 53 / 724 px | none | 974 x 65 px, 3 | 0 | 4,093 px |
| `meetings_previous` | 1 (756 px) | 53 / 756 px | none | 974 x 65 px, 3 | 0 | 2,683 px |
| `meeting_detail` | 1 (841 px) | 53 / 841 px | none | 974 x 72 px, 3 | 0 | 1,690 px |
| `schedule_form` | 1 (763 px) | 32 / 763 px | none | 974 x 98 px, 2 | 0 | 1,355 px |
| `recording_detail` | 1 (930 px) | 48 / 930 px | 1 across, 366 x 81 px | 974 x 55 px, 2 | 0.10 | 1,534 px |
| `meeting_history` | 1 (865 px) | 53 / 865 px | none | 974 x 55 px, 2 | 0 | 1,495 px |
| `recordings_list` | 1 (723 px) | 107 / 723 px | none | 974 x 84 px, 6 | 0 | 2,645 px |
| `recordings_trash` | 1 (873 px) | 105 / 873 px | none | 974 x 107 px, 6 | 0 | 1,164 px |
| `summaries` | 1 (809 px) | 53 / 809 px | none | 974 x 65 px, 5 | 0 | 1,959 px |
| `settings_recording` | 1 (470 px) | 32 / 470 px | none | 974 x 77 px, 1 | 0 | 981 px |

Notes on the measured structure:
- **Recording detail's card grid.** The 1-across "card" column (366 x 81 px) is the transcript cue list beside the drawn picture. The redrafted cue text wraps to two lines, so the cues are now just over the scorer's 80 px card height. Whether that matters depends on the reference play page's own transcript panel, so it is left until that pair is scored.
- **Content start.** The Recordings and Trash tables start at 105-107 px because each row begins with its 112 px drawn thumbnail. The Schedule form and Settings start at 32 px because their breadcrumbs, title and tabs sit at the gutter and outweigh the text inside the rows.
- **One column everywhere.** No page forms a card grid of rows or a side column. Recording detail and the summary detail put a 520 px band (the picture beside the Transcript and Summary tabs) under the scorer's 540 px column height.

## Next steps

1. The owner saves the reference MHTML files, named as in the pair table, outside the repository, and records each page's source URL and capture date.
2. Measure the references with the same viewport and settle time (step 3), then score the pairs.
3. Put each pair's score in the **Layout** column of `../README.md` §2. List each low pair's worst structure rows, with the fix or the reason for the difference, and iterate until every pair reaches 0.6 or a recorded reason explains the gap.
4. After the owner decides on third-party pictures, commit `reference.json`, `layout-compare.txt` and `layout-compare.json`, and `report/` if allowed.
