# Auto Repair Shop Portal: Web views

This is the App's business interface: the customer's pages at one repair shop. The package owns the whole page. `site/` is the folder the public Web Host (`runtime/web/server.cjs`) publishes: `index.html`, the stylesheet `site.css`, the icon `favicon.svg` and the picture `art/service-bay.svg`. `src/app.js` is the controller. The Host serves these on loopback, answers every address of the page with the same document, and forwards only the Agent MCP tools the current permission profile allows. The page loads nothing of the Host's shared shell and nothing from another origin. `src/view.js` is the compatible reviewer renderer and is not used by the business page.

## Try it by hand

From `apps/auto-repair-shop/`:

```sh
npm run serve            # node dev/serve.cjs [--port 4391] [--profile sandbox|scenario] [--run NAME] [--state-dir DIR]
node dev/serve.cjs --scenario backorder-alternative   # a scenario seed of data/scenarios/
node dev/serve.cjs --evaluation ars-marisol           # two years of one account of data/evaluation/
```

or from the repository root, as any App is started:

```sh
node runtime/web/server.cjs --app auto-repair-shop --registry apps/auto-repair-shop/registry.local.json --run web-demo --state-dir <state-dir> --profile sandbox
```

Open the access link that is printed. The Host needs Node.js 18 or later and no package installation. A new run starts from the default seed with the chosen profile, or from the seed `--scenario` or `--evaluation` names, loaded through the Infra connection as a Task would; starting the Host on an existing run never resets it or changes its profile. Use `--profile scenario` on a fresh run for a page that can only read. Seeds, resets, events and the clock stay on the separate Infra MCP connection: the page has no route to them.

With the default seed, three things are waiting:

1. **Estimate & repair**, 2021 Corvan Lumen: an estimate of six lines waits for an answer. Authorize the labor for the front brakes and one of the two pad sets; the other pad set then no longer offers Authorize. Put a line on hold, decline one, withdraw an authorization. Watch what you pay, and the diagnostic fee turn to "Waived" once the authorized work reaches $500.00.
2. **Appointments**, 2019 Halvern Strada: change the time of the booked appointment or cancel it, then book another on the booking page: a service, a day and a time, what the shop should look at and whether you wait.
3. **Invoice & payment**, 2017 Mistral Tarn: $195.75 is due. Open "Make a payment", read what the amount does, try the whole balance and an amount above it, pay, and arrange the pickup with the person who collects the car.
4. **Review the estimate**, from Estimate & repair: choose answers for several lines, watch the App work out the total before anything is sent, ask for the rear pads under the repair warranty of the visit in October 2025, and send the answers together.
5. **My garage** and **Activity**: the two earlier visits of the 2021 Corvan Lumen with their invoices, the shop's rules and price list, and everything the shop said. With `--evaluation ars-marisol` they hold two years.

## Pages and addresses

Every view has an address, so a reload, the browser's Back and Forward and an address typed in all show it again. A vehicle is named in an address by its plate. A view without a plate shows the customer's first vehicle.

| Address | Page |
| :--- | :--- |
| `/`, `/repair`, `/repair/<plate>` | Estimate & repair |
| `/appointments`, `/appointments/<plate>` | Appointments |
| `/invoice`, `/invoice/<plate>` | Invoice & payment |
| `/review/<plate>?estimate=` | Review the estimate. The answers chosen and not yet sent are in the query (`&line=<line>:<answer>`, `&return=<line>`) |
| `/garage`, `/garage/<plate>` | My garage; a visit of the service history by its anchor (`#<order>`) |
| `/activity`, `/activity/<plate>` | Activity; the filter and the number shown are in the query (`?show=shop` or `you`, `&more=`) |
| `/book/<plate>` | The booking page, step 1: a service. The chosen one is in the query (`?service=`) |
| `/book/<plate>/time?service=` | Step 2: a day and a drop-off time (`&day=`, `&time=`) |
| `/book/<plate>/details?service=&day=&time=` | Step 3: what the shop should look at, and whether the customer waits |

An address that names no page, or a plate that is not the customer's, says "Page not found" and leads back. A booking step that cannot be shown says why (the vehicle is already booked, no service is chosen, the time is not open) and offers no button that would store anything.

Nothing is stored in the browser. What is chosen is in the address, in a booking and in a review; what is typed into a booking is kept in the page until it is sent or the page is left.

## What the pages do

The page shows the same records an MCP client sees, for the same run and state directory.

