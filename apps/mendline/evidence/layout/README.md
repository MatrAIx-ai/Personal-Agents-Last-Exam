# Layout capture — incomplete

This is a retained failed capture, not the completed comparison requested in #274.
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
