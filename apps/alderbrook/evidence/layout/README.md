# Layout comparison: Alderbrook Mutual and GEICO

Made with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`). Open `report/index.html` (desktop) and `mobile/report/index.html` (narrow window) from a checkout to see each pair side by side with its score. GitHub shows those files as source.

- **Desktop (1048 x 1739): 4 of 4 pairs scored, average 0.53, pass mark 0.50, pass.**
- **Narrow window (440 x 956): 3 of 3 pairs scored, average 0.43, pass mark 0.50, fail.** The `claims` pair scores 0.00 and the `home` pair 0.33 (reasons below). The policy page has no narrow-window capture (see below). No element was added or shaped to raise a score.

## Why GEICO and not Progressive

Progressive stays the workflow reference of the approved plan and of the posted GUI scope. Its claims center needs a signed-in Progressive policy, and the author has none. The public Progressive help pages that the scope names show no screenshot of the claims center any more (read on 3 December 2026), and a help page must not replace the business page in scoring. The author holds a GEICO auto policy, so the measured reference is GEICO's signed-in account and claims portal. The maintainer is asked in the pull request to accept GEICO for the measured screens.

## Reference: GEICO, measured live

- Measured on 3 December 2026 in the author's own signed-in GEICO session in Chrome. Desktop: inner viewport **1048 x 1739** (a portrait screen). Narrow window: inner viewport **440 x 956**. The Alderbrook pages are measured at exactly the same sizes.
- **Why 440 px and not 390 px:** Chrome does not make a desktop window narrower than about 440 px, and the GEICO pages need the author's signed-in desktop session. So the narrow-window pairs are 440 x 956, not a 390 px phone. The Alderbrook pages are also checked at 390 x 844 by the browser test.
- The facts were measured with the `FACTS` script of `scripts/layout_facts.py` (facts version 9) on the live page, before anything was changed. GEICO draws much of its content in closed shadow DOM, which the measure cannot see into; the layout tool has the same limit.
- GEICO's text sits in closed shadow DOM, so it could not be replaced. The desktop pictures of `claims`, `report-claim` and `policy` were taken with the whole page blurred (7 px), the desktop `home` picture with every text replaced by X, x and 0 and the photo blurred, and the narrow-window pictures with the whole page blurred (14 px). No picture holds readable personal data.
- The browser tool scaled the screenshots (desktop 844 x 1400, narrow window 384 x 831). They show the same view, only smaller. The narrow-window pictures were saved as PNG and converted to JPEG for the report.
- The GEICO account pages (`home`, `policy`) follow the author's system dark theme; the claims portal is light. Colours are not scored. Alderbrook keeps its own light theme.
- `reference.json` (and `mobile/reference.json`) hold the measured facts in the shape that `layout_facts.py` writes, one key per pair, with `shot` pointing to the masked picture. They were not made by `layout_facts.py` on a URL, because the pages need the author's session.
- The raw captures are kept on the author's machine, outside this repository.

## Same state on both sides

GEICO's "Your claims" list is empty (the author has no claim). So the `claims` pair measures Alderbrook on the same evaluation account **as of 1 March 2025, before its first claim**: an empty list on both sides. The other pairs use the default account as of 8 April 2026.

What the tool measures on the claims page differs. GEICO's page has three start choices (report a claim, glass, roadside) and more text in its blocks, so the tool finds a content column and a list of three rows. Alderbrook's empty claims page has a heading, two start choices (an auto claim, a renters claim) and the empty message: fewer than 12 pieces of text, so the tool finds no content column, and two rows, so it finds no list (a list needs three). Only the top bar is compared. Glass and roadside are outside the App. When a request waits for an answer, Alderbrook shows a separate "Waiting for your answer" block above the start choices; it is a workflow 3 entry, not a start choice, and it is not on the empty account.

## Desktop pairs (1048 x 1739)

| Pair | GEICO page | Alderbrook page | State on both sides | Score | Worst rows and why |
| --- | --- | --- | --- | --- | --- |
| `claims` | Claims portal home | `/claims` on the account as of 1 March 2025 | Start choices, "Your claims" empty | 0.17 | Content and list rows 0%: Alderbrook's empty page has too little text for a content column and two start choices, under the three that make a list (see above). The top bar agrees (98%) |
| `report-claim` | Report a claim, first page "Start a new claim", nothing entered | `/claims/new` | First page, nothing entered | 0.50 | List rows 0%: GEICO's page has three full-width blocks of one kind, 1048 px wide and 663 px tall, that have no visible edge in the picture (probably page wrappers). Alderbrook has no such blocks, and none were added. Content start and width agree (96% and 99%): a "what to expect" card, a link, a grey notice and Start claim on the right |
| `policy` | View policy: term tabs, banner, details, vehicles, drivers | `/policies/pol-auto-2507` | The current term of an auto policy | 0.69 | Row height 54% and cells per row 50%: each Alderbrook vehicle row holds a drawing beside its details. Picture share 0% agreement: GEICO shows no vehicle picture; Alderbrook draws one per vehicle. The tool notes that the page is a little more like the GEICO report-claim page (0.76), because both have full-width rows; it is the policy page (tabs, banner, coverages, vehicles, drivers) |
| `home` | Account dashboard: greeting band, policy card, billing and renewal | `/policies` | Overview of the policies in force | 0.73 | Row height 56%: Alderbrook's detail rows are 44 px, GEICO's 79 px. Picture share 0% agreement: Alderbrook's drawings are inline drawings that the measure does not count. Alderbrook has no billing (the App has no premiums or bills) |

## Narrow-window pairs (440 x 956)

| Pair | GEICO page | Alderbrook page | Score | Worst rows and why |
| --- | --- | --- | --- | --- |
| `claims` | Claims portal home, "Your claims" empty | `/claims` on the account as of 1 March 2025 | 0.00 | Nothing agrees: at this width the measure finds no top bar on GEICO's page but finds its content column; on Alderbrook's empty page it finds the 60 px header and no content column (too little text). The two pages share no measured structure |
| `report-claim` | Report a claim, first page | `/claims/new` | 0.96 | A 60 px bar and one column on both sides |
| `home` | Account dashboard | `/policies` | 0.33 | Top bar 31%: GEICO's greeting band counts as part of its top bar (197 px); Alderbrook's greeting band with its drawing is taller at this width and does not count as a bar. Cards 0%: the measure finds a grid of Alderbrook's policy cards and vehicle drawings, and no grid on GEICO's dark dashboard. Not restyled for the score; the page keeps its drawings and its card layout |
| `policy` | not captured | `/policies/:policy_id` | N/A | Leaving the GEICO claims portal at this width opened a "Leave site?" browser dialog, and the capture stopped there. Policy stays a desktop-only pair |

## N/A pairs (not measured)

- Claim summary with requests and decisions (`/claims/:claim_id`), answer a request (`/claims/:claim_id/requests/:request_id`) and the payments of a claim (`/claims/:claim_id/payments`): the author has no GEICO claim, and a real claim cannot be filed only to capture a page.
- Report a claim, the form after the first page (`/claims/new/loss`): GEICO's next step asks for the real loss; going further would start a real claim.
- Notifications (`/notifications`): a read-only page outside the core workflows; not captured.
- Policy at 440 x 956: see above.

## Alderbrook side

- App: Alderbrook 1.0.0, the working tree of this pull request on top of `8832a83` (local merge of `origin/main`). The pages are served from a prepared copy of the package by `examples/web.cjs` (public Web Host `runtime/web/server.cjs`, runtime 1.6.0).
- Runs: two fresh `sandbox` runs. The default evaluation account `alderbrook-abernathy` as of `2026-04-08T10:00:00-04:00` for `report-claim`, `policy` and `home`, and the same account as of `2025-03-01T10:00:00-05:00` (policies, no claim) for `claims`. Synthetic data. No write was made before measuring.
- Browser: Google Chrome 158.0.8127.108 (headless, `--browser chrome`), Playwright 1.56.0 for Python. Device scale 1, settle time 1200 ms (the default). Each run was measured in one session opened by `--first` with its access link; the two facts files were joined into `candidate.json`.

## Commands

From the repository root, with two Hosts started (access links in `ACCESS` and `ACCESS_EMPTY`):

```sh
node apps/alderbrook/examples/web.cjs --port 4661 --run measure
node apps/alderbrook/examples/web.cjs --port 4662 --run measure-empty --as-of 2025-03-01T10:00:00-05:00
S=skills/env/skills/gui-layout-compare/scripts; E=apps/alderbrook/evidence/layout; B=http://127.0.0.1:4661; BE=http://127.0.0.1:4662
T=$(mktemp -d)
python3 $S/layout_facts.py $T/empty.json --width 1048 --height 1739 --shots $E/shots-app --first "$ACCESS_EMPTY" claims="$BE/claims"
python3 $S/layout_facts.py $T/main.json --width 1048 --height 1739 --shots $E/shots-app --first "$ACCESS" \
  report-claim="$B/claims/new" policy="$B/policies/pol-auto-2507" home="$B/policies"
# Join the two files; each shot path becomes shots-app/<file>, relative to candidate.json.
python3 -c "import json,os;a=json.load(open('$T/empty.json'));a.update(json.load(open('$T/main.json')));[v.update(shot='shots-app/'+os.path.basename(v['shot'])) for v in a.values() if v.get('shot')];json.dump(a,open('$E/candidate.json','w'),indent=1)"
python3 $S/layout_compare.py $E/reference.json $E/candidate.json --title "Alderbrook Mutual and GEICO (claims and policy pages, 1048 x 1739)" > $E/layout-compare.txt
```

For the narrow window, run the same with `--width 440 --height 956`, `--shots $E/mobile/shots-app`, without the `policy` pair, into `$E/mobile/candidate.json`, then:

```sh
python3 $S/layout_compare.py $E/mobile/reference.json $E/mobile/candidate.json --title "Alderbrook Mutual and GEICO (narrow window, 440 x 956)" > $E/mobile/layout-compare.txt
```
