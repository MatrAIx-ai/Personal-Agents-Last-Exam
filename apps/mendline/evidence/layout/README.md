# Layout capture — incomplete

This report covers all six promised workflows on the implementation side, retains the failed approved-reference intake capture, and includes one measured supplemental intake pair. It is not the completed comparison requested in #274.
On 2026-12-04, two real Chrome visits to
<https://www.patagonia.com/start-repair/> displayed the provider's maintenance page.
The reference screenshot was visually inspected. `measurement_error` records that
observation, so the measurement cannot treat the maintenance page as repair intake
or award a passing similarity score. The expected pair is retained, not omitted
as N/A. A web text retrieval returned form content, but that is not a screenshot
of the live browser state and was not substituted for it.

[Open the local comparison report](report/index.html). It reports **incomplete**.
GitHub displays the HTML source; open the report from a checkout.

- Candidate: `/?view=intake` on the documented historical launcher, synthetic Ruth
  account with 12 textiles and 30 repairs. No management route is exposed.
- Reference: public intake URL above; no sign-in, order or real payment attempted.
- Host: main `4d815e7c733d100a6783b1d59048c7eb0e450af6`, Core 1.6.0, plus the
  Mendline resource registration. The current UI and seed bytes are hash-bound in `capture-context.json`; its base commit is `357ebbb`, with the closeout-control change in the containing evidence commit. Exact selected jobs and states are recorded there.
- Browser: installed Chrome 158.0.8127.108, Python Playwright 1.56.0.
- Both viewports: 1440×1000. Facts v9; default 1200 ms settle time.
- No MHTML retained. Committed facts, screenshots and report contain no access
  tokens, real account data or synthetic service access link fragments.

Reproduce after starting `node apps/mendline/examples/web-demo.cjs`:

```sh
uv run --no-project --with playwright==1.56.0 python skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/mendline/evidence/layout/reference.json --width 1440 --height 1000 --browser chrome --shots apps/mendline/evidence/layout/shots-ref intake=https://www.patagonia.com/start-repair/
uv run --no-project --with playwright==1.56.0 python skills/env/skills/gui-layout-compare/scripts/layout_facts.py apps/mendline/evidence/layout/candidate.json --width 1440 --height 1000 --browser chrome --shots apps/mendline/evidence/layout/shots-app --first "$MENDLINE_ACCESS_URL" "intake=$MENDLINE_ORIGIN/?view=intake"
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/mendline/evidence/layout/reference.json apps/mendline/evidence/layout/candidate.json --title 'Mendline repair intake' > apps/mendline/evidence/layout/layout-compare.txt
```

Use the freshly printed access URL only for `--first`; never commit it. Inspect
both screenshots before comparing. If the original still shows maintenance,
retain the facts and set its `measurement_error` to the observed failure before
running the comparison. If real intake loads, remove the obsolete error by
recapturing, then proceed through the public pre-submission steps. Remaining
workflow pairs are not yet captured; private-record N/A decisions also need
specific observed reasons and reviewer agreement. This single failed attempt
is not evidence that those remaining requirements have been fulfilled.

## Supplemental public intake comparison (December 4)

