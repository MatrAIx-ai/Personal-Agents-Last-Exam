# GazetteDesk (`apps/gazettedesk`)

GazetteDesk is an independent simulated federal regulatory monitoring, effective-date compliance, and public-meeting workspace built for the PALE Environment Track (`core_api_version: "1.2.0"`, contract revision `0.4.0`).

> Disclaimer: GazetteDesk is a simulated regulatory monitoring workspace for research and is not affiliated with or endorsed by the Office of the Federal Register, the National Archives and Records Administration, or the U.S. Government Printing Office. Public regulatory records are sourced from the official U.S. Federal Register Public REST API and are works of the U.S. federal government in the public domain under 17 U.S.C. 105.

## Capabilities

- **25 Agent MCP tools (`tools.json`)**:
  - **9 Read operations**: `gazettedesk.document.search`, `gazettedesk.document.get`, `gazettedesk.agency.list`, `gazettedesk.subscription.list`, `gazettedesk.compliance.list`, `gazettedesk.meeting.list`, `gazettedesk.rsvp.list`, `gazettedesk.binder.list`, `gazettedesk.binder.export`.
  - **16 Idempotent Write operations**: `gazettedesk.subscription.{create,update,delete}`, `gazettedesk.compliance.{create,update,acknowledge_amendment,complete,waive}`, `gazettedesk.rsvp.{register,update,cancel}`, `gazettedesk.binder.{create,clip_document,update_entry,remove_document,archive}`.
- **4 Infra event handlers (`schemas/events.schema.json`)**:
  - `gazettedesk.document.published`: Adds newly published documents and matches active `immediate` subscriptions.
  - `gazettedesk.subscription.digest_due`: Collects matching documents for `daily` and `weekly` watchlists or logs `no_matching_documents`.
  - `gazettedesk.document.amended`: Applies `delay_effective_date`, `stay` including indefinite stays (`effective_on: null`, `stayed_indefinitely`), `correction`, `withdrawn`, and `superseded` updates to documents and linked compliance checklists.
  - `gazettedesk.meeting.rsvp_decided`: Adjudicates open RSVPs via explicit `rsvp_id` or dynamic `match_by` selectors with deterministic `oldest_open` tie breaking and explicit `no_matching_rsvp` outcomes.
- **Real 24-month 2025 to 2026 Federal Register corpus (`fixtures/full-window.json`)**: 542 real published documents covering all 24 months (`2025-01` through `2026-12`, minimum 21 real documents per month), 92 real federal agencies, and 60 real public meeting notices with exact verbatim registration sentences parsed from Federal Register `body_html_url` endpoints.
- **Optional Mail integration (`src/publisher.cjs`)**: Send-only `channel.email` CloudEvents publisher verified against `examples/apps/mail` (`1.3.0`), with duplicate suppression, unauthorized recipient rejection, and `stop_run: true` on unknown router outcomes.
- **Agent Web GUI (`gui/index.html`, `gui/src/app.js`) and Reviewer View (`gui/src/view.js`)**: Five-view responsive workspace hosted via `runtime/web/server.cjs` with strict CSP compliance, non-affiliation footer notice, bundled CC0 National Archives photographs, and double-click confirmation guards on waive, cancel, and archive actions.

## Quick Verification

```bash
node --test apps/gazettedesk/tests/business.test.cjs
node apps/gazettedesk/examples/run.cjs
node apps/gazettedesk/examples/mail-integration.cjs
node apps/gazettedesk/examples/coverage-report.cjs
node runtime/cli.cjs verify apps/gazettedesk
node runtime/cli.cjs verify apps/gazettedesk --with examples/apps/mail
```
