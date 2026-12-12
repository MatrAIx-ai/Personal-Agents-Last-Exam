# GateReturn layout comparison

Measured with the `pale-env:gui-layout-compare` skill from `skills/env/skills/gui-layout-compare/` (upstream main `4d815e7`; the skill is unchanged since `a53babc`). Open [`report/index.html`](report/index.html) from a checkout to see each page beside its original with the score; GitHub shows HTML as source.

**Result:** `average 0.94 over 4 page(s), pass mark 0.50  ->  pass`

| Pair | Workflow | GateReturn page | Original page (measured from) | Captured (UTC) | Score |
| --- | --- | --- | --- | --- | --- |
| `report` | W1 (main page) | `/report` | SEA "Report Lost Items" form (Odin): https://sea.odinlf.com/lost-item-inquiry (MHTML saved from a live GET-only session) | 2026-12-02T08:51:21.067Z | 0.91 |
| `report-onboard` | W1 (airline desk) | `/airline/report` | Delta "Lost Report" form (NetTracer): https://app.nettracer.aero/lf-pax/delta/report (live page at measurement time) | 2026-12-02T08:51:41.336Z | 0.89 |
| `home` | W1 (entry) | `/` | SEA Airport Lost and Found page: https://www.portseattle.org/services-amenities/lost-and-found (MHTML saved from a live GET-only session) | 2026-12-02T08:51:10.638Z | 0.95 |
| `desks` | W1 (who handles what) | `/desks` | SFO Lost & Found page: https://www.flysfo.com/lost-and-found (MHTML saved from a live GET-only session) | 2026-12-02T08:51:27.268Z | 1.00 |

Same state on both sides: `report`: Empty form, nothing typed, acknowledgement unticked. `report-onboard`: Empty form, nothing typed. `home`: Landing page, signed-in traveler with three past reports (GateReturn); public page (SEA). `desks`: Information page, all sections collapsed.

## Pages without a measured original

Following the skill, these are left out of both measurement lists and recorded here; their GateReturn screenshots are in `../browser/` and beside the reason in `../README.md`.

| Workflow | GateReturn page | Reason |
| --- | --- | --- |
| W1 (airline desk entry) | `/airline` | Captured, but the skill cannot score it: the original page has no content column, card grid or list (four buttons and two headings), so layout_compare.py leaves the pair unscored. Shown as a screenshot pair in evidence/README.md. |
| W2 (main page: possible matches and proof) | `/reports/<reference>/matches` | The original shows a match only after a real lost-item report is filed with SEA or Delta and an item matching it is turned in; filing a false report on a public service is out of scope. |
| W3 (main page: return choices) | `/reports/<reference>/return` | SEA (Odin) and Delta (NetTracer) send the shipping checkout or pickup link by email after a verified match; it needs a real filed report. |
| W4 (main page: my reports and notices) | `/reports, /notices` | Delta's "Manage my report" needs a report number and the email of a real filed report (sign-in); SEA sends updates by email only. |

## How it was measured

- Viewport 1280x900, settle time 3000 ms, pass mark 0.5, facts version 9. Browser on both sides: chromium 141.0.7390.37 (Playwright for Python, `--browser chromium`).
- Read-only originals: the skill's `layout_facts.py` runs unchanged through `tests/layout_facts_readonly.py`, which aborts any request to another host that is not GET or HEAD. Blocked during this run: 0 on the original side, 0 on the GateReturn side (the local Host is not affected).
- Host: runtime/web/server.cjs (public Web Host), runtime 1.6.0. Run: gatereturn-layout (fresh sandbox run, account gate-maya / Maya Chen, clock 2027-02-02 08:00 UTC−08:00).
- Originals: SEA, Odin and SFO pages from MHTML files saved by `tests/reference.cjs` in a live GET-only session (nothing typed or submitted). The MHTML files are kept outside the repository (`.artifacts/gatereturn-originals/`, not committed). Delta's form is measured live: its MHTML snapshot does not render the page (client-rendered).
- Measured at 2026-12-12T10:41:37.149Z.

Commands as run (from the repository root; `node apps/gatereturn/tests/layout.cjs` runs all of them). `layout_facts_readonly.py` passes its arguments to the skill's `layout_facts.py` unchanged:

```sh
python3 apps/gatereturn/tests/layout_facts_readonly.py skills/env/skills/gui-layout-compare/scripts apps/gatereturn/evidence/layout/reference.json --width 1280 --height 900 --settle-ms 3000 --browser chromium --shots <tmp>/ref report=file:///<originals>/odin-lost-item-inquiry.mhtml report-onboard=https://app.nettracer.aero/lf-pax/delta/report home=file:///<originals>/sea-lost-and-found.mhtml desks=file:///<originals>/sfo-lost-and-found.mhtml
python3 apps/gatereturn/tests/layout_facts_readonly.py skills/env/skills/gui-layout-compare/scripts apps/gatereturn/evidence/layout/candidate.json --width 1280 --height 900 --settle-ms 3000 --browser chromium --shots <tmp>/app --first "http://127.0.0.1:<port>/#access=<token>" report=http://127.0.0.1:<port>/report report-onboard=http://127.0.0.1:<port>/airline/report home=http://127.0.0.1:<port>/ desks=http://127.0.0.1:<port>/desks
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py apps/gatereturn/evidence/layout/reference.json apps/gatereturn/evidence/layout/candidate.json --title "GateReturn pages and the SEA, SFO and Delta originals" --report apps/gatereturn/evidence/layout/report > apps/gatereturn/evidence/layout/layout-compare.txt
```

The page URLs on the GateReturn side are recorded with `<port>` because the Host picks a free port per start; the access token is not recorded. `run.json` holds the same data as this file.
