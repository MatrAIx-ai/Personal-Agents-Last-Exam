# Auto Repair Shop Portal: Web views

`index.html` and `src/app.js` are this App's business interface: the customer's page of one repair shop. The public Web Host (`runtime/web/server.cjs`) serves them on loopback and forwards only the Agent MCP tools the current permission profile allows; `runtime/web/client.js` supplies the connection, the version each write is checked against and safe retries. `src/view.js` is the compatible reviewer renderer and is not used by the business page.

## Try it by hand

From the repository root:

```sh
node runtime/web/server.cjs --app auto-repair-shop --registry apps/auto-repair-shop/registry.local.json --run web-demo --state-dir <state-dir> --profile sandbox
```

Open the access link the Host prints. The Host needs Node.js 18 or later and no package installation. A new run starts from the default seed with the chosen profile; starting the Host on an existing run never resets it or changes its profile. Use `--profile scenario` on a fresh run for a page that can only read. Seeds, resets, events and the clock stay on the separate Infra MCP connection: the page has no route to them.

With the default seed, three things are waiting:

1. **Estimate & repair**, 2021 Corvan Lumen: an estimate of six lines waits for an answer. Authorize the labor for the front brakes and one of the two pad sets; the other pad set then no longer offers Authorize. Put a line on hold, decline one, withdraw an authorization. Watch what you pay, and the diagnostic fee turn to "Waived" once the authorized work reaches $500.00.
2. **Appointments**, 2019 Halvern Strada: change the time of the booked appointment or cancel it, then book another: a service, a day, a time, what the shop should look at and whether you wait.
3. **Invoice & payment**, 2017 Mistral Tarn: $195.75 is due. Open "Make a payment", read what the amount does, try the whole balance and an amount above it, pay, and arrange the pickup with the person who collects the car.

## What the three v1 views do

The page shows the same records an MCP client sees, for the same run and state directory. It stores nothing in the browser. "Check for updates" reads the App again, which is also how a change made by an Infra event or by an MCP client becomes visible. The customer's vehicles are listed under the shop's name; each view shows the selected vehicle.

| View | Laid out as | Reads | Operations offered |
| :--- | :--- | :--- | :--- |
| Estimate & repair | On top, where the repair stands: the one thing that matters now, the promised time or since when the vehicle is ready, and six stages. Then the estimate of the repair order as a document: shop, customer and vehicle; each estimate with its lines in Parts, Labor and Price columns, grouped by the customer's answer; subtotals and what the customer pays; additional work found during the repair as an estimate of its own; what has happened | `account.get`, `order.get`, `policy.get` | `authorization.submit` with one answer per click: Authorize, Hold, Decline or Withdraw authorization, shown for a line only when the App lists that decision as open |
| Appointments | The vehicle's appointments, and a booking in steps: a service, a day, a drop-off time with the places left, then the concerns and whether the customer waits | `account.get`, `policy.get`, `slots.search` | `appointment.book`, `appointment.reschedule` (a sheet with the days and times of the same kind of work), `appointment.cancel` |
| Invoice & payment | The amount due with its button; the invoice as a document with subtotals, the total, what each payer pays and has paid, what the customer pays and has paid; the pickup; the payment history | `account.get`, `order.get`, `ledger.get`, `payment.preview` | `payment.submit` (a sheet that first says what the amount would do, from `payment.preview`), `pickup.set` (a sheet with the day, the time at the shop and who collects the vehicle) |

The proposal calls these views repair order, appointments, and invoice and ledger.

**Written for the customer.** The page shows no record ID, no stored instant, no amount in cents, no tool name and no rule code. A line is named by its description, a time is written as the shop's wall clock whatever time zone the browser is in, and an amount is in dollars. A refusal is a short title and the App's own sentence, for example "Outside business hours: The pickup time Sun, Mar 8, 2026, 10:00 AM is outside the shop's business hours. The shop is closed on Sundays." What a check needs to compare with the records is kept in attributes (`data-line`, `data-state`, `data-failure`, `<time datetime>`), not in the text.

