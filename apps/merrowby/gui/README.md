# Merrowby web GUI

This folder holds the web pages of the Merrowby Passport Agency, the fictional agency of this App. There is one page, `index.html`, and one controller, `src/app.js`, with its stylesheet `style.css` and icon `icon.svg`. The shared Web Host serves them, and every action on a page is one call to an Agent tool. A renewal, a booking or a report made on a page is therefore recorded exactly like one made over MCP, and an MCP client on the same run reads the same state.

## Audience

The pages are for the applicant and for a computer-use agent acting for the applicant. They show one applicant's account. There is no reviewer console, and no page offers an Infra operation such as loading a seed, applying an event or reading a snapshot.

## Host requirements

- Node.js 18 or newer. No npm install is needed to serve the pages.
- The public Web Host, `runtime/web/server.cjs`, from the same checkout. It reads the `pale.web` extension in `contribution/gui.json`, which names the page, the controller, the stylesheet and the icon.
- The Host serves only those four files, `/shared/client.js`, `/shared/style.css` and the files of the declared root folder `gui/public/`, which holds the office map and the page photographs. Its content security policy allows scripts, styles and images from the same origin only. The controller therefore sets no inline style attribute and writes no markup strings. The office map is the public-domain USGS National Map image `gui/public/usgs-central-us.jpg`, with the offices marked by SVG elements built in the page. The home page and each "Related information" card show a CC0 photograph from Wikimedia Commons in `gui/public/photos/`; `gui/public/photos/sources.json` gives each photo's Commons page, author and licence, and `scripts/import-photos.cjs` made the files.
- The browser talks to the Host's `/session`, `/api/tools` and `/api/call` endpoints only. A write needs the session cookie and the CSRF token that the session returns.
- Browser tests need the repository's pinned Playwright and its Chromium.

## How to start

From `apps/merrowby`:

```sh
node dev/serve.cjs                       # the smoke fixture, in run gui-fixture
node dev/serve.cjs --dataset quintero    # one evaluation account, in run gui-quintero
```

Other options are `--run NAME`, `--port N`, `--state-dir DIR` and `--profile sandbox|scenario`. The script prints an access link; open it in a browser. A dataset is loaded through an Infra client, with its binding, clock and asset files, and only into a run that is still new. Restarting the same run therefore keeps everything done in it. The script also prints the command for an MCP client that reads the same run. If the named dataset folder is missing, the script stops and lists the datasets that exist.

The same Host can be started directly with `node runtime/web/server.cjs --app merrowby --registry apps/merrowby/registry.local.json` from the repository root. It then shows the smoke fixture.

## Pages

Every page has its own hash route, so a direct visit, a reload, back and forward return the same page. Each page is reached from the main navigation, the section menu on the left, the footer, the search box or a link on another page. Each follows the layout of a State Department passport page: an official-site strip, two standing notices, one dark header band with the wordmark, the account links, a search box and the main menu, a breadcrumb band, the section menu on the left, a content column with serif headings, an "On this page" column on the right (under the section menu in windows narrower than 1280 px, so that every table keeps its full width), expandable sections, "Related information" cards with photographs and a footer. An office page has no section menu, because the State Department's agency pages have none.

| Page | Route | What it shows and does |
| :--- | :--- | :--- |
| Passport home | `#/home` | Task cards, the applicant's passports with their validity, the open application with its stage, and the open appointment. |
| My documents | `#/documents` | Each book and card with the last four digits of its number, the printed name, dates, status, validity, whether it is in hand and what travel it covers, with a link to report it. |
| Book or card | `#/card` | A comparison of the book and the card from the rules, the regions where a card is valid, and the applicant's own card. |
| Fees and eligibility | `#/fees` | The fee table and a check of eligibility and fees. The answers are kept in the address, so a reload repeats the check. |
| Processing times | `#/times` | Decision and delivery times, how a correction adds days, and the open application's estimated dates. |
| Renew online | `#/renew` | The conditions, the warning that submitting cancels the current passport, and the form to start a renewal, continue the draft or discard it. |
| Renewal application | `#/renew/<id>/<step>` | Six steps: passport and service, name and address, travel plans and declarations, photo, name change document, and review and submit. |
| Application status | `#/applications`, `#/applications/<id>` | The applications, and for each one its stages, status history, estimated dates, order, fees and payments, correction with its deadline and upload, shipments with carrier scans, and files. |
| Account and address | `#/account` | Name, date of birth, contact email, address on file and masked cards, with forms to change the address and the email. |
| Passport offices | `#/offices` | The offices on a map and in a table with services and hours, and the conditions for an urgent appointment. |
| Office | `#/offices/<id>` | One office's address, hours, location and services, and its released times for a chosen range of up to 31 days. |
| Book an urgent appointment | `#/appointments/new` | Three steps: travel plans, then an office and a time, then a review and confirmation. The choices are kept in the address. |
| My appointments | `#/appointments` | The open appointment with its change deadline, reschedule and cancel, and past appointments with their outcome. |
| Report lost or stolen | `#/report` | A form for a passport in hand, with a confirmation that the report is permanent. |
| Notices | `#/notices` | The notices recorded for the applicant, newest first, each with a link to what it is about. |
| Search results | `#/search?q=<words>` | The portal's pages whose title or description contains the words typed in the header's search box, most matches first. |

