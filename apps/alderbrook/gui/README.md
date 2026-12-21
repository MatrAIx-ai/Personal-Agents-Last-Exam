# Alderbrook Mutual web pages

These are the business pages of Alderbrook Mutual for one policyholder (the account holder of the run). They are plain HTML, CSS and JavaScript modules with no build step. The public Web Host (`runtime/web/server.cjs`) serves them and connects them to the App's Agent tools. Nothing is stored in the browser: every page reads the App run again, and every change is an Agent tool call.

The workflow follows Progressive's online claims center, as in the approved plan: a claims list with a claim summary, a Report a Claim form, and a page to share photos and files for a request. No Progressive page in these states is available. GEICO account and claims portal pages in their empty state (no claim) are compared in writing only, with no layout score; they are not Progressive pages and not claim detail (see `evidence/README.md`). Alderbrook keeps its own name, colours, icons, drawings and synthetic data, and it copies no branding or pictures.

## Start

From the repository root:

```sh
node apps/alderbrook/examples/web.cjs                        # evaluation account alderbrook-abernathy as of Apr 8, 2026, 10:00 (America/New_York)
node apps/alderbrook/examples/web.cjs --account alderbrook-vasquez --as-of 2027-01-01T00:00:00-05:00
node apps/alderbrook/examples/web.cjs --profile scenario      # read-only run
node apps/alderbrook/examples/web.cjs --data fixture          # the small fixture of fixtures/minimal.json
```

Open the access link that it prints. Node 18 or newer is enough; no install is needed. A new `--run` name gives a fresh run.

The launcher loads one account of `data/evaluation/` with `env.load_seed`. `--as-of` selects the account as of an earlier time, with `dev/select-evaluation-seed.cjs`: only the steps before that time, each record in its state at that time. The default time is one where claim 0004 of the account is open and its information request waits for an answer, so all three workflows can be tried at once.

## Pages and routes

| Route | Page | Tools it calls |
| --- | --- | --- |
| `/policies` | Account overview: a greeting band, one card per policy in force (policy period, status, vehicles or address with their drawings, deductibles, rental benefit or limit, open claims) and the earlier terms | `preferences.get`, `policies.list`, `claims.list` |
| `/policies/:policy_id` | One policy term: tabs for the terms of the same policy number, the coverages with deductibles and limits, the rental benefit, one drawing per vehicle or the building of the address, the drivers and the claims of the term | `policies.list`, `claims.list` |
| `/claims` | Claims: start a new auto or renters claim, Share photos and files (opens the request that waits for an answer, or says that none waits), and "Your claims" (each row: the claim number and status, then the next step of an open claim) with a Show filter (all, open, closed, withdrawn) | `claims.list`, `claims.get` |
| `/claims/new` | Report a claim, first page: what to expect, what to have ready, then Start claim | none |
| `/claims/new/loss` | Report a claim form: policy, what happened (coverage), the car or home, loss day and time, description, estimated damage, police report number and driver. Check coverage shows the deductible, the limit, the last day to file, the expected payment and every problem, and saves nothing. File claim files it and opens the new claim | `claims.list`, `coverage.check`, `claims.file` |
| `/claims/:claim_id` | Claim summary: a status bar with the state and the next step, progress tracker, information requests with due times, the decision on each repair line, disputes, offers and rental (read only), evidence items, the money summary, the loss details and the claim history | `claims.get` |
| `/claims/:claim_id/edit` | Edit details dialog over the claim page: what happened, police report number, driver | `claims.get`, `claims.update` |
| `/claims/:claim_id/requests/:request_id` | Share information and evidence: add evidence items (dialog), answer each question and attach items, Send answers | `claims.get`, `claims.add_evidence`, `requests.respond` |
| `/claims/:claim_id/payments` | Payments of one claim: what was paid, still due, the deductible, and one row per payment | `claims.get`, `payments.list` |
| `/notifications` | Notifications, newest first, grouped by day, with a filter by claim | `claims.list`, `notifications.list`, `claims.get` (to name repair lines) |

`/` opens `/policies`. Every page reads the time zone from `preferences.get` and shows dates and times there. The loss time and the evidence time are entered in that zone and sent with its UTC offset.

## Writes and errors

- The File form and the Edit details dialog keep the version that the page read when it opened. If anything changed in between, the App answers `stale_version` and the page says so in plain words; nothing is overwritten.
- Add evidence and Send answers read the claim again just before the call: an added item overwrites nothing, and the App refuses an answer to an ask that already has one (`invalid_state`).
- A lost reply is retried once with the same request ID, so a retry never files a claim twice.
- Each field is checked in the page first, against the limits of `tools.json` (required fields, lengths, amounts with at most two decimals, at most 20 items). An old error or an old check result is cleared as soon as a field changes. A blank amount is left out, never sent as zero.
- Notification text from the App names records by ID; the page shows claim numbers and repair line names instead.

## Out of scope

Disputes, the payee, offers, rentals, estimates, withdrawal and preferences stay MCP-only, as the posted scope says. Their records are shown read only on the claim page. Evidence items have no file, so the page has no photo upload. In a read-only (`scenario`) run, the page says that the account is view only; File, Edit details, Add an evidence item and Send answers are hidden, and the Host refuses a direct write.

## Tests

`tests/browser.cjs` runs every core workflow in a real browser at 1440 x 900 and 390 x 844, the error states, an empty account, the read-only run, a click-through of every link with Back, Forward and direct visits, and a sweep over every page of all 36 evaluation accounts. See `evidence/README.md`.
