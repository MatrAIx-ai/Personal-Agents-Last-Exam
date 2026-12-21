# Layout capture

On Dec 3, 2026, a live signed-out GitHub session supplied the reference pages for sindresorhus/p-map. Its single branch makes a short branch listing, so the branches pair uses expressjs/express. The App session used Tomás Reyes in the demo launcher's fresh `gui-demo` seed. Both sessions used a 1280 by 900 viewport.

The capture used Python 3.13.5 and Python Playwright 1.65.3. Both sides used Google Chrome 156.0.8078.47, the layout script's default browser. The layout measurement preceded the page-title polish, which does not change layout.

The result was **average 0.77 over 16 pages, pass**. The pass mark was 0.50. The report includes both screenshots, the measured dimensions and the score for each pair. [Comparison report](report/index.html) · [Score output](layout-compare.txt) · [Reference facts](reference.json) · [App facts](candidate.json)

## December comparison

The score above describes the December 3 desktop capture. The repository actions, file rows, pull conversations and profile tabs have since changed. The current App PNGs cover both 1280 by 900 and 390 by 844. Match the reference shots to the action, scroll position and viewport in the [workflow index](../README.md#workflow-sequence).

After the reference captures, regenerate `reference.json`, `candidate.json`, `shots-ref/`, `shots-app/`, both capture logs, `layout-compare.txt` and the HTML report with its images for each viewport. Use a separate output directory for each size.

### December re-run, desktop and mobile

On Dec 6, 2026 the signed-out GitHub reference (sindresorhus/p-map) and the current App (the `gui-demo` seed, Tomás Reyes) were measured again in Google Chrome at 1280 by 900 and at 390 by 844, with Python Playwright. The nine pages are the repository, file, issues, issue thread, pulls, pull conversation, pull files and the two profile pages. Files are in [december/desktop](december/desktop) and [december/mobile](december/mobile), each with its own reference facts, App facts, screenshots, run logs, score output and report.

- **Desktop:** average 0.74 over 9 pages, pass (pass mark 0.50). Lowest pairs are the profile pages (0.55) and the pull conversation (0.64). The repository page is 0.69.
- **Mobile:** average 0.66 over the 6 pages that paired. The script reports it as incomplete because GitHub did not load for the issues list and the pulls list on this run (browser network errors, listed as unscored in `december/mobile/layout-compare.txt`). The repository page (0.44), the pull conversation (0.46) and the repositories tab (0.46) are the weakest pairs.
- **Signed-in steps:** GitHub shows Star, Fork and the pull request form only to a signed-in account, so those steps have no signed-out reference and are not scored. The Star count, reload persistence and Stars tab are covered by the App screenshots in the workflow index and by the browser suite.

## Commands

From the repository root, start the Host in one terminal and keep it running.

```sh
node apps/forkyard/scripts/serve-demo.cjs --seed gui-demo --port 8795
```

In a second terminal at the repository root, set the paths and paste the full access URL printed by the launcher when prompted. The commands below use the original capture directory. Use a separate checkout to reproduce the capture while preserving the archived files.

```sh
S="$(pwd)/skills/env/skills/gui-layout-compare/scripts"
cd apps/forkyard/evidence/layout
read -r -p 'Demo access URL: ' ACCESS_URL
B="http://127.0.0.1:8795"
R="$B/tidewater/tidewater"

python3 "$S/layout_facts.py" reference.json --width 1280 --height 900 --shots shots-ref \
  repo-code=https://github.com/sindresorhus/p-map \
  file-view=https://github.com/sindresorhus/p-map/blob/main/index.js \
  issues-list="https://github.com/sindresorhus/p-map/issues?q=is%3Aissue" \
  issue-thread=https://github.com/sindresorhus/p-map/issues/93 \
  pulls-list="https://github.com/sindresorhus/p-map/pulls?q=is%3Apr" \
  pull-conversation=https://github.com/sindresorhus/p-map/pull/92 \
  pull-files=https://github.com/sindresorhus/p-map/pull/92/files \
  commit-history=https://github.com/sindresorhus/p-map/commits/main \
  commit-detail=https://github.com/sindresorhus/p-map/commit/d61b6a33 \
  branches=https://github.com/expressjs/express/branches \
  tags=https://github.com/sindresorhus/p-map/tags \
  releases=https://github.com/sindresorhus/p-map/releases \
  release-detail=https://github.com/sindresorhus/p-map/releases/tag/v7.1.1 \
  compare=https://github.com/sindresorhus/p-map/compare/v7.1.0...v7.1.1 \
  profile=https://github.com/sindresorhus \
  profile-repositories="https://github.com/sindresorhus?tab=repositories"

python3 "$S/layout_facts.py" candidate.json --browser chrome --width 1280 --height 900 \
  --shots shots-app --first "$ACCESS_URL" \
  repo-code="$R" \
  file-view="$R/blob/main/src/parse_tz.js" \
  issues-list="$R/issues" \
  issue-thread="$R/issues/12" \
  pulls-list="$R/pulls" \
  pull-conversation="$R/pull/40" \
  pull-files="$R/pull/40/files" \
  commit-history="$R/commits/main" \
  commit-detail="$R/commit/78a86274e0bc6265d688e9d01ba0add74366548b" \
  branches="$R/branches" \
  tags="$R/tags" \
  releases="$R/releases" \
  release-detail="$R/releases/tag/v0.9.0" \
  compare="$R/compare/v0.8.0...v0.9.0" \
  profile="$B/ihalvorsen" \
  profile-repositories="$B/tomasreyes?tab=repositories"

python3 "$S/layout_compare.py" reference.json candidate.json --title "Forkyard and GitHub" > layout-compare.txt
```
