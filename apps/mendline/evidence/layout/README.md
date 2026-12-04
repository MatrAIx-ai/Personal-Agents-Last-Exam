# Layout capture — incomplete

This report retains the failed approved-reference capture and adds one measured
supplemental intake pair. It is not the completed comparison requested in #274.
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
  Mendline resource registration. App: containing revision after `76ddcc4`.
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
