# Layout comparison

Measured with `pale-env:gui-layout-compare` (`skills/env/skills/gui-layout-compare`). Each side is laid out in a browser at 1280 × 900 and the structures are compared; nothing is judged from the pictures.

**Result: 0.88 over five pairs, pass (mark 0.50).** It was 0.96 before the second review pass and 0.89 after it. In the third pass Privacy Controls went from 0.98 to 0.90, when its settings became cards that open in place as on the original; My Profile went from 0.69 to 0.72 and Challenges from 0.87 to 0.85 (see "Reading the tables"). The score is the tool's measurement of structure. Whether a page reads as the original's is judged by eye, in the table "What still differs" of [`../README.md`](../README.md). One pair is N/A, with the reason below.

| Pair | Reference (the original; signed-in pages 3 December 2026, challenges 9 December 2026) | Tarnloop page (14 December 2026) | Score |
| :--- | :--- | :--- | ---: |
| `log` | https://www.strava.com/athlete/training, signed in | `#/log` | 0.96 |
| `activity` | https://www.strava.com/activities/<id>, signed in, an activity typed in by hand | `#/activities/act-m028`, an activity typed in by hand | 0.94 |
| `people` | https://www.strava.com/athletes/<id>/follows, signed in | `#/people/followers` (My Profile, the Following tab) | 0.72 |
| `privacy` | https://www.strava.com/settings/privacy, signed in | `#/privacy` | 0.90 |
| `challenges` | https://www.strava.com/challenges, signed out | `#/challenges` | 0.85 |

| Not measured | Tarnloop view | Reason |
| :--- | :--- | :--- |
| Notifications | `#/notifications` and the bell | The original has no notifications page on the web: https://www.strava.com/notifications answers "page not found", and notifications open in a small list under the bell in the top bar. Tarnloop has the same bell and list (`../screens/w1-02-bell.png`) and adds a full page behind "See all", because a task may need an old notification. There is no page to measure it against. |

`report/index.html` shows both pictures of every pair side by side: the first screen of each side, as measured. The whole-page pictures of the four signed-in pages are not in the report; they are in [`../reference/`](../reference/) and linked from [`../README.md`](../README.md). Open the report from a checkout.

## How the reference was measured

- **Challenges** is public. It was measured again on 9 December 2026 by the tool itself from the live page, signed out, with `--shots shots-ref --click challenges=OK`, so the cookie notice is answered and out of the picture.
- **Log, activity, people and privacy** exist only after sign-in. They were measured on 3 December 2026 in the contributor's own browser (Chrome), signed in to a test account, by the contributor (`smsnobin77`).
  - The account holds three activities typed in by hand with made-up numbers ("Morning Run", "Harbor loop", "River path"), all set to "Only you". It follows nobody and nobody follows it, so the people page was measured with an empty list.
  - The browser window could not be set to 1280 px and the site refuses to be shown in a frame. So for each page a copy of the rendered page (its elements and its style rules, without scripts) was laid out in a 1280 × 900 frame in the same tab, and the tool's own measuring function (`FACTS` in `layout_facts.py`, unchanged) was run inside that frame. The numbers in `reference.json` for these four pages are its output; the pictures are that frame.
  - Before measuring, the account name was replaced by "Test Athlete", the profile photo by a grey disc, and the names and photos of suggested athletes were removed. In the people picture the account's location line was painted over afterwards. Nothing else was changed. No real person's name, photo or activity is in the pictures or the facts.
  - **Whole-page pictures and saved copies.** The measured pictures are first screens. On 9 December 2026 the same four pages were photographed whole, by the same route (a 1280 px copy of the rendered page in the tab, masked, photographed in steps of one screen and joined): [`../reference/*-full.jpg`](../reference/), with the steps in `../reference/parts/`. No file copy of these pages (MHTML or otherwise) is kept anywhere: the copy lives in the tab only while it is measured, and the tool available here cannot save a page to disk. With an MHTML saved from a signed-in session, `layout_facts.py --shots shots-ref log=file:///…/log.mhtml …` measures and photographs in one step; that is the route to use when the pages are measured again.
  - This is a different route from the tool's `layout_facts.py` command line, which cannot sign in. A reviewer with an account can repeat it; signed out, only the challenges command below reproduces.

## Files

- `reference.json`, `candidate.json`: the measured facts of each side.
- `layout-compare.txt`: the scores and the structure tables.
- `report/index.html`, `report/shots/`: the report page with the original's picture (`ref-*.jpg`) and Tarnloop's (`app-*.jpg`) for each pair. The same five originals are in [`../reference/`](../reference/) under readable names.

