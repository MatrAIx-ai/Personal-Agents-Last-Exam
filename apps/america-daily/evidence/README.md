# Evidence (dated-slice v1)

All commands run from the repository root of this branch (runtime 1.6.0, Core API 1.2.0), Node v22.23.5,
on Dec 21, 2026. Results below are copied from the command output.

| Command | Result |
| --- | --- |
| `node apps/america-daily/scripts/build-contracts.cjs --check` | `Contracts are up to date.` |
| `node --test apps/america-daily/tests/business.test.cjs` | `# tests 13`, `# pass 13`, `# fail 0` |
| `node --test apps/america-daily/tests/*.test.cjs` | `# tests 14`, `# pass 14`, `# fail 0` (13 business tests plus the browser test file) |
| `PALE_WEB_REPORT_DIR=apps/america-daily/evidence/browser node apps/america-daily/tests/browser.test.cjs` | `PASS 20 browser checks` (Playwright 1.56.1, Chromium, headless); `browser/report.json` and 7 screenshots |
| `node apps/america-daily/examples/mail-integration/run.cjs` | `PASS: America Daily -> Messaging -> Mail, 2 cases.`; output in `reports/mail-integration.json` |
| `npm run app:verify -- --app apps/america-daily` | `"passed": true`; 72 of 72 checks passed; stages `business` passed, `event-example` passed |

## What each piece shows

- **Gating and versions** (business tests 2 to 5): nothing published after virtual now appears in fronts, search,
  articles or writes; the Delta article (published Dec 3, updated Dec 4 17:35 ET) has its body withheld before the
  update and served after it; the corrected Oprah Winfrey article is not visible before 23:26 ET Dec 5 and shows its
  correction note and an uncaptured earlier revision from then on.
- **Subscription** (tests 8 to 10): introductory offer, cancel, resume, auto-renew off, derived expiry, cycle close,
  full-price subscribe, renewal charge, one close per cycle, declined payments.
- **Idempotency** (test 11): duplicate request_id returns the first receipt without a new revision; conflicting
  reuse and stale versions are refused.
- **Mail** (test 12 and the integration run): the renewal reminder commits an alert and queues one copy; delivered
  to the real Mail App's inbox with a committed receipt; republishing is a duplicate with the inbox unchanged; with
  no grant the delivery is rejected (`recipient_not_authorized`), the copy is `delivery_failed` and the alert stays.
- **Web pages** (browser test): real clicks on navigation, search form, Save, Mark as read, Follow, auto-renew,
  Cancel with confirmation, Resume and Preferences, each checked in App state over Infra MCP; reload and back
  restore the page; a stale write is refused and explained; phone width has no horizontal scroll; no page errors;
  the real publication name is not on screen.

## Screenshots (`browser/`)

`01-home.png` (Dec 14 front), `02-travel-front.png` (Dec 6 Travel front), `03-article.png` (full text),
`04-stale-conflict.png`, `05-cancel-confirm.png`, `06-subscription.png` (after resume), `07-home-phone.png` (390 px).
They are produced by the browser test at a virtual now of Dec 15, 2026, 03:00 ET.

## Not provided

Reference captures and the `gui-layout-compare` report (`layout/README.md`), ordered start/action/result
sequences per workflow, a coverage script, and Mail demonstrations for events that are not implemented.
