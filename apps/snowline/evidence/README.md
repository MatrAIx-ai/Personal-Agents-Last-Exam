# Snowline delivery evidence index

Versions: runtime 1.6.0, Core API 1.2.0, Mail 1.3.0, contract revision 0.4.0,
Node v24.22.1. Seed clock `2026-11-15T09:00:00-08:00`.

| Workflow / requirement | Scope | Reference screenshots | Implemented sequence | Business / MCP tests | Dependency result | Date report | Verdict / gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Pass purchase / change / cancel | Required | N/A — layout not measured, see `layout/README.md` | `captures/sl-pass-list.png`, `captures/sl-lesson-manage.png`; `examples/run.cjs` | `npm test` 6/6; app:verify 46/46 checks passed | Pass-issued Mail recorded in state | `data/real-data-report.md` | Passed; refund/transfer rules tested |
| Lesson book / move / cancel | Required | N/A — as above | `captures/sl-lesson-book.png`, `captures/sl-lesson-manage.png` | Covering-pass, closed-lift and capacity refusals tested | Lesson Mail recorded; linked rental flagged `needs_move` | Coverage monthly in `dataset/README.md` | Passed |
| Rental reserve / move / cancel | Required | N/A — as above | `captures/sl-rental-reserve.png` | Atomic move refusal leaves original intact (tested) | Rental Mail recorded | Seasonal gap May–Oct stated | Passed |
| Lift closed / reopened | Required | N/A — no reference lift-status page (gap recorded) | `captures/sl-lift-status.png` | Unknown lift rejected with no Mail; change log tested | Closure Mail to affected guests | Lift status date 2026-12-13 | Passed |
| Weather warning + Mail | Required, Mail 1.3.0 pinned | N/A — layout not measured | `captures/sl-weather-warning.png`; ordered sequence in `examples/run.cjs` | Exactly one Mail per guest under retry; `at_risk` clears on clock | `examples/mail-demo.cjs`: real Mail record committed, subject read back, retry `duplicate: true` | Warning window in scenario | Passed |
| Dataset / real data | Revised scope agreed before collection | — | Pages render the delivery-seed catalogue | `check_real_data.py` PASS; leak scan 75 terms, 0 hits | — | `data/record-kinds.md`, `data/real-data-report.md` + `.html`, drawn examples in `data/examples/` | Passed; advisory filter notes in report |
| GUI layout comparison | 4 measured pairs planned, 2 N/A with reasons | Not captured | Candidate screenshots in `captures/` (1280×900) | Render/escaping tested | — | — | **Not measured** — no live/MHTML reference available; see `layout/README.md`. No score claimed |
| Control sweep | Required | — | All controls wired in `gui/src/app.js` | Render tests; screenshots | — | — | Partial: no Playwright/Web Host sweep yet |

## Remaining work (first version)

1. Layout measurement for the four pairs against live/MHTML Epic Pass captures
   (`layout/README.md`), with by-eye differences recorded per pair; reference
   screenshots beside the candidate screenshots.
2. Web Host browser control sweep (Playwright) over the six views, including
   reload/back/forward and console-error check.
3. `runtime/registrations/snowline.json` platform registration (owner: Infra);
   document reads already return explicit asset IDs/null meanwhile.
4. Human provenance/media review of the catalogue facts and generated pictures.
