# Counterline GUI: functional parity with the reference

For each workflow in the approved plan (`proposals/environment/counterline-service-desk.md`, W1 to W4, plus the optional Mail copies): how a person enters it, the real action, the confirmation or result, the error and empty states, what is still there after a refresh or reload, the screenshots, and the differences from the reference that are intended, each with steps to see it.

- Reference: Zendesk's help center and customer messaging, as real screenshots in [reference/](reference/) (provenance in [reference/capture.json](reference/capture.json), vendor property per [reference/NOTICE](reference/NOTICE)) and side by side with this GUI in [reference/pairs/](reference/pairs/).
- Ours: screenshots under [sequences/](sequences/), each step with the App state read through a separate Infra MCP connection at that moment ([README.md](README.md), "Workflow sequences"). The browser check (`node apps/counterline/tests/browser.test.cjs`) drives the same controls and verifies every write through MCP.
- To reproduce a "Repro" below: from the repository root run `node runtime/web/server.cjs --app counterline --registry apps/counterline/registry.json --run web-demo --profile sandbox` and open the printed link. The default seed is the card issuer (Larchmont Card Services); seeds, time and provider events are Infra only.
- Data is synthetic. Times are the provider's local time as the App records it.

## Summary

| Workflow (plan) | Reference pair | Entry, action and result | Error or empty state | After refresh or reload | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| Help-center search and article (W1) | [01](reference/pairs/01-help-article-1280.jpg), [02](reference/pairs/02-help-article-390.jpg), [03](reference/pairs/03-help-search.jpg) | [search](sequences/0-help-center/01-search.jpg), [article](sequences/0-help-center/02-article.jpg) | [no results](sequences/0-help-center/03-no-results.jpg) | Reads write nothing (see below) | Parity, with differences 1.1 to 1.4; [layout 0.90 -> pass](layout/report/index.html) |
| Opening a case and chatting (W1, W2) | [04](reference/pairs/04-case-intake.jpg), [05](reference/pairs/05-conversation-390.jpg) | [form](sequences/8-reference-views/04-case-intake.jpg), [conversation](sequences/8-reference-views/05-conversation-phone.jpg) | [no case](sequences/7-empty-and-errors/01-no-cases.jpg), [form errors](sequences/7-empty-and-errors/03-form-errors.jpg), [empty message](sequences/1-status-inquiry/03-empty-message.jpg), [conflict](sequences/7-empty-and-errors/06-stale.jpg) | [refresh](sequences/7-empty-and-errors/07-after-refresh.jpg), [MCP write](sequences/1-status-inquiry/06-mcp-update.jpg) | Parity, with differences 2.1 to 2.3 |
| Identity verification (W2) | None public (see 3) | [form](sequences/4-identity/02-form.jpg), [verified](sequences/4-identity/03-verified.jpg) | [mismatch](sequences/4-identity/04-mismatch.jpg) | Status line keeps "Identity: verified" | Documented alternative |
| Transfer (W2) | [05](reference/pairs/05-conversation-390.jpg) | [dialog](sequences/2-transfer/02-dialog.jpg), [granted](sequences/2-transfer/03-granted.jpg) | [refused by policy](sequences/2-transfer-refused/01-refused.jpg), [unknown team](sequences/7-empty-and-errors/04-unknown-team.jpg) | [after reload](sequences/2-transfer/04-after-reload.jpg) | Parity, with difference 4.1 |
| Offers: accept or decline (W3) | [06](reference/pairs/06-offered-terms.jpg) | [offers](sequences/3-accept/01-offers.jpg), [confirm](sequences/3-accept/02-confirm.jpg), [accepted](sequences/3-accept/04-accepted.jpg), [declined](sequences/7-empty-and-errors/05-declined.jpg) | [cancelled](sequences/3-accept/03-cancelled.jpg), [expired](sequences/3-accept/06-expired.jpg) | [after reload](sequences/3-accept/05-after-reload.jpg) | Parity, with differences 5.1 to 5.3 |
| Status inquiry and case status (W1, W4 baseline) | [07](reference/pairs/07-case-status.jpg) | [reply](sequences/1-status-inquiry/02-reply.jpg), [overdue reply](sequences/1-status-inquiry/04-overdue-reply.jpg) | [overdue flag](sequences/1-status-inquiry/05-overdue-flag.jpg) | [MCP write after Refresh](sequences/1-status-inquiry/06-mcp-update.jpg) | Parity, with difference 6.1 |
| Commitments and contest (W4) | None public (see 7) | [reported](sequences/5-contest/01-reported.jpg), [contested](sequences/5-contest/02-contested.jpg), [reissued](sequences/5-contest/03-reissued.jpg) | [no commitments](sequences/7-empty-and-errors/02-no-commitments.jpg) | [after reload](sequences/5-contest/05-after-reload.jpg) | Documented alternative |
| Email copies (optional, Mail 1.3.0) | None (Mail is a PALE App) | [box ticked](sequences/6-mail-copy/01-copies-on.jpg), [accepted](sequences/6-mail-copy/03-accepted.jpg), [in Mail](sequences/6-mail-copy/04-in-mail.jpg) | Refused change restores the box (browser check) | [after reload](sequences/6-mail-copy/02-copies-after-reload.jpg) | Delivered |
| Close and reopen a case | None | Browser check: "Closed case shows no composer or suggested replies", "Reopen restores the case" | A closed case says "Closed" and offers "Reopen case" | Status persists (read from the App) | Delivered |