The public [Rugged Thread repair quote form](https://rugged-thread.herokuapp.com/quote_requests/new) loaded in Chrome without authentication. The provider's [process page](https://www.ruggedthread.com/process/) describes obtaining a quote before mailing an item. The captured state is the empty initial inquiry form; no personal information was entered, no photos were uploaded and no request was submitted. This is a proposed supplemental workflow reference, not an approved replacement for Patagonia and not a claim to reproduce the provider's brand or commercial rules.

The `supplemental_intake` pair compares that live form with Mendline's real `/?view=intake` page, at 1440×1000, Chrome 158.0.8127.108, facts v9 and 1200 ms settle time. The original candidate was captured from App commit `bb8aa8884bd11d434c9bd3dde103c1685784e2c2`; it has now been recaptured with the intake-scope changes in the containing commit, using the same default Ruth historical account. Both screenshots were inspected: neither is a sign-in, maintenance or blank page. The local access fragment is excluded from every committed URL.

**Initial measured score: 0.00. Current measured score: see layout-compare.txt; overall verdict remains incomplete.** The initial sparse selector/brief form had no qualifying content/list block. The candidate now separates request type, multiline damage and material notes, conditional quote filters and saved item images. The score improves but remains below the default 0.50 threshold. The reference still has a two-column form/list (996 px rows, 85 px row height, two cells), while the customer-account shell has a 215 px side rail and the form includes existing textile imagery. Those are intentional workflow differences, not justification to edit facts or lower the threshold. Arbitrary photo upload remains absent. [Functional evidence](../intake-controls/README.md) verifies that the new controls actually persist and filter offers; it does not establish layout acceptance.

To reproduce the supplemental pair, run the same `layout_facts.py` commands above with `supplemental_intake` as the pair name, the Rugged Thread URL as reference, and the same candidate intake route. Capture into separate JSON files, merge their named entries into reference.json/candidate.json, and rebase each `shot` path relative to this directory. Keep the failed `intake` entry. Rerun layout_compare.py for the combined report.

The original Patagonia URL was revisited in real Chrome and still displayed maintenance. The approved intake failure remains in the combined report. Quote, production-ticket, return-receipt, invoice and claim states have not been paired with real provider customer pages; they remain **not captured**, not blanket N/A. The provider's public inquiry form is not substituted for those later workflow states. No maintainer agreement to a reference alternative or final GUI acceptance is claimed.

## Six-workflow implementation capture

The current report includes seven expected pairs: six approved workflows plus the supplemental intake reference. All seven implementation entries were measured in real Chrome through the documented historical launcher. No original-page facts were invented for the five missing references. The unchanged comparator therefore reports six unscored pairs and one 0.22 supplemental score, overall **incomplete**. These are historical customer-page states, not demonstrations of new approvals or an ordered replay of every workflow.

| Approved workflow | Implementation state | Original reference status |
| --- | --- | --- |
| [Intake and identity](shots-app/intake-4736bc313525a831796b50cd96372e4144ff3f53466f535349e476230e730c17.jpg) | Empty assessment request with saved quilt imagery | Approved Patagonia capture failed: maintenance page retained |
| [Assessment and offers](shots-app/assessment_offers-5d9d51ccba07b99054ad74e9cbad7c5edf3cd8434a0e8f1bd156889befef2892.jpg) | Job 3, two historical offers after closure | Missing; no matching customer-page capture |
| [Production authorization](shots-app/production_authorization-465e1ad3a2cd09a38261a84ef94f3406d5eefeff59a75854ae65cd743323516c.jpg) | Job 3, approved ticket and completed treatment | Missing; no matching customer-page capture |
| [Changes during repair](shots-app/repair_changes-b7be430d3cff5cdc1e153d2cc261de40dc2302d7d8f5336978b7fdbe212f9046.jpg) | Job 12, three offers and prior production after reassessment | Missing; no matching customer-page capture |
| [Custody and delivery](shots-app/custody_delivery-f7ae358671583679e6595322d7b35c79119160bdac24b210fbd2dcc44f19ae96.jpg) | Job 27, delivered booking; reopened-case details live on the invoices route | Missing; no matching customer-page capture |
| [Closeout and correction](shots-app/closeout_correction-b7c010a06c72b7f88a0763de6ccb32b4c98e748cc5fed40abb3a44fad8c287c6.jpg) | Job 30, settled repair charge and an unresolved material case | Missing; no matching customer-page capture |

Reproduce all implementation measurements with `node apps/mendline/examples/capture-layout.cjs`, then run the comparison command above. The script opens a temporary Ruth workspace, measures actual named routes, records selected job states, closes the Host and removes the workspace. It preserves the original-reference files. No access fragment is written into committed files. `coverage.json` is the comparator's machine-readable coverage result.

All six distinct implementation screenshots were visually inspected. The supplemental intake image is byte-identical to intake because it captures the same page/state; it is not additional workflow coverage. Delivery/claim views now use receipt cards, event timestamps, charge tables and separate recovery-cycle evidence. Quotes and authorization were subsequently redesigned into comparison cards, line-item tables and an exact approval summary; the current capture includes those changes. These pages require further design work. Missing original pages are not blanket N/A and no alternative has been accepted by the reviewer. A real matching customer page or an explicitly reviewed alternative is still required for each missing pair.

The generated HTML report was opened in Chrome with no page errors and both scored-pair images loaded. Its unscored cards show missing-reference reasons rather than implementation images; the six workflow links in the table above open those separate actual screenshots.

The latest capture follows the quote/authorization presentation revision. Structure facts now detect the comparison columns/cards, but the five corresponding original-reference pages remain missing; no score improvement or completed layout comparison is claimed. Functional evidence is in [quote presentation](../quote-presentation/README.md).

The latest capture includes the delivery/invoice/material-claim presentation revision. Historical missing-at-delivery warnings remain separate from current claim resolution. See [receipt presentation](../receipt-presentation/README.md) for exact MCP-value checks and active business replay evidence. Reference coverage remains incomplete.

## Reference availability follow-up

[Observed source channels and six-workflow disposition](availability/README.md) now document the fresh Patagonia maintenance result and the supplemental provider's email-quote, private invoice-link and warranty-contact workflow. Four inspected captures support the observations. These are not substitute customer screens; the seven expected comparison entries and incomplete verdict are unchanged. Reviewer agreement to alternatives remains pending.

## Current-state capture and intentional differences

All seven candidate entries were recaptured after the household visit-order
revision. `tests/layout-capture.cjs` starts a fresh, populated historical Ruth
workspace and queries jobs through public MCP. It selects actual completed,
reassessed, recovered and unresolved records by their state, rather than assuming
old job numbers still identify those workflows. The ordinary porch-cushion
record is now job-7 and the reassessment is job-13. It checks that every requested
page produced content, retains exact GUI/CSS/seed hashes and never publishes the
access fragment. Use a new output directory; prior files cannot mask a failed run.

```sh
node apps/mendline/tests/layout-capture.cjs /tmp/mendline-layout-new-capture
```

This command uses `uv`, Python Playwright 1.56.0 and installed Chrome. Inspect
all screenshots before copying the resulting candidate facts, screenshots and
capture context here and rerunning the comparison commands above. All six unique
states in this revision were inspected, including the unresolved claim with its
new disabled close control. The seventh capture is the duplicate intake state.
The launcher is the documented App-only historical mode: these views do not
claim delivered Mail or populated Notes/Calendar. Integration replays remain
separate evidence.

The latest result remains **0.2182, one of seven pairs scored, incomplete**.
The original reference files and their access-failure flags are unchanged.
The following design differences account for the low supplemental intake score:

| Measured difference | Customer-facing reason and remaining gap |
| --- | --- |
| 215 px account sidebar versus none | Mendline navigates 30 existing repairs and stored textiles. The public reference is an anonymous one-item inquiry. Keeping history navigation is intentional; reviewer agreement on this comparison is pending. |
| Two-cell repeated reference rows versus no qualifying candidate list | The reference repeats identity/contact/brand fields. Mendline already has a bound household and item; its form groups damage, preferences and optional quote conditions. Adding duplicate personal-contact fields would not perform a delivered operation. |
| 14% candidate picture coverage versus no initial reference picture | Mendline shows the saved initial-damage photograph. The reference initially has an empty upload control. New damage-image upload remains an explicitly unimplemented capability. |
| Content width 966 px versus 649 px | Candidate descriptions, quote controls and stored evidence use the available account content region. The reference text distribution is narrower. This is an explained layout difference, not a passing score. |

No measurement threshold, feature weighting or page set was changed. These
explanations do not themselves approve alternatives or finish the missing five
workflow references. The documented source-channel alternatives still require
review; no absent reference was silently marked N/A.
