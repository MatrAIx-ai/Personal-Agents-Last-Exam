# Posterloft pages: layout comparison

Measured with the repository's `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`), facts version 9.

**Result: pass.** Three pairs measured, average 0.70, pass mark 0.50. This is a layout result, not acceptance of the App.

| Pair | Score | Reference page (live, not signed in) | Posterloft page |
| :--- | ---: | :--- | :--- |
| `program-day` | 0.78 | `https://neurips.cc/virtual/2026/loc/atlanta/day/12/10`, as it loads | `http://127.0.0.1:4317/program?day=2026-03-10`, nothing filtered, no session opened |
| `paper-detail` | 0.74 | `https://neurips.cc/virtual/2026/loc/atlanta/poster/139353` | `http://127.0.0.1:4317/paper?id=paper-1425` |
| `program-week` | 0.59 | `https://neurips.cc/virtual/2026/loc/atlanta/calendar`, as it loads | `http://127.0.0.1:4317/program`, as it opens |
| `agenda` | N/A | `https://neurips.cc/MyStuff` answers with the sign-in form | `/agenda` |
| `author-tasks` | N/A | `https://neurips.cc/PosterUpload` and My Stuff answer with the sign-in form | `/author` |

The proposal planned `program-day` and `paper-detail` as the measured pairs. `program-week` is added because the Schedule page opens on the whole edition and the reference has that page too. The two N/A pairs are left out of both measurement lists, as the skill asks; their reasons and the pictures of the implemented pages are in [`../gui/README.md`](../gui/README.md), with the differences of every pair explained beside its score.

## Files

| File | What it is |
| :--- | :--- |
| `reference.json` | Facts of the three reference pages |
| `candidate.json` | Facts of the three Posterloft pages |
| `layout-compare.txt` | Scores and the structure table of each pair |
| `report/index.html` | The side-by-side report with its pictures. Open it from a checkout; GitHub shows it as source. |

## What was measured, and when

| | |
| :--- | :--- |
| Reference capture | 2026-12-14, 04:11 UTC, the three addresses above. No MHTML was saved; the pages were measured live. |
| App | posterloft 0.1.0 on repository revision `4d815e7c733d100a6783b1d59048c7eb0e450af6`; the commit is the one that holds this file. Package digest at the measurement `9be1fc53d5a7cb3c11ef77109fa870fc34c0a9f4bbadb4cb218c044f6315a26a` (the command is in [`../gui/README.md`](../gui/README.md)). The package was changed afterwards, on 2026-12-15, without touching anything the three measured pages load: `gui/`, `src/`, `service.cjs`, `plugin.cjs`, `tools.json`, `schemas/` and `fixtures/` are the same files. What changed is `README.md`, `tests/browser.cjs` and `tests/business.test.cjs`, `dev/build-gui-evidence.cjs`, and the new `tests/suite-anchor.cjs` and `data/evaluation/anchor/`. The browser run in `../gui/` is on the changed package and gives its digest. |
| Host | pale-public-app-examples 1.6.0, `runtime/web/server.cjs`, Core API 1.2.0, Node.js v18.19.1, Linux x64 |
| Run and account | Run `layout`, policy profile `sandbox`, `fixtures/minimal.json` as seeded, signed in as the fixture's Maya Chen. Nothing was written before the measurement. |
| Browser | Chromium 141.0.7390.37 headless through Playwright 1.56.0 for Python (`tests/gui_layout_compare/requirements.txt`) |
| Viewport and settle time | 1440 × 900, device scale 1, 3000 ms after load, on both sides |

## Commands

From the repository root. `uv run --with playwright==1.56.0` stands for any Python with that Playwright installed.

```sh
# Step 2, reference side: needs network
uv run --with playwright==1.56.0 python3 apps/posterloft/dev/layout-reference.py

# Step 2, Posterloft side: start the Host, then measure with the access address it prints
npm run web -- --app posterloft --registry apps/posterloft/registry.local.json --profile sandbox --port 4317 --run layout
cd apps/posterloft/evidence/layout
uv run --with playwright==1.56.0 python3 ../../../../skills/env/skills/gui-layout-compare/scripts/layout_facts.py candidate.json \
  --width 1440 --height 900 --browser chromium --settle-ms 3000 --shots shots-app \
  --first "http://127.0.0.1:4317/#access=…" \
  "program-week=http://127.0.0.1:4317/program" \
  "program-day=http://127.0.0.1:4317/program?day=2026-03-10" \
  "paper-detail=http://127.0.0.1:4317/paper?id=paper-1425"

# Step 3
python3 ../../../../skills/env/skills/gui-layout-compare/scripts/layout_compare.py reference.json candidate.json \
  --title "Posterloft and the reference conference site" > layout-compare.txt
```

`shots-ref/` and `shots-app/` are written by step 2 and copied into `report/shots/` by step 3. They are not committed (`.gitignore`); without them step 3 still scores the two facts files and writes a report with no pictures.

## Why the reference side has its own script

`dev/layout-reference.py` imports the skill's `layout_facts.py` and uses its page load, its `FACTS` and its picture routine unchanged, so the facts are what `layout_facts.py` gives for the same addresses. It exists for two things the command line has no option for, both done after the page is measured and before its picture is taken:

- the site's cookie notice, a fixed bar across the window, is hidden, so that it does not cover the page in the picture;
- photographs of people are blurred with a CSS filter (one, a speaker portrait on the day page). Names on the public program are left as they are.

The same script saves the first screen of each reference page to `../gui/reference/`, with its address, title and capture time in `../gui/reference/reference.json`.

## The reference day

The reference has three days with poster sessions in Atlanta: Wednesday 12/9, Thursday 12/10 and Friday 12/11. Thursday is the day page the Schedule page's day view was built against, and it is the pair above. The three day pages do not measure alike (their event cards are 217, 368 and 368 px tall with 2, 4 and 2 cells), so the same Posterloft page was scored against the other two afterwards, on 2026-12-14: 0.67 against Wednesday and 0.73 against Friday. With either of them in Thursday's place the run still passes (average 0.67 or 0.69). Those two measurements are not in the files here.

## Limits of this measurement

- Structure only, sampled to 2400 px from the top: it says nothing about whether a control works. The ordered sequences in [`../gui/README.md`](../gui/README.md) do that.
- The smoke fixture is small: two sessions a day and no abstracts. On `program-week` this is why the tool finds the four day columns as the card grid and not the event blocks inside them.
