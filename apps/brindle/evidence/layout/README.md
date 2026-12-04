# Layout comparison: Brindle Card and Chase

Made with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`). Open `report/index.html` from a checkout to see each pair side by side with its score. GitHub shows that file as source.

**Desktop (1048 x 1739): 5 of 5 pairs scored, average 0.86, pass mark 0.50, pass.** **Narrow window (440 x 963): 4 of 4 pairs scored, average 0.88, pass** (report: `mobile/report/index.html`). The Pay card panel is a sixth pair, shown side by side but not scored (see [Pay card panel](#pay-card-panel-not-scored)).

## Reference: Chase, measured live

The reference product of the GUI scope is the Chase credit card account on chase.com. Its pages need a signed-in account, so they were measured in a signed-in Chase session (the author's) in Chrome on 3 December 2026:

- The window was 1048 px wide, with an inner viewport of **1048 x 1739** (a portrait screen). The Brindle pages are measured at exactly the same size, so every pair uses one viewport.
- The facts were measured with the `FACTS` script of `scripts/layout_facts.py` (facts version 9) on the live page, before anything was changed.
- Then every text on the page was replaced with X, x and 0, except a few static column labels that the page draws with CSS (for example "Payment date", "Status" and "Amount" on the narrow payments page). These are generic words, not personal data. Every image was blurred. Only after that were the screenshots taken. So the reference pictures in `shots-ref/` and `report/shots/` hold no personal data: no name, amount, date, merchant or card number.
- The browser tool scaled the screenshots to **844 x 1400**. They show the same 1048 x 1739 view, only smaller. The Brindle screenshots are 1048 px wide, so the two sides of a pair have different picture sizes, not different layouts.
- `reference.json` holds the measured facts in the shape that `layout_facts.py` writes, one key per pair, with `shot` pointing to the masked picture. The URLs are the Chase page addresses with account numbers already replaced by `N` in the app's own routes.
- The raw captures stay outside this repository, in the author's local `gui-build/brindle/raw/` folder.

**Narrow window (440 x 963): 4 of 4 pairs scored, average 0.88, pass.** See [Narrow-window pairs](#narrow-window-pairs-440-x-963). The Brindle pages are also checked at 390 x 844 by the browser test (every route, no sideways scroll, labelled cells), and the 390 x 844 screenshots are in `../gui/mobile/`.

## Pairs

| Pair | Chase page | Brindle page | State on both sides | Score | Worst rows and why |
| --- | --- | --- | --- | --- | --- |
| `account` | Accounts overview: card summary and recent transactions (`/dashboard/overview`) | `/account` | Overview, nothing open | 1.00 | Content width 89%: Chase's text runs a little wider across the two columns. Picture share 1% against 2%: Chase shows a blurred card picture and a photo card; Brindle draws its own card art |
| `statements` | Statements and documents, the statements list (`/mydocs/documents/STATEMENTS/N`) | `/statements` | The statements of the current year | 0.83 | Content start 5% and width 49%: the Brindle left rail and the Back link sit under the same band as the list, so their text counts in the content column. Chase's main column holds the same table (4 cells, rows 45 px) |
| `transaction` | Transaction details of a pending charge (`/transactions/transactionDetails/N/CARD/BAC`) | `/activity/txn-1387` (Harbor Lane Bistro, 84.85, pending) | A pending charge | 0.79 | Cells per row 0%: Chase's rows hold no separate text columns; Brindle's detail rows have a label and a value. Content start 81%: Brindle's panel has a little more padding |
| `payments` | Payment activity (`/payBillsArea/paymentsActivity/selectPayee`) | `/payments` | All payments of the card | 1.00 | Both have a tab band under the top bar, a left rail of 258 px and a table of 4 cells per row |
| `dispute-form` | Report a problem, first step: possible issues, nothing chosen (`/claimsanddisputes/launcherapp/disputereasons`) | `/activity/txn-1365/dispute` (Pier Nine Grill, 108.16) | First step, no reason chosen | 0.67 | Content 0% (two rows): Chase shows fewer than 12 pieces of text, so the measure gives it no content column; Brindle names the charge above the reasons and has 8 reasons, so it has one. The measure says this page is a little more like the Chase transaction page (0.68): both are one centered column under a Back band. It is the same step: a list of reasons as radio options, then Next |

## Pay card panel (not scored)

The Chase capture of the Pay card panel (`/dashboard/overview/index;flyout=payCard`, panel open, nothing entered) measured the overview page under the panel, not the panel: its facts equal those of `account` except the picture share. A score for this pair would score the overview a second time and say nothing about the form. So the pair is left out of `reference.json` and `candidate.json`, and the average above does not use it. The two pictures are kept for a qualitative look only:

| Chase (masked) | Brindle | Same | Different |
| --- | --- | --- | --- |
| [`qualitative/chase-pay-panel-masked.jpg`](qualitative/chase-pay-panel-masked.jpg) | [`../gui/desktop/2-pay-and-cancel/04-filled.jpg`](../gui/desktop/2-pay-and-cancel/04-filled.jpg) (start: `01-start-pay-panel.jpg`) | A panel from the right over the dimmed overview; a card line at the top; the amounts as radio options (minimum, statement balance, current balance, other amount); a grey band with Pay from and the payment date; Cancel and Schedule at the bottom | Brindle shows its own card art and the statement and autopay line in words; Chase shows an expandable line above the amounts |

## Narrow-window pairs (440 x 963)

The author captured Chase again in the same signed-in session on 3 December 2026, in a narrow Chrome window, with the same method: `FACTS` on the live page before masking, then all text replaced with X, x and 0 and all images blurred. Chrome does not let a window get narrower than about 440 px, so these are not 390 px phone captures: the inner viewport is **443 x 963** for `account` and **440 x 963** for the other pages (on those, a vertical scroll bar takes 3 px). Chase already switches to its narrow layout at this width (one column, a menu button, no left rail). The Brindle pages were measured at the same viewport for each pair (443 x 963 for `account`, 440 x 963 for the rest), where Brindle also uses its narrow layout. The masked Chase pictures are 384 x 831 (the browser tool scaled the view). Files: `mobile/reference.json`, `mobile/candidate.json`, `mobile/layout-compare.txt`, `mobile/report/`.

| Pair | Chase page | Brindle page | Score | Main difference |
| --- | --- | --- | --- | --- |
| `account` | Accounts overview | `/account` | 0.88 | Top bar 77%: the bars at the top of the Chase page are taller (179 px) than the Brindle header and chip rows (138 px). Card height 58%: Chase's stacked cards are taller |
| `statements` | Statements list (mobile mode) | `/statements` | 0.90 | Both show a solid Back band and one compact row per statement. Brindle keeps its document links as a chip row above the list (top bar 176 px against 112 px) |
| `transaction` | Details of a posted charge | `/activity/txn-1365` (Pier Nine Grill, posted) | 0.87 | Both are one column under a Back band; Brindle adds the history and Report a problem |
| `payments` | Payment activity as stacked cards | `/payments` | 0.89 | Both stack one card per payment; Brindle's tab band and chip rail make its top bar taller (189 px against 104 px) |

The measure says `payments` is a little more like the Chase overview (0.95): at this width both Chase pages, and both Brindle pages, are a header over one column of stacked cards. Each pair still shows the same page.

**Not scored: Report a problem, first step.** The narrow Chase page shows only the question, the reason options and Next. The measure finds no content column, card grid or list in it (fewer than 12 pieces of text, and rows narrower than 520 px are not a list), so the skill cannot score any page against it. It is left out of the scored lists, and the two pictures are kept side by side: [`mobile/qualitative/chase-dispute-step-1-masked.jpg`](mobile/qualitative/chase-dispute-step-1-masked.jpg) and [`mobile/qualitative/brindle-dispute-step-1.jpg`](mobile/qualitative/brindle-dispute-step-1.jpg). Same: a Back band, the question, the reasons as radio options, Next at the bottom. Different: Brindle names the charge and has 8 reasons. The Pay card panel was not captured at this width; it stays the unscored desktop pair.

Commands for the narrow-window run (Host on port 4651, access link in `ACCESS`):

```sh
python3 $S/layout_facts.py $E/mobile/candidate-443.json --width 443 --height 963 --shots $E/mobile/shots-app --first "$ACCESS" account="$B/account"
python3 $S/layout_facts.py $E/mobile/candidate-440.json --width 440 --height 963 --shots $E/mobile/shots-app --first "$ACCESS" \
  statements="$B/statements" transaction="$B/activity/txn-1365" payments="$B/payments"
