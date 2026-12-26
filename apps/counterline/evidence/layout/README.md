# Counterline GUI layout comparison

Measured layout evidence for the help-center screenshot pairs, made with the `gui-layout-compare` skill (upstream PR #319): the same structure facts measured in a real browser on Zendesk's live help center and on Counterline's help center, scored from 0 to 1 per page. This is a layout result, not App acceptance; the screenshot pairs in [../reference/pairs/](../reference/pairs/) and the ordered sequences stay the GUI evidence.

**Result: average 0.90 over pairs 01 and 02, pass mark 0.50, pass.** Open [report/index.html](report/index.html) from a checkout (GitHub shows HTML as source) for both pictures of each pair side by side with its structure table. The text output is [layout-compare.txt](layout-compare.txt).

| Pair | Page | Score | Worst rows |
| :--- | :--- | ---: | :--- |
| 01-help-article-1280 | Help article at 1280x800 | 0.80 | picture share 0% vs 4% (Zendesk's article has a diagram; Counterline's article is text only); list row height 48 vs 24 (the largest list on our page is the article's paragraphs, two lines each at this width, while Zendesk's is its 12-item topic list of one-line rows; our section list and steps are one-line rows but shorter lists) |
| 02-help-article-390 | Help article at 390x844 | 0.99 | card height 144 vs 125 (related-article cards, title and tags); top bar height 216 vs 206 (our header keeps the page links visible as a row instead of a menu button) |
| 03-help-search | Search results | N/A | support.zendesk.com/robots.txt disallows the live search page `/hc/*/search`; the reference for this pair is Zendesk's documentation figure, a screenshot, which the skill cannot measure. Justified N/A: omitted from both measurement lists. |
| 04-07 | Case intake, conversation, offered terms, case list and status | N/A | The Zendesk pages need a signed-in customer (and `/hc/*/requests/` is disallowed by robots.txt); only documentation figures are public. Justified N/A: not measured. |

Before this rework the help center sat inside the desk frame with its side rail and no top band, and its article had too little text for a content column: pair 01 scored 0.00 and pair 02 0.16. The help center is now a customer-facing site (full-width header with brand and page links, search band, breadcrumbs, no side rail, centred article column with an "In this article" list and related articles, stacked at phone width).

## What was measured

| | Reference (Zendesk) | Candidate (Counterline) |
| :--- | :--- | :--- |
| 01-help-article-1280 | https://support.zendesk.com/hc/en-us/articles/4408837910426-Help-center-guide-for-end-users at 1280x800 | The Host's page `http://127.0.0.1:PORT/` (no URL of its own per state): Help center, search "fee", open "Questions about your annual fee", at 1280x800 |
| 02-help-article-390 | the same URL at 390x844 | the same state, viewport resized to 390x844 |

- **Reference source and capture date:** the live page above, measured on 2026-12-02 (00:37 UTC) with `layout_facts.py --browser chromium` (Playwright for Python 1.63.0, Chromium 157.0.8103.78 headless, the same browser as the candidate), settle time 1200 ms. Not refetched for this run; the same `reference-1280.json` and `reference-390.json` were merged into `reference.json`. No MHTML was saved. In the report's reference pictures the article author's name and avatar are blurred; nothing else on those pages is personal data.
- **App commit:** `35ebc1e` (Counterline: help center as a customer-facing help site), the App and its GUI are unchanged since (the evidence commit changes only `evidence/` and the evidence index script).
- **Host:** the shared public Web Host, `runtime/web/server.cjs` in this checkout, with `apps/counterline/registry.json` (Counterline 0.1.0).
- **Browser (candidate):** Playwright for Python 1.63.0, Chromium 157.0.8103.78 headless, device scale factor 1, time zone America/New_York, locale en-US; settle time 1200 ms after `document.fonts.ready`.
- **Run and seed:** run `evidence-counterline`, seed `fixtures/minimal.json` with `fixtures/binding.json` at virtual time 2026-12-02T09:00:00-05:00, as `tests/evidence.capture.cjs` sequence 8; synthetic account `counterline-jordan` (Larchmont Card Services). The article is the fixture's `kb-annual-fee` help article.
- **Viewport:** 1280x800 for pair 01 and 390x844 for pair 02, the viewports of the reference pairs.
- **Defaults:** ceiling 0.97, pass mark 0.50.

## Commands

From the repository root, with Python 3.9+ and `pip install playwright`. `SKILL` is the skill's `scripts/` folder; `tools/` here holds the two helpers used.

```sh
# Reference (done once, 2026-12-02; not repeated)
python3 SKILL/layout_facts.py reference-1280.json --width 1280 --height 800 --browser chromium --shots shots-ref 01-help-article-1280=https://support.zendesk.com/hc/en-us/articles/4408837910426-Help-center-guide-for-end-users
python3 SKILL/layout_facts.py reference-390.json --width 390 --height 844 --browser chromium --shots shots-ref 02-help-article-390=https://support.zendesk.com/hc/en-us/articles/4408837910426-Help-center-guide-for-end-users

# Candidate: start the Host with the evidence seed (prints "ACCESS <url>"), then reach the states as sequence 8
# does and evaluate FACTS there (the states have no URL of their own and need a search typed in, so --click is
# not enough). Stop the Host afterwards.
node apps/counterline/evidence/layout/tools/host.cjs . STATE_DIR &
python3 apps/counterline/evidence/layout/tools/candidate.py SKILL ACCESS_URL OUT_DIR   # writes candidate-1280.json, candidate-390.json

# Merge the two viewports into one file per side, leaving out 03-help-search (justified N/A), then score
python3 -c 'import json; r={}; c={}
[r.update(json.load(open(f))) for f in ("reference-1280.json","reference-390.json")]
[c.update(json.load(open(f))) for f in ("candidate-1280.json","candidate-390.json")]; c.pop("03-help-search")
json.dump(r,open("reference.json","w"),indent=1); json.dump(c,open("candidate.json","w"),indent=1)'
python3 SKILL/layout_compare.py reference.json candidate.json --title "Counterline help center and the Zendesk help center" > layout-compare.txt
```

`layout_compare.py` writes `report/` beside `reference.json`, with copies of the pictures in `report/shots/`. The `shot` paths in the facts files point at the measurement's own `shots-ref/` and `shots-app/` folders, which are not committed; the facts files are enough to rerun the scoring.