**Where the repair stands.** The panel on top of Estimate & repair is computed from what `order.get` returns and stores nothing. The stage is Estimate while the shop has issued none, Your answer while a line waits or is on hold, Repair once every line has an answer, and Ready for pickup when the shop has set the order ready; Checked in lies behind every open order and Collected is the last. Beside it stands the promised time, or since when the vehicle is ready, and when it is ready one button leads to the invoice. The vehicle's card in the list carries the same time. No text on the page is smaller than 12 pixels.

**How a write goes.** A button or a sheet calls one business tool with the version the page last read. If the records changed in the meantime the App refuses, and the page says that it was out of date, reads again and stores nothing. A refused operation shows the App's reason and changes nothing. If no answer comes back to a payment, the page does not claim either outcome: it offers to send the same payment once more, which the App answers with its first result and never takes twice. A control whose tool the current profile does not allow is not shown.

**Choices are buttons.** Days, times, people and ways to pay are buttons in the page, not the browser's own drop-down lists or date fields, so they read the same on every system and at phone width. All App text is inserted as text.

**Layout.** The Host serves one stylesheet, shared by every App, and nothing else from a package. The rules this page needs beyond it (the document, its columns and totals, the sheets, and a layout that fits a phone) are added from the controller as a constructed stylesheet scoped to this App. Nothing in `runtime/` changes, and the page has no image or other asset.

## Checked in a real browser

`tests/browser.walkthrough.cjs` opens the page in an installed Chrome, Chromium or Edge, works it with the mouse and the keyboard, and after every step reads the same run through an Agent MCP client and an Infra MCP client that the page does not use. Its record is in [../evidence/gui/README.md](../evidence/gui/README.md): four sequences, 38 frames, each with the action, the expected result, what the page showed and what MCP read back. What each view is compared with is in [../evidence/reference-comparison.md](../evidence/reference-comparison.md).

```sh
npm run test:browser       # run the sequences and compare with the record
npm run evidence:browser   # rewrite the record and the frames
```

| Sequence | What it does in the page |
| :--- | :--- |
| Estimate & repair | Authorize, hold, decline and withdraw single lines; an alternative that can no longer be authorized; the diagnostic fee as it stands and waived; reload; a shop event applied outside the page; additional work found during the repair; a click on a page that is out of date; an expired estimate, and a write sent although no button offers it |
| Appointments | A vehicle that is not in the shop; change the time with the sheet (and a sheet closed without sending); cancel; pick a service, a day and a time; a button that stays unavailable while the concerns are empty; text with markup; the check-in event written before the run; an appointment whose drop-off time has passed |
| Invoice & payment | The finished repair with its stage, and the button that leads to the invoice; the invoice of a ready order; a payment reviewed before it is made; a refused over-payment; a payment whose answer is lost and the same payment sent again; a refused and a stored pickup; a release against the pickup; a payer that lowers its approval after paying; a run with the read-only profile where management operations sent from the page are refused |
| Phone | The three views and the payment sheet on a 390 by 844 screen |

On every frame the script also reads the visible text and fails on a record ID, a stored instant, cents, a tool name, a rule code or a state version, on text from a record that became an element, on a page wider than the screen, and on any visible text smaller than 12 pixels. On every frame of Estimate & repair it compares the stage and the time of the panel with `order.get`. The record names the page's script and the seed by their SHA-256, and the check fails when either is no longer the one the frames were made from. The browser's own time zone is set to Asia/Shanghai on purpose: every time on the page is still the shop's. The sequences were run in Chrome 158, headless, on macOS; no other browser was tried.

## Not in v1

The approved plan delivers three of six views in v1; the three views need not expose every write. The following are M4:

- The garage view (service history and shop rules), the decision-review view and the activity view. In v1, `vehicle.history`, `estimate.get`, `activity.list` and `authorization.preview` are available through MCP; the order's own history appears in the Estimate & repair view. Settled invoices of earlier visits have no page until the garage view exists.
- A set of several decisions in one submission with its preview, the return of replaced parts, and `warranty.request` from the page. All are available through MCP.
- Browser checks of those three views and of the actions above, and account and run isolation seen from the browser. Run isolation and the Host's access rules are checked at HTTP level in `tests/runtime.integration.cjs` ("Web Host: the three views are served on the same records as MCP, and nothing else is exposed").