# candidate.json is the two files merged (one key per pair)
python3 $S/layout_compare.py $E/mobile/reference.json $E/mobile/candidate.json --title "Brindle Card and Chase, narrow window (440 x 963; account 443 x 963)" > $E/mobile/layout-compare.txt
```

## Help pages

The scope also names the public Chase help pages as qualitative support (see the evidence index). They are never scored, and no frame from them is in this repository.

## Brindle side

- App: Brindle 1.0.0, the working tree of this pull request on top of `c8e8f2a` (local merge of `origin/main`). The pages are served from a prepared copy of the package by `examples/web.cjs` (public Web Host `runtime/web/server.cjs`, runtime 1.6.0).
- Run: a fresh `sandbox` run with the delivered dataset loaded (`--data evaluation`, `data/evaluation/seed.json`), read at `2026-12-31T23:00:00-05:00`. Account `brindle-riley` (synthetic). No write was made before measuring.
- Browser: Google Chrome 158 (headless, `--browser chrome`), Playwright 1.56.0 for Python. Viewport 1048 x 1739, device scale 1, settle time 1200 ms (the default). The pages were measured in one session opened by `--first` with the access link.

## Commands

From the repository root, with the Host started on port 4650 by `node apps/brindle/examples/web.cjs --data evaluation --port 4650` (its access link in `ACCESS`):

```sh
S=skills/env/skills/gui-layout-compare/scripts; E=apps/brindle/evidence/layout; B=http://127.0.0.1:4650
python3 $S/layout_facts.py $E/candidate.json --width 1048 --height 1739 --shots $E/shots-app --first "$ACCESS" \
  account="$B/account" statements="$B/statements" transaction="$B/activity/txn-1387" \
  payments="$B/payments" dispute-form="$B/activity/txn-1365/dispute"
python3 $S/layout_compare.py $E/reference.json $E/candidate.json --title "Brindle Card and Chase (credit card account, 1048 x 1739)" > $E/layout-compare.txt
```

`reference.json` was not made by `layout_facts.py` on a URL, because the Chase pages need the author's session: it holds the facts that the same `FACTS` script returned on the live pages, with `shot` added.