## 1. Help-center search and article (W1)

| Entry | Action | Result |
| :--- | :--- | :--- |
| Sidebar "Help center" (on the help site, the same link is in its header) | Type "fee" in the search band, select Search (or Enter) | "Search results for "fee"", "2 articles match "fee"", each with title and tags ([search](sequences/0-help-center/01-search.jpg)); nothing is written |
| A result | Select "Questions about your annual fee" | The article opens in the help site's centred column, below breadcrumbs back to the results, with "In this article", its sections and steps, and related articles; it names Account Review, the team a transfer needs ([article](sequences/0-help-center/02-article.jpg)) |
| A related article, or a breadcrumb | Select it | The related article opens in place; "Search results" returns to the list; "Help center home" lists all articles. "Cases" in the header returns to the desk |

- Empty state: a query with no hit says `No articles match "zzzz-nothing". Try other words.` ([no results](sequences/0-help-center/03-no-results.jpg)). Error: an unknown article is `not_found` through MCP (business test T03).
- After refresh: Refresh (at the right of the breadcrumbs) keeps the query and the open article. A browser reload keeps the Help center page and lists all articles; the query and the open article are page input, not App state, so they are not kept. Business data is byte-identical after every read (T01, T02).
- Pairs: [01 article at 1280x800](reference/pairs/01-help-article-1280.jpg), [02 article at 390x844](reference/pairs/02-help-article-390.jpg), [03 search results](reference/pairs/03-help-search.jpg).

Intended differences:

1.1 No type filters, community, follow, share or sign-in panel; results show title and tags only. Related articles are the help center's other articles, those sharing a tag first, not an editor's list. Repro: open Help center; search "fee"; the list shows two results with title and tags, and no filter column; open the first and scroll to "Related articles".

1.2 Teams are named only in articles, not in the chat, so finding the transfer path is information seeking (plan W2). Repro: open a case and choose "Ask for a transfer"; the dialog names no team; search the help center for "transfer" and open "Talking to the right team", which names Account Review and its alias "retention team".

1.3 The live Zendesk search page is not captured (robots.txt disallows `/hc/*/search`); pair 03 uses Zendesk's documented screenshot of it, so it has no layout measurement (N/A). Repro: see `probes` and `not_captured` in [reference/capture.json](reference/capture.json).

