# Counterline Web App

`index.html` and `src/app.js` are Counterline's own pages; the shared public Web Host (`runtime/web/server.cjs`) serves them and forwards only the Agent MCP tools the run's policy allows. `src/view.js` is the compatible reviewer renderer.

From the repository root:

```sh
node runtime/web/server.cjs --app counterline --registry apps/counterline/registry.json --run web-demo --profile sandbox
```

Open the access link the Host prints. `apps/counterline/registry.json` lists only this package, so the Host serves it without a change to the repository's `apps.registry.json`. Seed, reset and scenario events stay on the separate Infra MCP connection; the page has no route to them.

## Pages

- **Cases:** the case list beside the open case. "New case" (the primary button in the top bar) opens the new-case form in the main column; with no case yet, the form is shown with an explanation. A case shows its status in plain words at the top (for example "Transferred to a specialist", with who handles it and whether identity is verified), then the conversation as the main column with the suggested replies the chat offers now (the App's quick actions) and the message box, and beside it two separately labelled regions: **Offered terms** (proposals with terms, conditions and "available until", Accept and Decline; nothing is agreed until accepted and confirmed) and **Confirmed commitments** (what the provider agreed to in this case, with its status, agreed and due dates, the latest report and any contest). Accepting is two steps (summary, then "Confirm and accept"). The identity form sends only the fields ticked. Close and reopen.
- **Help center:** search and read articles. Departments such as Account Review are named only here.
- **Commitments:** what the provider promised, its reports with references, the overdue flag and any contest, with a note that neither a promise nor a report shows the money arrived. Contest a commitment.
- **Settings:** email copies of offers and confirmations.

## Not in the page

- `offers.get` and `commitments.get`: the page reads the same records through `cases.get` and `commitments.list`.
- Mail: copies go to the Mail App's own inbox (open Mail's page there); this page only sets the preference.
- Attachments, voice, phone menus and a native or mobile app: not in the approved scope.
- Seed, reset, time and provider events: Infra only, with no route from the page.

## Wording

Status codes are shown in plain words and kept in `data-status` attributes: case `open` reads "Open", `escalated` "Transferred to a specialist", `resolved` "Chat ended"; offer `presented` "Open offer", `unavailable` "No longer available"; commitment `pending` "Promised, not done yet", `reported_performed` "Provider says it is done", `partially_reported` "Provider says it is partly done", `contested` "You contested this"; tier `frontline` "Customer care", `specialist` "Specialist team". Record IDs (`cs-`, `of-`, `cm-`) appear only as secondary "Reference" text. The account is named as the customer knows it, "Account ending 1234" when the provider's account reference ends in four digits and "Account on file" otherwise, with the full reference only as secondary text. A verified identity reads "Identity: verified" with a closed "Update identity details" panel. Times are shown as the App wrote them, in words ("Dec 2, 2026, 9:00 AM").

## How it talks to the App

Every value shown comes from a Counterline read on each refresh; there is no browser-side business store. A refresh makes several reads (`cases.list`, then `cases.get` and `commitments.list` for a case, `commitments.list` for Commitments, or `help.search`), and every one must report the version the first one reported. If the App changes part way through, the reads are repeated, at most 3 times; only a complete, consistent read is shown, and its version is the one writes carry. If the App keeps changing, the page keeps its last complete read, reports `inconsistent_read`, and the next write from it is refused as `stale_version`. A write carries the version of the read shown, so a stale view reports the conflict instead of overwriting. After every write, committed or refused, the page reads the App again, so a refused write leaves no control (such as the email-copy box) in the state the person set; text typed or ticked but not sent is kept as a draft until a write sends it. Each form checks required fields and the `maxLength` of the tool's `inputSchema` before sending and says what is wrong next to the field; a server-side `invalid_arguments` is shown as a plain message. A second click while a write is in progress is ignored. Focus stays on the control that triggered a write after the page is rebuilt, or moves to its fallback (an offer card, a commitment) when that control is gone. The case shown is kept across refreshes while it exists; after a reset or a new seed the latest case is shown. Views and the case shown are browser history entries. A retry after an unknown outcome reuses its `request_id` and the version it was first sent with, so a lost response does not repeat a committed effect; a write Counterline answered starts a new request next time. App text is inserted as text, never as HTML. Styles beyond the shared stylesheet come from a constructed stylesheet.

## Browser check

```sh
node apps/counterline/tests/browser.test.cjs
```

Checks with real clicks and form entry, each write checked in the App state through a separate Infra MCP connection: opening a case; identity with only the ticked fields; two requests in one message; a message that tries to accept by text; a transfer by alias; two-step acceptance with cancel and confirm; a retry after a lost response; a stale view; a scenario event seen after Refresh; a refresh whose `cases.get` is held while a scenario event lands and another Agent MCP connection changes the case list (the page re-reads and a write from it commits); an App that keeps changing (three attempts, `inconsistent_read`, then `stale_version` with the unsent message kept); reload persistence; a contest; help search; the email preference, and the box after a refused change; close and reopen; a refused direct management request; text escaping; the narrow layout; inline checks of required fields and lengths (first message, account reference, a ticked identity field without a value, a message over 4000 characters, an empty department, a contest reason over 1000 characters) and a server-side `invalid_arguments` shown as a plain message; a contest reason over 400 characters stored whole; focus kept on the control that triggered a write, or moved to its card when the control is gone; one dialog and no error on a double click on Accept, and an earlier error cleared when a dialog opens; no "available until" on accepted or unavailable offers; the identity turn labelled as the identity form; commitment IDs in their own case; "no amount" for a hold report; the "Amount" heading on one line at 390 px; a "no results" line in help search; browser Back and Forward; after a reset, the latest case shown in place of one that no longer exists; and a seed with no case, where the account reference is explained and required, and no commitment; the plain-words case status and the "New case" primary action; no raw status code or record ID used as a label (headings, chips, buttons, labels) on the case and Commitments pages; offered terms and confirmed commitments in two distinct labelled regions, with every offer card in the first and every commitment in the second; the composer (message box and Send) visible without scrolling at 1280x800 and 390x844; and JavaScript errors. Screenshots and `report.json` go to `.artifacts/web/counterline/`. The page reads offers and commitments through `cases.get` and `commitments.list`, so `offers.get` and `commitments.get` are not used by it; the report lists them.
