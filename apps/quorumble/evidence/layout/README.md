# Layout comparison: Quorumble and the reference web portal

**Status: scored, passed.** Both sides of all 10 pairs are measured at 1280x900 and scored: average **0.55**, pass mark 0.5. Six pairs are under the build's own 0.6 target; each one's reason is under [Scores](#scores). The references are redacted captures of the owner's signed-in session (see [Reference source](#reference-source)), and whether redacted captures count is for review to decide.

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

- **What the references are:** 10 MHTML files saved on 2026-12-14 from the owner's signed-in session of the reference web portal, one per pair and named after it. The owner had them saved with a computer-use assistant and redacted before hand-over. What the files show:
  - all visible text is replaced with neutral placeholder text ("Example text", "Demo 01 - Sample review", meeting IDs `000 0000 0001`, dates moved to 2020);
  - logos, icons and pictures are replaced with grey blocks;
  - the page and resource addresses are replaced with `layout.invalid`, and the file headers name Chromium ("Saved by Blink") with a neutral date, so they carry no source URL or capture time;
  - each file holds its page's style sheets (35-68 per page) and no scripts.

  How the files were rebuilt after saving is not recorded. Placeholder text of other lengths can move row heights and wrapping slightly. Both redacted sets give the same top bar, rail, list rows and cards on all 10 pages. Column and content widths differ, by up to 14 px on the four pages the first set's dialogs did not disturb.
- **Kept outside the repository** by the owner, because an MHTML holds the whole page. `reference.json` names each file by its name only. The facts files are enough to rerun the comparison.
- **A first redacted set was replaced.** It kept a guided-tour box and an announcement dialog. Without the page's scripts these render inside the page, and on six pages they moved the content facts. The second set, saved again for all ten pages, shows neither; only that set is measured.
- **Pictures:** the comparison report (`report/`) shows the reference pages' pictures. Third-party pictures stay out of the package, so no reference picture and no `report/` is committed; the step-3 commands write them again from the MHTML files.
- **Help-article captures are not references.** The 23 public help-article captures listed in `../README.md` §5 are documentation captures only. They show workflow steps and rules, not the product's pages (the skill: "A help article about a step is not that step's page").

## Pairs

One pair per GUI workflow page; Meetings and Recordings are measured once per tab. Pair names are the names of the owner's MHTML files.

| Pair | Quorumble page (candidate route) | Reference page (MHTML from the owner's signed-in session) | Status |
| --- | --- | --- | --- |
| `meetings_upcoming` | Meetings, Upcoming (`#page=meetings&tab=upcoming`) | the Meetings list, Upcoming tab | scored: 0.75 |
| `meetings_previous` | Meetings, Previous (`#page=meetings&tab=previous`) | the Meetings list, Previous tab | scored: 0.81 |
| `meeting_detail` | Meeting detail (`#page=meeting&item=mtg-halvorsen-review`) | one scheduled meeting's page | scored: 0.46 |
| `schedule_form` | Schedule and edit (`#page=schedule`) | the schedule-a-meeting form | scored: 0.48 |
| `recording_detail` | Recording detail (`#page=recording&item=rec-studio-1116`) | one cloud recording's page | scored: 0.54 |
| `meeting_history` | Previous meeting (`#page=history&item=inst-studio-1116`) | the meeting history page for one past meeting | scored: 0.45 |
| `recordings_list` | Recordings, Cloud recordings (`#page=recordings`) | the cloud recordings list | scored: 0.33 |
| `recordings_trash` | Recordings, Trash (`#page=recordings&tab=trash`) | the recordings trash | scored: 0.41 |
| `summaries` | Summaries (`#page=summary`) | the meeting summaries page | scored: 0.60 |
| `settings_recording` | Settings, Recording tab (`#page=settings&tab=recording`) | Settings, Recording tab | scored: 0.63 |

**N/A pairs**

| Page | Reason |
| --- | --- |
| Recordings, Shared with me (`#page=recordings&tab=shared`) | No reference equivalent: Quorumble lists the recordings and summaries shared with her, where the reference emails a link. This is an approved intentional difference (proposal §4, "Intentional differences from the reference": "Shared with me lists received recordings (the reference emails a link)"), and the proposal's GUI table names no reference article for it. |

All 10 reference pages were captured, so Shared with me is the only N/A pair. For a past meeting the reference opens the same meeting information page as for an upcoming one (topic, time, ID, invite link, Start, Edit, Delete), so `meeting_history` measures that page for a held meeting; Quorumble's Previous meeting page is a page of its own with the meeting's segments and chat.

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
- **Recording detail's card grid.** The 1-across "card" column (366 x 81 px) is the transcript cue list beside the drawn picture. The redrafted cue text wraps to two lines, so the cues are now just over the scorer's 80 px card height. Whether that matters depends on the reference play page's own transcript panel, and the reference play page has no such column: see [Scores](#scores).
- **Content start.** The Recordings and Trash tables start at 105-107 px because each row begins with its 112 px drawn thumbnail. The Schedule form and Settings start at 32 px because their breadcrumbs, title and tabs sit at the gutter and outweigh the text inside the rows.
- **One column everywhere.** No page forms a card grid of rows or a side column. Recording detail and the summary detail put a 520 px band (the picture beside the Transcript and Summary tabs) under the scorer's 540 px column height.

## Reference run (`reference.json`)

| Item | Value |
| --- | --- |
| Date | 2026-12-14 |
| Source | the owner's 10 redacted MHTML files ([Reference source](#reference-source)), opened as `file://` pages |
| Browser, viewport and settle time | as the candidate run: Chromium 141.0.7390.37 (headless) through Playwright for Python 1.56.0, `--browser chromium`, 1280x900, `--settle-ms 2500` |
| Pages measured | 10 of 10, facts version 9, no measurement error; the printed titles are the portal's page titles, not sign-in or error pages |
| Comparison | `layout_compare.py reference.json candidate.json` (step 3): [`layout-compare.txt`](layout-compare.txt), [`layout-compare.json`](layout-compare.json) |

## Scores

Average **0.55** over 10 pairs, pass mark 0.5: **passed**. Two gaps are on every pair: the reference top bar is 106 px (a utility strip above the main bar) against Quorumble's 64 px (60%), and its rail is 300 px against 240 px (80%).

| Pair | Score | Lowest facts (Quorumble / reference) | Reason |
| --- | --- | --- | --- |
| `meetings_previous` | 0.81 | cells per row 3 / 2 | Quorumble puts the time, the topic and the actions in three cells |
| `meetings_upcoming` | 0.75 | row height 65 / 134 px | the reference puts the meeting ID on a second line under each topic, with wide spacing; Quorumble keeps one line per meeting |
| `settings_recording` | 0.63 | columns - / 2; content width 470 / 763 px | the reference puts a section index (General, Share, ...) beside the settings; Quorumble has one 470 px column |
| `summaries` | 0.60 | cards - / 3 across | the tool finds a 3-across grid of 172 x 280 px blocks on the reference page and none on Quorumble's; the list rows themselves agree (93%, 94%, 83%) |
| `recording_detail` | 0.54 | cards 1 across / -; pictures 10% / 1% | the reference shows a small thumbnail beside its file list (a grey block after redaction); Quorumble shows a large drawn picture with the transcript cues beside it, which the tool counts as a card column |
| `schedule_form` | 0.48 | list rows 974 x 98 px / none | Quorumble's labelled form rows form a list; the tool finds no list in the reference form |
| `meeting_detail` | 0.46 | list rows 974 x 72 px / none | the same: Quorumble's label-value rows form a list; the tool finds none in the reference page |
| `meeting_history` | 0.45 | list rows 974 x 55 px / none | as Meeting detail: the reference shows the same meeting information page for the held meeting |
| `recordings_trash` | 0.41 | list rows 974 x 107 px / none; content start 105 / 40 px | the reference table shows 3 rows, in a frame that scrolls sideways, but the tool finds no list in it; Quorumble's rows start after a 112 px thumbnail |
| `recordings_list` | 0.33 | list rows 974 x 84 px / none; content start 107 / 34 px | as Trash |

- **"More alike another reference page":** the tool prints this on 9 pairs. Every reference page shares the same 106 px bar, 300 px rail and a column of about 900 px. A Quorumble page close to one reference page is therefore close to several. The pairs follow the pair table, page by page.
- **The build's 0.6 target** is not met on six pairs. The common gaps are the top bar height and the rail width. Changing them changes every page of the GUI, so it waits for the next GUI capture and sequence run (M3).

## Next steps

1. Review decides whether the redacted captures count as references.
2. M3: raise the six pairs under 0.6, starting with the top bar height and the rail width. Then run the GUI capture, the sequences, the candidate measurement and the comparison again.
