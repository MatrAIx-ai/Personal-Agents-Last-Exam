# Implementation-review revision in progress

Addresses the [December review](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/274#issuecomment-7337597664).
This directory is an incremental repair checkpoint, **not a new final implementation submission**.
Evidence belongs to the containing commit; base Host is main `4d815e7c733d100a6783b1d59048c7eb0e450af6`,
plus the existing Mendline resource registration. Core 1.6.0 / API 1.2.0;
browser Chrome 158.0.8127.108. All accounts and data are synthetic.

## Implemented and reproduced

- Cancelled requests never handed over can close without a fictional delivery.
  Collected requests still require delivery; all settlement and claim gates remain.
- Separate list, catalog, intake and five repair workflow routes, explicit navigation,
  search/filter/sort and datetime pickers. Direct authenticated visits, reload and
  back/forward retain the selected page/job. The legacy overview remains available.
- Historical launcher loads the delivered 12-item/30-job partition before opening
  the page. Restarts preserve existing work. No Infra operation is exposed in GUI.
- 48 individually authored textile constructions, damage descriptions, methods and
  estimates replace arithmetic persona prices and anatomically incorrect part labels.
  Outcome and handover distributions vary between profiles. 120 jobs / 1005 linked
  records remain importable across all 24 months. See the dataset README for limitations.
- Rebased onto the current main; removed the unrelated old LifePack manifest change
  and the unused placeholder renderer. Updated exact integration dependency hashes.

## Reproduce

```sh
node --test apps/mendline/tests/business.test.cjs
node runtime/cli.cjs verify --app apps/mendline
node apps/mendline/tests/dataset-import.cjs
node apps/mendline/examples/mail-integration.cjs
node apps/mendline/examples/personal-apps-integration.cjs
PALE_BROWSER_EXECUTABLE='/path/to/chrome' node apps/mendline/tests/browser.cjs
PALE_BROWSER_EXECUTABLE='/path/to/chrome' node apps/mendline/tests/browser-routes.cjs
node apps/mendline/examples/web-demo.cjs
```

Reports: [business 73/73](business.txt), [Core 60/60](core.json),
[23 browser checks](browser.json), [routes and startup](routes.json),
[all four real-MCP imports and resets](dataset-import.json).
Route screenshots use 1440×1000 and 390×1000 viewports (full-page captures);
the route test also checks horizontal overflow at 768×1000. No browser exceptions.
Mail and personal-App demonstrations also passed at this revision; these are
scripted integration results, not model-agent difficulty measurements.

## Remaining review work

Business/damage photography remains missing; updated diagrams are not photographs.
The required public-reference screenshot pairs and measured layout report are not
complete. Historical data still shares some event durations and special claim
scenarios; human realism review is outstanding. The overview still contains long
forms and some receipt details need further presentation work. No final acceptance
or complete GUI comparison is claimed.

The root `mendline.registry.json` is the integration assembly; App-local
`registry.json` is the standalone assembly. `runtime/registrations/mendline.json`
authorizes resource reads through `item.get` and requires Infra review.

The generic `tests/lifepack` suite fails the example's pinned source-integrity check
in this expanded checkout. Main's runtime hash exactly matches its unchanged lock
(`10016b646e40ccf91983dbb827c859270ee5d9e89d469533c52ba40087f9e142`);
this branch's runtime with the Mendline registration hashes to
`4cf81a0b0d74dece6b627aab41c5be95b363483048de24698b4aae1a8fd54dc0`.
The example also locks the whole App tree. We have not rewritten that unrelated
example or bypassed the verifier. This failure is not reported as passing.
