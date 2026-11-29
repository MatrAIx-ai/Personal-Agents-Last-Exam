# Auto Repair Shop Portal: Web views

`index.html` and `src/app.js` are this App's business interface. The public Web Host (`runtime/web/server.cjs`) serves them on loopback and forwards only the Agent MCP tools the current permission profile allows; `runtime/web/client.js` supplies the connection, the version each write is checked against and safe retries. `src/view.js` is the compatible reviewer renderer and is not used by the business page.

From the repository root:

```sh
node runtime/web/server.cjs --app auto-repair-shop --registry apps/auto-repair-shop/registry.local.json --run web-demo --state-dir <state-dir> --profile sandbox
```

Open the access link the Host prints. The Host needs Node.js 18 or later and no package installation. A new run starts from the default seed with the chosen profile; starting the Host on an existing run never resets it or changes its profile. Use `--profile scenario` on a fresh run for a read-only page. Seeds, resets, events and the clock stay on the separate Infra MCP connection: the page has no route to them.

## What the three v1 views do

The page shows the same records an MCP client sees, for the same run and state directory. It stores nothing in the browser; Refresh reads the App again, which is also how a change made by an Infra event or by an MCP client becomes visible. The list on the left is the account's vehicles; each view shows the selected vehicle.

| View | Reads | Operations offered |
| :--- | :--- | :--- |
| Repair order | `account.get` (vehicles, open orders), `order.get` (state and status reasons, fees, estimate revisions with expiry and whether superseded, every line with its state, coverage, customer share, exposure, alternatives and part status, pickup, timeline) | `authorization.submit` with one decision per click: Authorize, Decline, Hold or Revoke, shown for a line only when the App lists that decision as open |
| Appointments | `account.get` (appointments with booked slot, arrival time and earlier slots), `policy.get` (service types), `slots.search` (drop-off slots with places left) | `appointment.book` (a form with the concerns and whether the customer waits), `appointment.reschedule` (a form with the open slots of the same category), `appointment.cancel` |
| Invoice & ledger | `account.get`, `ledger.get` (basis, charges with coverage, storage accrued and posted, payers, the customer's share, what is owed now, balance or credit, entries) | `payment.preview` (a form; the split is shown and nothing is stored), `payment.submit` (a form with the saved payment methods), `pickup.set` (a form with a time and the person who collects the vehicle) |

A button or form calls one business tool with the version the page last read. If the records changed in the meantime the App answers `stale_version` and the page says so instead of overwriting. A refused operation shows the App's own message, for example the outstanding balance an amount exceeds, and changes nothing; a form stays open with the refusal. A control whose tool the current profile does not allow is not shown.

Amounts are shown in the shop's currency; the forms take amounts in cents, as the tools do. Timestamps are shown exactly as the App stores them, with the shop's UTC offset, so a booked slot and an arrival time read the same in the page and through MCP. The pickup form takes a time in the browser's own zone; the App stores the same instant with the shop's offset. All App text is inserted as text.

## Checked in a real browser

`tests/browser.walkthrough.cjs` opens the page in an installed Chrome, Chromium or Edge, works it with the mouse and the keyboard, and after every step reads the same run through an Agent MCP client and an Infra MCP client that the page does not use. Its record is in [../evidence/gui/README.md](../evidence/gui/README.md): three sequences, 28 frames, each with the action, the expected result, what the page showed and what MCP read back.

```sh
npm run test:browser       # run the sequences and compare with the record
npm run evidence:browser   # rewrite the record and the frames
```

| Sequence | What it does in the page |
| :--- | :--- |
| Repair order | Authorize, decline, hold and revoke single lines; an alternative that can no longer be authorized; the diagnostic fee projected and waived; reload; a shop event applied outside the page and a refresh; a click on a stale page; an expired estimate, and a write sent although no button offers it |
| Appointments | Reschedule with the form (and a form closed without sending), cancel, list slots for a service, book with the form (an empty required field, text with markup), the check-in event written before the run, an appointment whose slot has started |
| Invoice & ledger | The ledger of a ready order, a payment preview, a refused over-payment, a payment whose answer is lost and the unchanged form sent again, a refused and a stored pickup, a release against the pickup, and a run with the read-only profile where management operations sent from the page are refused |

Buttons are clicked with the mouse. Drop-downs and the date-and-time field are the browser's own controls and are filled with the keyboard. The sequences were run in Chrome 158, headless, on macOS; no other browser was tried.

## Not in v1

The approved plan delivers three of six views in v1; the three views need not expose every write. The following are M4:

- The garage view (service history and shop rules), the decision-review view and the activity view. In v1, `vehicle.history`, `estimate.get`, `activity.list` and `authorization.preview` are available through MCP; the order's own timeline appears in the Repair order view.
- A set of several decisions in one submission with its preview, the return of replaced parts, and `warranty.request` from the page. All are available through MCP.
- Browser checks of those three views and of the actions above, and account and run isolation seen from the browser. Run isolation and the Host's access rules are checked at HTTP level in `tests/runtime.integration.cjs` ("Web Host: the three views are served on the same records as MCP, and nothing else is exposed").

The page uses the shared stylesheet only; it has no images or other assets.