| Page | Laid out as | Reads | Operations offered |
| :--- | :--- | :--- | :--- |
| Estimate & repair | On top, where the repair stands: the one thing that matters now, the promised time or since when the vehicle is ready, and six stages. Then the estimate of the repair order as a document: shop, customer and vehicle; each estimate with its lines in Parts, Labor and Price columns, grouped by the customer's answer; subtotals and what the customer pays; additional work found during the repair as an estimate of its own; what has happened | `account.get`, `order.get`, `policy.get` | `authorization.submit` with one answer per click: Authorize, Hold, Decline or Withdraw authorization, shown for a line only when the App lists that decision as open |
| Appointments | The vehicle's appointments, each with its service, time, what to look at and its earlier times; a link to the booking page when none is booked | `account.get`, `policy.get`, `slots.search` | `appointment.reschedule` (a sheet with the days and times of the same kind of work), `appointment.cancel` |
| Booking | A page of its own, as the reference's booking page is: a narrow card in the middle of the window, a picture and the shop at its head with the vehicle the booking is for, one step at a time, and the step's one button at its foot | `account.get`, `policy.get`, `slots.search` | `appointment.book`, from the third step |
| Review the estimate | The customer's screen of the references: the estimate as a document with each line and the answers it can take now as buttons, and beside it a box with what the person pays now and after these answers, worked out by the App before anything is sent, and one button that sends them all. A line can be switched to its alternative in the same answers, a replaced part asked back, and a line asked for under the repair warranty from a sheet that lists the vehicle's earlier repairs with how long each warranty runs | `account.get`, `order.get`, `authorization.preview` (on every change), `vehicle.history` | `authorization.submit` with several decisions and `return_parts`, `warranty.request` |
| My garage | The vehicle with its drawing, plate, odometer, the repair in the shop and the next appointment; its service history at the shop, the latest first, each visit opening on its invoice with what payers covered, who collected it and whether its repair warranty is in force; how the shop works: estimates, the diagnostic fee, special orders, storage, the repair warranty, hours, the liability statement, and the price list in force | `account.get`, `vehicle.history`, `policy.get` | None |
| Activity | What the shop told the customer about the vehicle and what the customer did, the latest first, by month, each with its time and a link to the repair; filters and twenty at a time | `account.get`, `activity.list`, `vehicle.history` | None |
| Invoice & payment | The amount due with its button; the invoice as a document with subtotals, the total, what each payer pays and has paid, what the customer pays and has paid; the pickup; the payment history | `account.get`, `order.get`, `ledger.get`, `payment.preview` | `payment.submit` (a sheet that first says what the amount would do, from `payment.preview`), `pickup.set` (a sheet with the day, the time at the shop and who collects the vehicle) |

The proposal calls these views repair order, decision review, appointments, invoice and ledger, garage, and activity.

**The frame.** The portal pages share a head with the shop's mark, name, address and telephone, the customer's name, and five views as links (the review of an estimate is reached from Estimate & repair); below it the customer's vehicles, each a link to the same view for that vehicle, with a drawing of the vehicle in its paint. The booking page has no such head: it stands alone, and its close mark and its Back link lead to Appointments.

**Pictures.** The shop's mark, the drawing at the head of the booking page, a sign for each service and the drawing of each vehicle are this package's own work, drawn in SVG. A vehicle is drawn from the side in its kind of body (sedan, hatchback, SUV, wagon, pickup or van) and its colour, with its windows and pillars, doors and handles, mirror, lamps, wheels with their rims, and a light from above, so that it reads as a car and not as a sign; two vehicles of one model look alike and others differ. The repair bay at the head of the booking page holds the same red sedan. No photograph and no third party's picture is on the page: the makes and models are invented (approved plan), and a photograph of a real car would show a real manufacturer's vehicle under an invented name.

**Where the repair stands.** The panel on top of Estimate & repair is computed from what `order.get` returns and stores nothing. The stage is Estimate while the shop has issued none, Your answer while a line waits or is on hold, Repair once every line has an answer, and Ready for pickup when the shop has set the order ready; Checked in lies behind every open order and Collected is the last. Beside it stands the promised time, or since when the vehicle is ready, and when it is ready one button leads to the invoice. The vehicle's card carries the same time. No text on the page is smaller than 12 pixels.

**The page keeps up by itself.** The records are shared with the MCP tools: an Agent, or an event the shop applies, can change them while the page is open. The page looks at them every three seconds while it is visible, and when its window gets the focus, with one small read (`account.get`); when the version has moved it reads everything again and keeps the reader where they were. It does not look while the customer is typing, while a sheet is open, or while a read or a write is under way. "Check for updates" does the same at once.