## Commands

From the repository root, with Tarnloop served on the shared Web Host:

```sh
node runtime/web/server.cjs --app tarnloop --registry apps/tarnloop/registry.json --run layout --profile sandbox --port 4621
S=skills/env/skills/gui-layout-compare/scripts
H=http://127.0.0.1:4621
python3 $S/layout_facts.py ref-public.json --width 1280 --height 900 --browser chromium --settle-ms 9000 --shots shots-ref --click challenges=OK challenges=https://www.strava.com/challenges
python3 $S/layout_facts.py candidate.json --width 1280 --height 900 --browser chromium --settle-ms 1500 --shots shots-app \
  --first "<access link printed by the Host>" log="$H/#/log" activity="$H/#/activities/act-m028" people="$H/#/people/followers" privacy="$H/#/privacy" challenges="$H/#/challenges"
python3 $S/layout_compare.py reference.json candidate.json --title "Tarnloop and the original" --report report > layout-compare.txt
```

`reference.json` is `ref-public.json` plus the four signed-in pages measured as described above. It is unchanged since the second pass: the reference was not measured again, only Tarnloop was.

## What was measured

| | |
| :--- | :--- |
| App | Tarnloop 1.0.0 at the implementation commit named in the PR's submission comment |
| Host | `runtime/web/server.cjs`, runtime 1.6.0 |
| Browser | Tarnloop: Chromium 158 through Playwright (Python), 14 December 2026. The challenges reference: Chromium 153, 9 December 2026. Signed-in pages: Chrome, 3 December 2026. |
| Viewport | 1280 × 900 on both sides |
| Tarnloop account | `tarnloop-kalinda`, the synthetic account of `fixtures/minimal.json`, at the fixture clock. A new run, no writes. |

## Reading the tables

| Pair | Fact | Tarnloop | Reference | Note |
| :--- | :--- | ---: | ---: | :--- |
| all | Top bar height | 57 | 55 | One white bar with the name, the pages, the bell, the account and the add button. |
| log | Row width, height, cells | 1216, 55, 10 | 1216, 55, 8 | One row per activity: sport, date, title, time, distance, elevation, then Edit, Delete and Share, as on the original. Tarnloop has one more column, "Visible to", which the tasks need, and its three actions are three cells where the original's Share is a menu. |
| activity | Content starts at | 51 | 25 | Kept: Tarnloop's activity sits in a bordered panel at the page margin. |
| activity | Picture share | 1% | 1% | The athlete's portrait. A typed-in activity has no map on either side; an uploaded one shows its route map (`../screens/w1-01-activity.png`). |
| people | Columns, widest | 2, 780 | 2, 780 | The tabs and the list on the left, Clubs, Social Stats and My Stats on the right. |
| people | Side boxes | 360 × 142 | 360 × 147 | |
| people | Row width, height, cells | 780, 78, 3 | none | One person per line, as the original lists people. The reference account follows nobody, so the original's list has no row to measure; this line is what keeps the pair near 0.7. |
| people | Content starts at, width | 97, 1076 | 43, 1120 | The same cause: Tarnloop's list is full of followers, each with a portrait to the left of the name. |
| privacy | Columns, widest | 2, 1011 | 2, 1014 | Settings menu on the left. |
| privacy | Row width, height, cells | 940, 199, 4 | 940, 146, 2 | Two cards side by side per row, three rows, as on the original. Tarnloop's rows are taller, and the tool counts the radio and its text as two cells each. With the old value boxes this pair was 0.98; the cards are closer to the original by eye and further by this number. |
| challenges | Cards across, width, height | 4, 293, 326 | 4, 293, 270 | A badge and a banner on top of each card on both sides. Tarnloop's card also shows progress and the leaderboard total, and the longer goal lines of the December list wrap. |
| challenges | Picture share | 28% | none | Both pages open with a large picture beside a white card (see the two pictures in the report). The tool counts Tarnloop's and none of the original's; the reason was not found. |
| challenges | Content starts at, width | 49, 1170 | 48, 1127 | Kept: note, chips and headings start at the page margin. |

Differences that are meant: Tarnloop's own name, colours, wording and drawn pictures; the "What others see" panel on the activity; "Visible to" in the log; a form for every write on an activity, a follower, a tag, a challenge or a zone, which keeps the version it was opened at.