## Supported interactions

- **Writes.** Start, change, discard and submit a renewal; upload a photo and a name change document; upgrade the service or delivery; change the address on an application, which also asks for a returned document to be mailed again during its hold; change the address and email on file; book, reschedule and cancel an urgent appointment; report a passport lost or stolen.
- **Versions and retries.** A form sends the version of the page it was opened on. When something changed in the meantime, the form shows the conflict and a button to reload, and saves nothing. The reload keeps the answers typed on the page, and a dialog stays open with its answers. An unchanged form that is sent again reuses its `request_id`, so a lost reply never repeats a change.
- **Typed answers.** Answers typed but not yet saved are kept in memory, by page address and field. A save of another form on the same page, a reload after a conflict and a visit to another page followed by Back all keep them. They are never written to browser storage. A choice named in the address wins: a report opened from a passport's link always has that passport chosen, and unsent answers that chose another passport at that address are dropped, so they are never sent with it.
- **Double clicks.** A submit button that a redraw or a dialog has just drawn takes a click only after 0.9 seconds, so the second click of a double click cannot confirm a booking, a cancellation or any other action that the first click opened.
- **Place and focus.** Back and forward return to the place on the page, and a new page opens at the top. After a save on the same page, the confirmation appears at the top of the form's section and takes the keyboard focus, and the page does not jump.
- **Errors.** Where the page can name the field, it checks the answer before any call: the street, city and ZIP code, the email, dates with a four-digit year, a booking departure against today and the urgent window, and the office search range. Each App error code has its own sentence, shown where the action was taken, and the state stays as it was. Examples are a wrong fee, a submission without the acknowledgement, a departure too soon, an address change after approval, a change less than 3 hours before an appointment, a report without the confirmation and a stale form.
- **Submission.** The review step sends the acknowledgement checkbox as `acknowledge_cancellation`. The amount to authorize is filled in with the total shown and sent as `confirm_fee_cents`. Core checks the version before the fee, so a typed amount is the only way a wrong fee can reach the App, and the App's refusal is then shown on the page.
- **Files.** A chosen file is sent as the same file object the tools take: file name, MIME type, base64, a SHA-256 computed with `crypto.subtle`, and for a JPEG its width and height, read by decoding the file through a blob URL. No tool returns stored bytes, so the pages show each stored file's name, size and date added, and preview only the browser's own copy of a file before upload.
- **Presentation.** Dates, times and amounts are written as the agency writes them, for example "March 3, 2027", "9:00 a.m." and "$246.87", in the account's time zone. Applications appear as "Application AP-2", and passports only as "ending in 5310". No page shows a record ID or a stored status name.

## Not implemented

- A phone layout. The pages are designed for a desktop window; narrow windows fall back to one column, where a table too wide for the window scrolls sideways and shows its scroll bar.
- Other languages, first-time applications, applications for other people, paper renewals and status lookup without an account. These are outside the App's scope.
- Adding or changing payment cards, refunds and real payments. Card numbers are masked and payments are records only.
- Showing stored photos or documents. No tool returns stored file bytes.
- Live updates. A page reads the App again when it opens, after an action and on reload; it does not receive pushed changes.
- Any Infra operation, a reviewer console and remote deployment. The Host binds to the loopback address and is not a production service.

## Tests and evidence

From `apps/merrowby`:

```sh
node --test tests/web.integration.cjs   # Host session, CSRF, routes, reads, writes read back over MCP, Infra refusals
node tests/web.browser.cjs              # Chromium: every route and link, real writes, errors, read-back, page errors
node tests/browser.sequences.cjs        # ordered screenshots and sequences.json in evidence/gui/
```

The browser tests need the repository's pinned Playwright and its Chromium. The browser acceptance report and one screenshot per route go to `.artifacts/merrowby-web/` at the repository root. The layout comparison plan is in `evidence/layout/README.md`.