**Written for the customer.** The page shows no record ID, no stored instant, no amount in cents, no tool name and no rule code. A line is named by its description, a time is written as the shop's wall clock whatever time zone the browser is in, and an amount is in dollars. A refusal is a short title and the App's own sentence, for example "Outside business hours: The pickup time Sun, Mar 8, 2026, 10:00 AM is outside the shop's business hours. The shop is closed on Sundays." What a check needs to compare with the records is kept in attributes (`data-line`, `data-state`, `data-failure`, `<time datetime>`), not in the text.

**How a write goes.** A button or a sheet calls one business tool with the version the page last read. If the records changed in the meantime the App refuses, and the page says that it was out of date, reads again and stores nothing. A refused operation shows the App's reason and changes nothing. If no answer comes back to a payment, the page does not claim either outcome: it offers to send the same payment once more, which the App answers with its first result and never takes twice. A control whose tool the current profile does not allow is not shown.

**Choices are buttons.** Services, days, times, people and ways to pay are buttons in the page, not the browser's own drop-down lists or date fields, so they read the same on every system and at phone width. All App text is inserted as text.

**What the Host allows.** Its content policy permits no inline style and no other origin. Every look is a rule of `site.css`; every drawing is an SVG file of the package or SVG elements the controller builds from constants.

## Checked in a real browser

`tests/browser.walkthrough.cjs` opens the page in an installed Chrome, Chromium or Edge, works it with the mouse and the keyboard, and after every step reads the same run through an Agent MCP client and an Infra MCP client that the page does not use. Its record is in [../evidence/gui/README.md](../evidence/gui/README.md): seven sequences, each frame with the action, the expected result, what the page showed and what MCP read back. What each page is compared with is in [../evidence/reference-comparison.md](../evidence/reference-comparison.md); the measured layout comparison of the booking page is in [../evidence/layout/](../evidence/layout/README.md).

```sh
npm run test:browser       # run the sequences and compare with the record
npm run evidence:browser   # rewrite the record and the frames
```

| Sequence | What it does in the page |
| :--- | :--- |
| Estimate & repair | Authorize, hold, decline and withdraw single lines; an alternative that can no longer be authorized; the diagnostic fee as it stands and waived; reload; a shop event applied outside the page; additional work found during the repair; a click on a page that is out of date; an expired estimate, and a write sent although no button offers it |
| Appointments | A vehicle that is not in the shop; change the time with the sheet (and a sheet closed without sending); cancel; the booking page step by step: a service, a day and a time, a button that stays unavailable while the concerns are empty, text with markup; the check-in event written before the run; an appointment whose drop-off time has passed |
| Invoice & payment | The finished repair with its stage, and the button that leads to the invoice; the invoice of a ready order; a payment reviewed before it is made; a refused over-payment; a payment whose answer is lost and the same payment sent again; a refused and a stored pickup; a release against the pickup; a payer that lowers its approval after paying; a run with the read-only profile where management operations sent from the page are refused |
| Review the estimate | The review of an estimate as opened; two answers chosen, the alternative offered once its partner is withdrawn, a replaced part asked back, the App's total before anything is sent; a reload that keeps the choices; both answers sent in one commit; a request under the repair warranty from the sheet of earlier repairs; a request outside the warranty, warned of and refused |
| My garage and Activity | Two years of one account loaded as a Task would: a vehicle's seven visits with their invoices, one opened, the shop's rules and price list; the activity, its filter, the next twenty and a reload; a second run of another account open in the same browser, each page finding nothing of the other account and unable to reach the other run |
| Links and addresses | Every link of the frame; the browser's Back and Forward; each of the page's fourteen addresses typed in and reloaded; addresses that name nothing and booking steps that cannot be shown; an Agent's write and an Infra reset seen by the page with nothing clicked; the page's icon; no failed request |
| Phone | Estimate & repair, the booking page, Invoice & payment with the payment sheet, My garage with a visit opened, and the review of an estimate with a pair of answers the App refuses, on a 390 by 844 screen |

On every frame the script also reads the visible text and fails on a record ID, a stored instant, cents, a tool name, a rule code or a state version, on text from a record that became an element, on a page wider than the screen, on any visible text smaller than 12 pixels, and on a button whose text has less than 3:1 contrast with its own background. On every frame of Estimate & repair it compares the stage and the time of the panel with `order.get`. An unhandled script error or a failed request in any sequence fails the run; the refused and lost requests a step causes on purpose are counted and checked. The record names the page's files and the seed by their SHA-256, and the check fails when one is no longer the one the frames were made from. The browser's own time zone is set to Asia/Shanghai on purpose: every time on the page is still the shop's. The sequences were run in Chrome 158, headless, on macOS; no other browser was tried.
