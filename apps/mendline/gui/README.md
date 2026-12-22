# Mendline customer workflow

From the repository root:

```sh
node apps/mendline/examples/web-demo.cjs
```

Open the host's printed access link. The browser uses only the host's Agent MCP
connection. Assessment, carrier, production and settlement events remain separate
Infra operations; the GUI has no staff shortcuts or direct state-file access.

The six areas cover original-part inventory, intake, quote comparison, work-ticket
consent, return booking and invoice/material claims. Closing a handed-over repair requires
completed returns, settled obligations and closed material claims; pending refunds
block closure. Inputs and imported text are
rendered as text, not HTML. Writes use the last rendered Core version. A conflict
is shown and requires Refresh; the interface does not silently overwrite a newer
record. Transport retries retain the same request identity for an unchanged action.

Browser verification:

```sh
npm ci --ignore-scripts
npx playwright install chromium
node apps/mendline/tests/browser.cjs
node apps/mendline/tests/browser-routes.cjs
```

An installed browser may be selected with `PALE_BROWSER_EXECUTABLE`. Optional
`PALE_MENDLINE_SCREENSHOT` saves a full-page screenshot. The test uses temporary
synthetic state and separate Infra inspection, exercises real browser controls,
and confirms persisted results, reload, a concurrent MCP edit, and text-only input.

This is an incremental UI, not full approved GUI acceptance. Further
reassessment/recovery failure cases, broader assistive-technology review and
remaining rejected-action browser variants remain pending.

Original-part map buttons use the authorized attachment read operation and local
PNG/JPEG blobs. Text descriptions accompany every view. The quilt intake image loads automatically, is labeled synthetic, and does not
represent current treatment or custody. No SVG, remote image URL or
filesystem path is accepted from a caller.

The expanded desktop replay also cancels a pre-start repair, creates a new job for
the same item, and checks that assessment targets the new job while the cancelled
record is unchanged. It advances the clock exactly to quote expiry: an old page
cannot approve, refreshed quote/approval actions are unavailable, an explanation
is shown, and reload retains that state. See
`evidence/mendline/browser-expiry-verification.json` for the 21-check run.

The browser replay now runs the pinned `mendline.registry.json` assembly after
verifying dependency hashes. The standalone launch command above remains valid;
select the root assembly registry to load the personal Apps alongside Mendline.

Real dependency-GUI evidence (two actual WebHosts, bound synthetic Ruth account):

```sh
node apps/mendline/tests/mail-browser.cjs
```

Set `PALE_BROWSER_EXECUTABLE` if using installed Chrome. Optional
`PALE_MENDLINE_MAIL_SCREENSHOTS` captures the ordered quote-choice and Mail views.
The test changes the accepted quote through Mendline controls, explicitly invokes
the trusted host publisher, then opens the received message in the Mail reader.
Retry/reload retain one received message; the work ticket remains unapproved.
See `evidence/mendline/gui-mail-verification.json` and `gui-mail/` screenshots.
No browser receives router/Infra credentials and no automatic background daemon
is implied. The literal fixture account ID remains mail-maya, bound explicitly to
Ruth with her synthetic address before either GUI opens.


Responsive and keyboard verification:

```sh
node apps/mendline/tests/accessibility-browser.cjs
```

This uses Tab, Enter and keyboard text entry for intake, quote acceptance,
separate work approval and hold at widths 320, 390, 768 and 1440. It checks
visible focus, original-part image proportions, horizontal overflow, persisted
business state and reload. Optional `PALE_MENDLINE_ACCESSIBILITY_SCREENSHOTS`
saves ordered diagram/held-ticket views at each width. The original fixed-width
PNG overflowed a 320-pixel viewport; the image now scales to its container.
See `evidence/mendline/responsive-keyboard-verification.json` for the failure,
fix, checked source hashes and actual browser results. This is desktop Chrome
at narrow viewports, not physical mobile-device, touch or screen-reader testing.


The desktop browser test now also accepts an after-start reassessment and
completes the newly approved scope. A second browser tab retains the old draft
approval button: using it after reassessment produces a stale-version alert
without changing data. The fresh page has no approval control until the revised
quote is accepted; accepting it alone still cannot start production. A new
explicit approval binds ticket revision 3 rather than revision 1. Completion
retains $10 of prior earned work plus the new $75 invoice and the original cuff.
Set `PALE_MENDLINE_REASSESSMENT_SCREENSHOTS` to capture the five ordered stages.
`evidence/mendline/reassessment-browser-verification.json` retains actual tickets,
approvals, invoices, rejection and source/screenshot hashes. The expanded desktop
suite has 22 named checks; earlier 21-check reports remain historical evidence.

The historical launcher opens `/?view=repairs`. The independent item, quote,
work-authorization, return and invoice query routes retain the selected job across
reloads and browser history. Direct visits require the same authenticated session.
Cancellation before any handover may close without booking a return, provided
settlement and material-claim gates are satisfied.

Historical repair navigation now shows stable repair references and Eastern request dates in the sidebar, list cards and detail headings. Sidebar search and status filters retain their values while opening a repair; results are newest first. The main list also supports reference search. See [navigation evidence](../evidence/repair-navigation/README.md) for browser checks and responsive screenshots.

Quotes now show their actual line-item prices and historical state in comparison cards. The separate work-ticket summary identifies the exact scope, version and approval timestamp. [Presentation and consent evidence](../evidence/quote-presentation/README.md) separates read-only historical screenshots from active keyboard/business flows.

Delivery receipts now separate scheduled and actual events, with historical missing-original warnings. Invoice settlement and current material-claim resolution have separate evidence; reopened claims retain each recovery cycle. See [receipt presentation evidence](../evidence/receipt-presentation/README.md).

Saved request conditions can now be explicitly revised before production: budget,
exact parts and removed-material filters. Saving invalidates earlier offers and
work approval; refreshed quotes require new acceptance and a separate approval.
[Request revision evidence](../evidence/request-revision/README.md) includes actual
browser rejection/recovery checks and inspected narrow/wide screenshots.
