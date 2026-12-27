# Rework status

Keyhollow 2.0.0 is rebuilt in stages after the review of 27 December 2026. Stages 1 and 2, the model and its tools, are in place: 107 tools and nine Infra events covering the session, account, settings, subscription, vault, generator, import, export, Send, emergency access, the six reports, the member access report and the Admin Console, with the smoke fixture. `npm test` (164 tests), `npm run contracts:check`, `npm run test:mail`, `tests/leak.integration.cjs` and `npm run app:verify -- --app apps/keyhollow` pass. This file lists what still waits.

## Tests kept until a later stage

These files are kept, not deleted. They still call 1.0.0 tools or read 1.0.0 records, so they fail or cannot run until the stage named.

| File | What it checks | What it needs |
| :--- | :--- | :--- |
| `tests/web.integration.cjs` | The pages served by the Web Host, read and written through the Agent bridge | The pages rebuilt on the 2.0.0 tools (pages stage) |
| `tests/web.browser.cjs` | The pages in Chromium, with screenshots for the layout pairs | The rebuilt pages and the new signed-in captures (pages and evidence stages) |
| `tests/browser.sequences.cjs` | The ordered screenshot sequences of each workflow | The rebuilt pages and the new workflows (evidence stage) |
| `tests/evaluation.integration.cjs` | Each evaluation dataset loaded with `env.load_seed` and read back by month | The datasets rebuilt on the 2.0.0 model (datasets stage) |
| `tests/suite-datasets.cjs` | The dataset generator reproduces every dataset file | The rebuilt generator; `tests/business.test.cjs` does not load it until then |

The npm scripts `dataset`, `dataset:check`, `test:web`, `test:browser`, `test:sequences`, `test:evaluation`, `gui` and `evidence` run these files or the 1.0.0 dataset scripts, and wait with them.

## Files that still describe 1.0.0

- `gui/` and `contribution/gui.json`: the nine 1.0.0 pages. The pages stage replaces them with the web vault's shell and pages.
- `data/evaluation/`, `scripts/generate-dataset.cjs`, `scripts/dataset-households.cjs`, `scripts/dataset-catalog.cjs`, `scripts/breach-sources.cjs`, `scripts/breach-examples.cjs`, `scripts/breach-candidates.json`, `contribution/dataset.json` and `contribution/dataset.evaluation.json`: the three 1.0.0 datasets and their provenance. The datasets stage rebuilds them on the real sites and breaches, then points `app.json` back at the family dataset.
- `dev/serve.cjs`: starts the pages on a dataset; it follows the pages and datasets stages.
- `evidence/`: the 1.0.0 evidence index, layout comparison, screenshots and readback. The evidence stage replaces it.

## Work for later stages

- The pages: the web vault's shell, the Password Manager pages and the Admin Console pages on the 2.0.0 tools.
- The datasets on the real sites, breaches and two-step directory records, and their real-data evidence.
- A platform resource registration for Keyhollow items (`runtime/registrations/keyhollow.json`, naming `keyhollow.item.get`). Until a maintainer reviews one, the public host stores attachments but refuses `keyhollow.item.attachment.read`; the App-local tests read them through the harness's file store.

## Points to check against the new captures

- Data breach takes an email address only, following the page's validation, and leaves out sensitive, retired and unverified breaches, following Have I Been Pwned's documentation.
- Archived items stay in the reports; the inventory excludes only trashed items.
- Send: whether the live dialog has an expiration date; "Specific people" Sends are not built, because the record keeps no recipient list.
- Emergency access: no notice is recorded when a grantor approves or rejects the account holder's request, because no event carries that decision; access after the wait time is worked out from the clock.
- Log-in-with-device requests never expire; the inventory gives no duration.
- Not built yet: the "My items" folders of an organization, the effects of the Remove export and Remove card item type policies, and monthly billing.
- The member access export always shows Account Recovery "Off", because the model keeps no enrolment record.
- The Event logs page shows each ID whole. The web vault shows the first 8 characters of a 36-character identifier; the App's IDs are short counters, which a cut would merge.
