# Layout comparison

Measured with `pale-env:gui-layout-compare` (`skills/env/skills/gui-layout-compare`, revision `f0c22ed`). Each side is laid out in a real browser and the structures are compared; nothing is judged from screenshots.

**Result: 0.98 on the one measured pair, pass (mark 0.50).** Four planned pairs are N/A, with the reason below.

| Pair | Reference (live page, measured 2026-12-01) | Tarnloop page | Score |
| :--- | :--- | :--- | ---: |
| `challenges` | https://www.strava.com/challenges, signed out | Challenges view, opened from the access link with the "Challenges" button | 0.98 |

| Not measured | Tarnloop view | Reason |
| :--- | :--- | :--- |
| Feed and activity page | Training log with the activity beside it | The original shows these only after sign-in. A public activity page would be a real person's activity. |
| Followers and follow requests | People | Sign-in only. |
| Privacy controls | Privacy settings | Sign-in only. |
| Notifications | Notifications | Sign-in only. |

The help articles listed in [`../README.md`](../README.md) describe those four workflows. A help article is not the page of the step it describes, so none is used as a layout reference. If an MHTML of each page, saved from a signed-in session, is provided, the same commands measure them; the MHTML itself stays outside the repository.

## Files

- `reference.json`, `candidate.json`: the measured facts of each side.
- `layout-compare.txt`: the score and the structure table.
- `report/index.html`: the report page. Open it from a checkout. It shows Tarnloop's picture. The reference side has no picture: it is a third-party page, so it was measured without `--shots` and is not copied into this repository. The first command below with `--shots shots-ref` added reproduces it.

## Commands

From the repository root, with Tarnloop served on the shared Web Host:

```sh
node runtime/web/server.cjs --app tarnloop --registry apps/tarnloop/registry.json --run layout --profile sandbox --port 4621
S=skills/env/skills/gui-layout-compare/scripts
python3 $S/layout_facts.py reference.json --width 1280 --height 900 --browser chromium --settle-ms 4000 challenges=https://www.strava.com/challenges
python3 $S/layout_facts.py candidate.json --width 1280 --height 900 --browser chromium --settle-ms 1500 --shots shots-app \
  --first "<access link printed by the Host>" challenges="http://127.0.0.1:4621/" --click challenges=Challenges
python3 $S/layout_compare.py reference.json candidate.json --title "Tarnloop and the original" --report report > layout-compare.txt
```

## What was measured

| | |
| :--- | :--- |
| App | Tarnloop 1.0.0 at the implementation commit named in the PR's submission comment |
| Host | `runtime/web/server.cjs`, runtime 1.6.0 |
| Browser | Chromium 153 through Playwright 1.63 (Python) |
| Viewport and settle time | 1280 × 900, the viewport of the screenshots; 4000 ms for the reference and 1500 ms for Tarnloop |
| Account | `tarnloop-kalinda`, the synthetic account of `fixtures/minimal.json`, at the fixture clock. A new run, no writes. |
| Reference state | Signed out, cookie notice not answered. No personal data is on the page or in the facts file. |

## Reading the table

| Fact | Tarnloop | Reference | Note |
| :--- | ---: | ---: | :--- |
| Top bar height | 57 | 55 | One bar with the name, the views and the account. |
| Cards across, width, height | 4, 293, 271 | 4, 293, 270 | One card per challenge, in a grid under each heading. |
| Content starts at | 32 | 48 | Kept: Tarnloop's note, sport buttons and headings start at the page margin. |
| Content width | 1192 | 1098 | Kept: follows from the line above. |

Differences that are meant: Tarnloop's own name, colour and wording; no artwork on the cards, since a challenge here has no image; each card also shows the athlete's progress and leaderboard total, which the task workflows need; and headings group the cards by the athlete's state (joined, open, ended) instead of by sponsor or sport.