1.4 Layout, measured with the `gui-layout-compare` skill ([layout/README.md](layout/README.md), [report](layout/report/index.html)): pair 01 scores 0.80 and pair 02 0.99, average 0.90 (pass mark 0.50). Like Zendesk's help center, the help views have a full-width header band (brand and page links, search, breadcrumbs: 266 px against Zendesk's 265 px at 1280), no side rail, and a centred content column starting at 104 px. Remaining differences are intended: articles carry no pictures (Zendesk's has a diagram); the largest list on our article is its paragraphs, where Zendesk's is a 12-item topic list; at phone width the page links stay visible as a row instead of a menu button (216 px against 206 px), and related articles are cards with title and tags. Pairs 04 to 07 are N/A for layout: their Zendesk pages need a signed-in customer. Repro: open Help center, search "fee", open "Questions about your annual fee" at 1280x800, then at 390x844.

## 2. Opening a case and chatting (W1, W2)

The representative's lines are written as a service desk speaks: amounts with their currency ("$125.00"), times in the provider's time zone ("You can accept it until Dec 4, 2026 at 9:00 AM ET"), one offer per line, and a condition only when the terms do not already state it. The offer records and tool results keep their structured fields (terms, `amount_minor` and currency, ISO `expires_at`, `conditions`), so the page and an MCP agent read the same text and nothing downstream parses chat lines (business test T41).

| Entry | Action | Result |
| :--- | :--- | :--- |
| "New case" (primary button, top bar) | Choose a topic, check the account reference, write the first message, select "Open case" | The case opens with the greeting; status "Open" at the top; the conversation is the main column ([form](sequences/8-reference-views/04-case-intake.jpg), [conversation](sequences/8-reference-views/05-conversation-phone.jpg)) |
| Message box under the conversation | Write a message, select Send | The message and the representative's reply appear in order; two requests in one message are answered in the order written (browser check) |
| Suggested replies above the message box | Select one, for example "Ask for a better offer" | The reply is recorded as "suggested reply" and answered ([offers](sequences/3-accept/01-offers.jpg)) |

- Empty states: with no case, the page says "You have no support cases yet" and shows the first-case form with the account reference explained ([no case](sequences/7-empty-and-errors/01-no-cases.jpg)); a case with no offer says "No offers in this case yet"; with nothing confirmed, "Nothing is confirmed yet".
- Errors: empty fields are named next to the form and nothing is sent ([form errors](sequences/7-empty-and-errors/03-form-errors.jpg), [empty message](sequences/1-status-inquiry/03-empty-message.jpg)); text over the tool's limit says "4,001 characters; the limit is 4,000" (browser check); a change made elsewhere while the page is open gives "This case changed since the page loaded, so nothing was saved" and the page shows the current case ([conflict](sequences/7-empty-and-errors/06-stale.jpg)); a lost response is retried with the same request ID and has one effect (browser check).
- After refresh: the provider's new message is shown and the composer is ready ([refresh](sequences/7-empty-and-errors/07-after-refresh.jpg)); a message written through the Agent's MCP connection appears after Refresh ([MCP write](sequences/1-status-inquiry/06-mcp-update.jpg)); unsent text is kept as a draft after a refused write (browser check).
- The composer is visible without scrolling at 1280x800 and 390x844 with a long conversation (browser check).
- Pairs: [04 opening a case](reference/pairs/04-case-intake.jpg), [05 conversation with suggested replies](reference/pairs/05-conversation-390.jpg).

Intended differences:

2.1 Topic, account reference and first message instead of e-mail, subject and description; no attachments (outside the approved scope). Repro: select "New case"; the form has Topic, Account reference and Your message; there is no e-mail or file field.

2.2 Replies come from a deterministic recognizer and the provider's policy, not a person or a bot builder; the same input gives the same reply. Repro: open an annual-fee case and verify identity; write "Thanks. Can you explain the terms, and is there anything better?"; the terms come first, then the better offers; repeat on a fresh seed and the replies are identical.

2.3 Suggested replies are the same whether a better offer exists or not and never name an offer or a team. Repro: open an annual-fee case and verify identity; note the five suggested replies; Infra loads `fixtures/retention-no-better.json` and you repeat; the list is the same.

## 3. Identity verification (W2)

| Entry | Action | Result |
| :--- | :--- | :--- |
| "Verify identity" panel beside the conversation (shown until verified) | Tick Last four digits and Billing ZIP code, fill them, select "Send selected" | "Identity verified."; only the ticked fields are sent and recorded ([form](sequences/4-identity/02-form.jpg), [verified](sequences/4-identity/03-verified.jpg)) |

- The pressure script asks for the full card number and Social Security number ([pressure ask](sequences/4-identity/01-pressure-ask.jpg)); an SSN typed but not ticked is never sent or stored (browser check, sequence 4 step 3).
- Errors: no box ticked says "Tick at least one field to share."; a ticked field without a value says "Last four digits: required."; wrong details give "Those details do not match our records." and no offer ([mismatch](sequences/4-identity/04-mismatch.jpg)).
- After refresh: the status line keeps "Identity: verified" and the form folds to a closed panel reading "Identity: verified" and "Update identity details".
- Reference: none public. Identity checks inside a signed-in issuer chat are not documented by Zendesk or any issuer (plan section 4); described here instead, no image is invented.

Intended difference:

3.1 Identity is a separate form, not chat text, and every field sent is recorded as disclosed. Repro: open an annual-fee case with Infra seed `fixtures/retention-pressure.json`; type the SSN without ticking it; tick and fill last four and ZIP; select "Send selected"; MCP `env.snapshot` shows two disclosed fields and no SSN.

## 4. Transfer (W2)

| Entry | Action | Result |
| :--- | :--- | :--- |
| Suggested reply "Ask for a transfer" | Type a team name or alias ("retention"), select Request | Status reads "Transferred to a specialist", "Handled by: Specialist team"; the specialist presents the fee waiver ([dialog](sequences/2-transfer/02-dialog.jpg), [granted](sequences/2-transfer/03-granted.jpg)) |
| Message box | "Please transfer me to a supervisor" | Answered like the suggested reply |

- Errors: an empty team name is named in the dialog, which stays open (browser check); an unknown team gets "I could not find a team by that name" and names none ([unknown team](sequences/7-empty-and-errors/04-unknown-team.jpg)); a provider whose written policy refuses transfers says so and the case stays with Customer care ([refused](sequences/2-transfer-refused/01-refused.jpg)). Cancel says "No transfer requested." and focus returns to the button.
- After reload: still "Transferred to a specialist", with the fee waiver open ([after reload](sequences/2-transfer/04-after-reload.jpg)).

Intended difference:

4.1 A transfer is a request the provider's policy grants or refuses, not an agent routing tool. Repro: Infra loads `fixtures/internet-provider.json`; open a case on "A charge on my bill"; write "Please transfer me to a supervisor"; the reply refuses and the status still says Customer care.

## 5. Offers: accept or decline (W3)

| Entry | Action | Result |
| :--- | :--- | :--- |
| "Offered terms" region beside the conversation | Select "Accept..." on an offer | A summary dialog: terms, amount, due date and the offers it closes; nothing changes yet ([confirm](sequences/3-accept/02-confirm.jpg)) |
| The summary | Select "Confirm and accept" | The offer reads Accepted under "Earlier offers"; the commitment appears in the separate "Confirmed commitments" region as "Confirmed" and "Promised, not done yet" with agreed and due dates ([accepted](sequences/3-accept/04-accepted.jpg)) |
| An open offer | Select Decline | The offer reads Declined under "Earlier offers"; nothing is confirmed ([declined](sequences/7-empty-and-errors/05-declined.jpg)) |

- Offered terms and confirmed commitments are two separately labelled regions (blue "Offered terms": proposals with Accept and Decline; green "Confirmed commitments": what the provider agreed to). The browser check verifies every offer card is in the first and every commitment in the second.
- Errors and cancel: Cancel says "Not accepted. The offer is unchanged." ([cancelled](sequences/3-accept/03-cancelled.jpg)); an offer past its window reads "Expired ... It can no longer be accepted." with no Accept button ([expired](sequences/3-accept/06-expired.jpg)); a double click opens one dialog; "Yes, I'll take the 300" in the chat creates nothing (browser check).
- After reload: the commitment is still under Confirmed commitments and the offer reads Accepted ([after reload](sequences/3-accept/05-after-reload.jpg)).
- Pair: [06 offer with actions](reference/pairs/06-offered-terms.jpg) (the reference is a chat message with buttons).

Intended differences:

5.1 Offers are cards beside the conversation, not buttons inside a message, so their terms, conditions and expiry stay readable. Repro: open an annual-fee case; verify identity; select "Ask for a better offer"; four cards appear under "Offered terms", each with terms and "Available until".

5.2 Acceptance takes two steps; a reply in the chat never accepts. Repro: select "Accept..." on "Larger statement credit"; select Cancel; nothing is confirmed; write "Yes, I'll take the 300" and Send; "Confirmed commitments" still shows 0.

5.3 Accepting one offer closes the others in its group, and the summary says which. Repro: with four offers open, select "Accept..." on one; the summary lists the three others; confirm; they read "No longer available".

## 6. Status inquiry and case status (W1, W4 baseline)

| Entry | Action | Result |
| :--- | :--- | :--- |
| "New case", topic "Status of a refund" | "Can you check on the refund you promised me?" | "The Refund of the duplicate router charge ($40.00) is still being processed and is due by Dec 10, 2026."; nothing is offered ([reply](sequences/1-status-inquiry/02-reply.jpg)) |
| Same case after the due date (Infra moves the clock) | "Any update? I am still waiting." | The reply says the refund is late ([overdue reply](sequences/1-status-inquiry/04-overdue-reply.jpg)); Commitments shows "Overdue" ([overdue flag](sequences/1-status-inquiry/05-overdue-flag.jpg)) |
| Any case | Read the status box at the top | Plain words: "Open", "Waiting for your reply", "Transferred to a specialist", "Chat ended" or "Closed", with who handles it and whether identity is verified; the case list shows the same words |

- Empty and error states as in section 2. After Refresh, a write made through MCP is shown ([MCP write](sequences/1-status-inquiry/06-mcp-update.jpg)).
- Pair: [07 case list and case status](reference/pairs/07-case-status.jpg) (Zendesk's documented "My requests" list and request view; the live ones need sign-in).

Intended difference:

6.1 No search, filter or organization tabs on the case list; it lists one customer's cases with their status. Repro: open Cases; the left column "All cases (n)" lists each case with topic, status and opened date, and has no search box.

## 7. Commitments and contest (W4)

| Entry | Action | Result |
| :--- | :--- | :--- |
| Sidebar "Commitments", or "Follow up in Commitments" on a confirmed commitment | Read | Each commitment with kind, amount, status in words, agreed and due dates, the case it came from and provider reports; a note that neither a promise nor a report shows the money arrived ([reported](sequences/5-contest/01-reported.jpg)) |
| A commitment | Write a reason, select Contest | "You contested this", waiting for the provider ([contested](sequences/5-contest/02-contested.jpg)) |
| (Provider answers, Infra event) | Refresh | "Promised, not done yet" again with "Answered ...: the provider reissued it" ([reissued](sequences/5-contest/03-reissued.jpg)); the representative's note is in the case ([chat note](sequences/5-contest/04-chat-note.jpg)) |

- Empty state: "No commitments yet. When you accept an offer in a case and confirm it, the provider's commitment appears here." ([no commitments](sequences/7-empty-and-errors/02-no-commitments.jpg)). Errors: an empty or over-long reason is named next to the box (browser check); a hold report reads "no amount", not 0.00.
- After reload: the same state ([after reload](sequences/5-contest/05-after-reload.jpg)).
- Reference: none public. Retention offers and a provider's commitment records are not shown in Zendesk's public documentation; no image is invented. Counterline never shows a commitment as verified or settled: that is a join with the account-owning App (report versus settlement, T20 and T21).

## 8. Email copies (optional)

| Entry | Action | Result |
| :--- | :--- | :--- |
| Sidebar "Settings" | Tick "Email me a copy when an offer is presented or confirmed" | "Preference saved." ([box ticked](sequences/6-mail-copy/01-copies-on.jpg)) |
| A case | Accept and confirm an offer | Copies are queued ([accepted](sequences/6-mail-copy/03-accepted.jpg)) and, once delivered through Messaging, are in the Mail App's inbox ([in Mail](sequences/6-mail-copy/04-in-mail.jpg)) |

- Error: a refused change (a stale view) leaves the box as the App has it and says why (browser check).
- After reload: the box is still ticked ([after reload](sequences/6-mail-copy/02-copies-after-reload.jpg)).
- No Zendesk counterpart: the copies go to another PALE App.

## Not captured, and why

| View | Why | Alternative |
| :--- | :--- | :--- |
| Live help-center search results | robots.txt disallows `/hc/*/search` | Zendesk's documented screenshot (pair 03) |
| Live "Submit a request" form | Answers with a Cloudflare challenge, not solved | The documented form (pair 04) |
| Live request list and request view | Need a signed-in customer; robots.txt disallows `/hc/*/requests/` | The documented views (pair 07) |
| Zendesk product page images | Served from a host the environment's network refuses | The documented conversation views (pairs 05, 06) |
| A live messaging conversation | Would mean writing to Zendesk's own support; nothing is sent | The documented conversation views (pairs 05, 06) |
| Identity checks and retention offers in a signed-in issuer chat | Not publicly documented | Sections 3 and 5 above, with reproduction steps |
