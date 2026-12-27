# Rework status

Keyhollow 2.0.0 is rebuilt in stages after the review of 27 December 2026. Stage 1, the model, is in place: the shared core, the state and seed contracts for the whole App, 57 tools for the session, account, settings, subscription, vault, generator, import, export and notices, two Infra events and the smoke fixture. `npm test`, `npm run contracts:check`, `npm run app:verify -- --app apps/keyhollow` and `tests/leak.integration.cjs` pass. This file lists what still waits.

## Tests kept until a later stage

These files are kept, not deleted. They still call 1.0.0 tools or read 1.0.0 records, so they fail or cannot run until the stage named.

| File | What it checks | What it needs |
| :--- | :--- | :--- |
| `tests/web.integration.cjs` | The pages served by the Web Host, read and written through the Agent bridge | The pages rebuilt on the 2.0.0 tools (pages stage) |
| `tests/web.browser.cjs` | The pages in Chromium, with screenshots for the layout pairs | The rebuilt pages and the new signed-in captures (pages and evidence stages) |
| `tests/browser.sequences.cjs` | The ordered screenshot sequences of each workflow | The rebuilt pages and the new workflows (evidence stage) |
| `tests/mail.integration.cjs` | Notices delivered to real Mail through Infra's router | The `keyhollow.breach.reported` event and its notice (reports and breaches stage); the router setup itself still holds |
| `tests/evaluation.integration.cjs` | Each evaluation dataset loaded with `env.load_seed` and read back by month | The datasets rebuilt on the 2.0.0 model (datasets stage) |
| `tests/suite-datasets.cjs` | The dataset generator reproduces every dataset file | The rebuilt generator; `tests/business.test.cjs` does not load it until then |

The npm scripts `dataset`, `dataset:check`, `test:web`, `test:browser`, `test:sequences`, `test:mail`, `test:evaluation`, `gui` and `evidence` run these files or the 1.0.0 dataset scripts, and wait with them.

## Files that still describe 1.0.0

- `gui/` and `contribution/gui.json`: the nine 1.0.0 pages. The pages stage replaces them with the web vault's shell and pages.
- `data/evaluation/`, `scripts/generate-dataset.cjs`, `scripts/dataset-households.cjs`, `scripts/dataset-catalog.cjs`, `scripts/breach-sources.cjs`, `scripts/breach-examples.cjs`, `scripts/breach-candidates.json`, `contribution/dataset.json` and `contribution/dataset.evaluation.json`: the three 1.0.0 datasets and their provenance. The datasets stage rebuilds them on the real sites and breaches, then points `app.json` back at the family dataset.
- `dev/serve.cjs`: starts the pages on a dataset; it follows the pages and datasets stages.
- `evidence/`: the 1.0.0 evidence index, layout comparison, screenshots and readback. The evidence stage replaces it.

## Work for later stages

- Send: `keyhollow.sends.list`, `keyhollow.send.get`, `keyhollow.send.create`, `keyhollow.send.update`, `keyhollow.send.delete`, `keyhollow.send.remove_password`, `keyhollow.send.access` and the `keyhollow.send.accessed` event, on the records in `src/areas/sends.cjs`.
- Emergency access: the twelve tools of the design and the events `keyhollow.emergency.accepted`, `keyhollow.emergency.recovery_initiated` and `keyhollow.emergency.invited`, on the records in `src/areas/emergency.cjs`.
- Reports and breaches: `keyhollow.report.get` with its six kinds, `keyhollow.member_access.report` and `keyhollow.breach.reported`, using `src/strength.cjs`, `src/domains.cjs` and the reference and exposure records.
- Admin Console: the organization, member, group, shared folder, event log, policy and billing tools, and the events `keyhollow.member.accepted` and `keyhollow.member.left`, on the records in `src/areas/organizations.cjs`. Policy effects on personal settings (master password rules, session timeout, generator, default URI match, Send) come with the policies, as each policy's data is defined there.
- Settings functions outside the design's tool list: approving or denying another device's log in request on the Devices tab, the stand-alone "Rotate key" on the Keys tab, and the "New device login protection" switch.
- A platform resource registration for Keyhollow items (`runtime/registrations/keyhollow.json`, naming `keyhollow.item.get`). Until a maintainer reviews one, the public host stores attachments but refuses `keyhollow.item.attachment.read`; the App-local tests read them through the harness's file store.
