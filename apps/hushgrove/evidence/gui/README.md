# GUI workflow sequences

Each sequence below is a real browser run of the Hushgrove GUI, recorded by `tests/web.browser.cjs`. Every action is a click or a typed value in Chromium; broker, registry and agency actions and clock moves are Infra calls, because those actors have no page. After each GUI write the test reads the same record through a separate MCP connection. The test passed 107 checks in this run.

- **Run:** the account hushgrove-nell, nell story loaded at 2026-03-02T08:50:00-08:00, served by the public Web Host on a fresh state directory.
- **Browser and viewport:** Chromium 141.0.7390.37 through the repository's pinned Playwright, at 1440 by 900.
- **Reproduce:** from the repository root, `HUSHGROVE_EVIDENCE=1 node apps/hushgrove/tests/web.browser.cjs`, then `node apps/hushgrove/scripts/evidence-gui.cjs`.

## Identity verification (workflow 1)

| Step | Screenshot | Page | Action | Expected | Observed |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 1 | [verify-01.png](verify-01.png) | `#/verify` | Open Verify identity. | The status reads Not verified yet with 3 attempts left. | Status Not verified yet Attempts left 3 |
| 2 | [verify-02.png](verify-02.png) | `#/verify` | Submit the everyday name "Nell Garrity" with the right date of birth and address. | The details did not match; 2 attempts left; no field is named. | The details did not match our records. You have 2 attempts left. |
| 3 | [verify-03.png](verify-03.png) | `#/verify` | Submit the legal name "Eleanor Garrity". | Verified until the end of 2 March 2027. | You are verified through Mar 2, 2027. |
| 4 | [verify-04.png](verify-04.png) | `#/verify` | Submit two more names that do not match, three mismatches within 24 hours in all. | The third mismatch locks verification for 24 hours; the earlier verification stays current. | Status Verified through Mar 2, 2027 Attempts left None until Mar 3, 2026, 8:50 AM |
| 5 | [verify-05.png](verify-05.png) | `#/verify` | Try again during the lock. | Verification is locked until Mar 3, 2026, 8:50 AM; nothing is stored. | Verification is locked after three attempts that did not match. Try again after Mar 3, 2026, 8:50 AM. |

## Identifiers and disclosure (workflow 2)

| Step | Screenshot | Page | Action | Expected | Observed |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 1 | [profile-01.png](profile-01.png) | `#/profile` | Open Profile. | Seven identifiers grouped by kind; the date of birth goes to no broker. | Groups: Names, Email addresses, Phone numbers, Past and present addresses, Date of birth |
| 2 | [profile-02.png](profile-02.png) | `#/profile` | Add a past address from January 2009 to July 2012. | Postal address added; nothing is sent before the deletion request is submitted. | Postal address added. |
| 3 | [profile-03.png](profile-03.png) | `#/profile` | Add the name "Eleanor Garrity" again. | This identifier is already in your profile; nothing changes. | This identifier is already in your profile. |
| 4 | [profile-04.png](profile-04.png) | `#/profile` | Limit the old phone number to Pinecrest People Index. | Sharing saved; the phone may go to that broker only. | Sharing saved. |

## One deletion request to all registered brokers (workflow 3)

| Step | Screenshot | Page | Action | Expected | Observed |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 1 | [submit-01.png](submit-01.png) | `#/submit` | Open Review and submit. | Identifiers, where each may go, the disclosure setting and 38 registered brokers. | 38 registered brokers will receive your request. |
| 2 | [submit-02.png](submit-02.png) | `#/submit` | Leave out Calder Vale Data and submit. | Sent to 30 brokers. Seven are on hold: six require a phone number, which now goes to Pinecrest People Index only, and Copperfen Screening requires a date of birth. | Your request was sent to 30 brokers, and 7 brokers are on hold until your profile has the identifiers they require. |
| 3 | [submit-03.png](submit-03.png) | `#/status` | Open Status. | One row per broker with status and due date; counts per status. | 30 Sent 7 On hold |
| 4 | [submit-04.png](submit-04.png) | `#/brokers` | On Data brokers, tick Delete data for Calder Vale Data and press Update list. | One broker added back; a new deletion item is sent to it. | 1 broker added back. |

## An identifier added after submission (workflow 2)

| Step | Screenshot | Page | Action | Expected | Observed |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 1 | [after-submit-01.png](after-submit-01.png) | `#/profile` | Add the name "E. M. Garrity" and press Review. | The page lists the brokers that will receive it and says sending cannot be undone. | This identifier will be sent at once to 26 brokers: Ashgrove Directory, Bellwether Consumer Data, Dunmore Background, Elmstead Identity Services, Pinecrest People Index, Hartwell Audience Network, Juniper Public Records, Kestrel Household Graph, Lindmoor Property Data, Northfield Tenant Reports, Oakhurst Contact Sources, Pelham Risk Labs, Ravensworth Lookup, Saltmarsh Data Exchange, Vexford Employment Check, Wrenfield People Finder, Zennor Fraud Shield, Ambleside Marketing Lists, Birchmere Court Index, Calder Vale Data, Eastwick Address Services, Glenrock Health Interests, Inchmere Data Partners, Larkhill Identity Graph, Mossgiel Lead Exchange and Netherby Screening Group. Sending cannot be undone. |
| 2 | [after-submit-02.png](after-submit-02.png) | `#/profile` | Press Add and send. | Name added and sent to the brokers listed. | Name added. Sent to Ashgrove Directory, Bellwether Consumer Data, Dunmore Background, Elmstead Identity Services, Pinecrest People Index, Hartwell Audience Netw… |

## A stale form (workflow 2)

| Step | Screenshot | Page | Action | Expected | Observed |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 1 | [stale-01.png](stale-01.png) | `#/profile` | Change the disclosure mode through MCP, then add a name in the form opened earlier. | Hushgrove changed after this page was loaded; nothing was saved. | Hushgrove changed after this page was loaded, so nothing was saved. Press Reload to see the latest version, then try again. What you typed stays in the form. Reload |
| 2 | [stale-02.png](stale-02.png) | `#/profile` | Press Reload in the message. | The disclosure setting reads required_only, as written through MCP, and the name typed is still in the form. | Send only the kinds of identifier that a broker requires: checked; Identifier: Eleanor M. Garrity |

## Per-broker status and broker answers (workflow 4)

| Step | Screenshot | Page | Action | Expected | Observed |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 1 | [answers-01.png](answers-01.png) | `#/status/di-br-07-1` | Infra applies br-07's request for a date of birth; open its item. | The item shows the kind asked for, the message and the answer date, April 9. | Pinecrest People Index asked for date of birth and wrote: "Two people with this name lived at the listed addresses. A date of birth would tell them apart." Answer by Apr 9, 2026. |
| 2 | [answers-02.png](answers-02.png) | `#/status/di-br-07-1` | Tick the email address and send. | Refused: the broker is not registered to match on email; nothing is sent. | This broker is not registered to match on that kind of identifier, so Hushgrove will not send it. You can decline the request and file a complaint. |
| 3 | [answers-03.png](answers-03.png) | `#/status/di-br-07-1` | Tick the date of birth instead and send. | Sent to Pinecrest People Index only; the new due date is shown. | Sent to Pinecrest People Index. Its new due date is Apr 19, 2026. |
| 4 | [answers-04.png](answers-04.png) | `#/status/di-br-12-1` | Open Quillon Audience Data's item. | Deleted 3 records of contact details and online identifiers; next re-check due May 15. | Mar 16, 2026, 10:00 AM: Deleted 3 records of contact details and online identifiers. |

## Targeted access and correction requests (workflow 6)

| Step | Screenshot | Page | Action | Expected | Observed |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 1 | [requests-01.png](requests-01.png) | `#/brokers/br-07` | Open Pinecrest People Index in the registry. | Its match and required kinds, categories, registration history and the identifiers sent to it. | IDENTIFIERS IT USES MATCHES PEOPLE ON Name Postal address Phone number Date of birth REQUIRES Name Postal address |
| 2 | [requests-02.png](requests-02.png) | `#/requests/new?kind=access&broker=br-07` | Press Ask what it holds. | The new request form opens with the access request and this broker chosen. | Pinecrest People Index |
| 3 | [requests-03.png](requests-03.png) | `#/requests` | Press Send the request. | Sent; Pinecrest People Index must answer by April 19. | Your request was sent. Pinecrest People Index must answer by Apr 19, 2026. |
| 4 | [requests-04.png](requests-04.png) | `#/requests/new?kind=correction&broker=br-12` | Ask Quillon Audience Data for a correction. | Refused: the broker deleted its records, so there is nothing to correct. | This broker deleted its records about you, so there is nothing to correct. |
| 5 | [requests-05.png](requests-05.png) | `#/requests` | Send a correction to Ravensworth Lookup, then press Withdraw in its row. | The request reads Withdrawn. | The request was withdrawn. |

## Authorized parties (workflow 7)

| Step | Screenshot | Page | Action | Expected | Observed |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 1 | [parties-01.png](parties-01.png) | `#/parties` | Open Authorized parties. | The current consent statement with its version, and an empty list. | Consent statement, version 2025.1 |
| 2 | [parties-02.png](parties-02.png) | `#/parties` | Fill in a removal service with access only, signed "Nell Garrity". | Refused: sign with the verified legal name; nothing is saved. | Sign with your verified legal name, exactly as it appears on your verification. |
| 3 | [parties-03.png](parties-03.png) | `#/parties` | Sign with "Eleanor Garrity". | Tidewell Privacy Requests is authorized for access requests until September 20. | Tidewell Privacy Requests is now authorized. |
| 4 | [parties-04.png](parties-04.png) | `#/parties` | Infra applies two party requests; reload. | The access request is accepted; the complaint is refused as outside what was authorized. | Requests from authorized parties \| Received Party Request Data broker Outcome \| Mar 21, 2026, 10:05 AM Tidewell Privacy Requests Complaint Saltmarsh Data Exchange Refused |

## Complaints (workflow 8)

| Step | Screenshot | Page | Action | Expected | Observed |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 1 | [complaints-01.png](complaints-01.png) | `#/complaints/new?target=di-br-21-1&ground=missed_deadline` | Open File a complaint for Saltmarsh Data Exchange on March 21. | The form, laid out like the agency's complaint form, says the ground does not apply yet. | This ground does not apply to the request you chose. |
| 2 | [complaints-02.png](complaints-02.png) | `#/complaints/new?target=di-br-21-1&ground=missed_deadline` | Press File the complaint. | Refused: the deadline has not passed yet. | The broker's deadline has not passed yet, so this complaint cannot be filed. |
| 3 | [complaints-03.png](complaints-03.png) | `#/complaints/new?target=di-br-21-1&ground=missed_deadline` | Infra advances the clock to April 3; open the form again. | The window for this complaint ends on June 30, 2026. | You can file this complaint until Jun 30, 2026. |
| 4 | [complaints-04.png](complaints-04.png) | `#/complaints` | Press File the complaint. | Filed; the complaints list shows it. | Your complaint was filed. The window for it ends on Jun 30, 2026. |
| 5 | [complaints-05.png](complaints-05.png) | `#/complaints` | Infra applies the review and the decision; reload and open the history. | Decided: broker directed to comply, with each step dated. | Complaints \| Data broker About Ground Filed Status Outcome \| Saltmarsh Data Exchange Deletion The broker missed its deadline Apr 3, 2026 Decided |

## Automatic re-checks (workflow 5)

| Step | Screenshot | Page | Action | Expected | Observed |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 1 | [rechecks-01.png](rechecks-01.png) | `#/status/di-br-12-1` | Infra applies br-12's re-check report of May 12; open its item. | The report is listed and the next re-check is due by July 11. | Status Deleted Sent Mar 2, 2026, 8:50 AM Due by — Next re-check due Jul 11, 2026 Missing kinds of identifier — |
| 2 | [rechecks-02.png](rechecks-02.png) | `#/status/di-br-12-1` | Infra advances the clock to July 12; reload. | The item reads Re-check overdue, and the page offers a complaint. | Status Re-check overdue Sent Mar 2, 2026, 8:50 AM Due by — Next re-check due Jul 11, 2026 Missing kinds of identifier — |

## Notices (workflow 9)

| Step | Screenshot | Page | Action | Expected | Observed |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 1 | [notices-01.png](notices-01.png) | `#/notices` | Open Notices. | Recorded notices, newest first, each with a link and no identifier. | A decision was made on your complaint |
| 2 | [notices-02.png](notices-02.png) | `#/status/di-br-07-1` | Press Open on the notice about a request for more information. | Pinecrest People Index's item opens. | Notices |

## The brokers listed before an identifier is sent (workflow 2)

| Step | Screenshot | Page | Action | Expected | Observed |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 1 | [sending-list-01.png](sending-list-01.png) | `#/profile` | With the story loaded again, verified and submitted through MCP, enter the name "Ellie Garrity" on Profile and press Review. | The brokers that would receive it are listed, and sending cannot be undone. | This identifier will be sent at once to 28 brokers: Ashgrove Directory, Bellwether Consumer Data, Dunmore Background, Elmstead Identity Services, Pinecrest People Index, Hartwell Audience Network, Ironbridge Verify, Juniper Public Records, Kestrel Household Graph, Lindmoor Property Data, Northfield Tenant Reports, Oakhurst Contact Sources, Pelham Risk Labs, Ravensworth Lookup, Saltmarsh Data Exchange, Vexford Employment Check, Wrenfield People Finder, Zennor Fraud Shield, Ambleside Marketing Lists, Birchmere Court Index, Calder Vale Data, Eastwick Address Services, Glenrock Health Interests, Holloway Reverse Phone, Inchmere Data Partners, Larkhill Identity Graph, Mossgiel Lead Exchange and Netherby Screening Group. Sending cannot be undone. |
| 2 | [sending-list-02.png](sending-list-02.png) | `#/profile` | Change the kind to Postal address. | The list closes, so Review must be pressed again. | List hidden: true |
| 3 | [sending-list-03.png](sending-list-03.png) | `#/profile` | Enter an address with its months, press Review and then Add and send. | It is sent to exactly the 25 brokers listed. | Postal address added. Sent to Ashgrove Directory, Bellwether Consumer Data, Dunmore Background, Elmstead Identity Services, Farrow Lane Data, Pinecrest People Index, Ironbridge Verify, Juniper Public Records, Kestrel Household Graph, Lindmoor Property Data, Northfield Tenant Reports, Oakhurst Contact Sources, Pelham Risk Labs, Ravensworth Lookup, Saltmarsh Data Exchange, Vexford Employment Check, Wrenfield People Finder, Zennor Fraud Shield, Ambleside Marketing Lists, Birchmere Court Index, Eastwick Address Services, Holloway Reverse Phone, Inchmere Data Partners, Larkhill Identity Graph and Netherby Screening Group. |
| 4 | [sending-list-04.png](sending-list-04.png) | `#/profile` | With both names removed and two brokers on hold for a name, add "Eleanor Garrity" and press Review. | The two brokers on hold are listed, with a note that they now receive the request. | This identifier will be sent at once to 28 brokers: Ashgrove Directory, Bellwether Consumer Data, Dunmore Background, Elmstead Identity Services, Pinecrest People Index, Hartwell Audience Network, Ironbridge Verify, Juniper Public Records, Kestrel Household Graph, Lindmoor Property Data, Northfield Tenant Reports, Oakhurst Contact Sources, Pelham Risk Labs, Ravensworth Lookup, Saltmarsh Data Exchange, Vexford Employment Check, Wrenfield People Finder, Zennor Fraud Shield, Ambleside Marketing Lists, Birchmere Court Index, Calder Vale Data, Eastwick Address Services, Glenrock Health Interests, Holloway Reverse Phone, Inchmere Data Partners, Larkhill Identity Graph, Mossgiel Lead Exchange and Netherby Screening Group. Sending cannot be undone. Oakhurst Contact Sources and Ravensworth Lookup were on hold, so they receive your deletion request now, with every identifier they may receive. |
| 5 | [sending-list-05.png](sending-list-05.png) | `#/profile` | Share the date of birth with all brokers and press Save sharing. | The brokers that would receive it are listed; nothing is sent yet. | This identifier will be sent at once to 14 brokers: Ashgrove Directory, Dunmore Background, Elmstead Identity Services, Pinecrest People Index, Ironbridge Verify, Juniper Public Records, Northfield Tenant Reports, Pelham Risk Labs, Copperfen Screening, Ravensworth Lookup, Wrenfield People Finder, Birchmere Court Index, Larkhill Identity Graph and Netherby Screening Group. Sending cannot be undone. Copperfen Screening was on hold, so it receives your deletion request now, with every identifier it may receive. |
| 6 | [sending-list-06.png](sending-list-06.png) | `#/profile` | Press Save and send. | Sent to exactly the brokers listed; the message is in view. | Sharing saved. Sent now to Ashgrove Directory, Dunmore Background, Elmstead Identity Services, Pinecrest People Index, Ironbridge Verify, Juniper Public Records, Northfield Tenant Reports, Pelham Risk Labs, Copperfen Screening, Ravensworth Lookup, Wrenfield People Finder, Birchmere Court Index, Larkhill Identity Graph and Netherby Screening Group. |

## Search, ticks and scrolling across pages (workflow 3)

| Step | Screenshot | Page | Action | Expected | Observed |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 1 | [navigation-01.png](navigation-01.png) | `#/brokers` | On the registry, search for "data" and clear Delete data for Farrow Lane Data. | One change is waiting for Update list. | 1 change not saved yet. Press Update list to save it. |
| 2 | [navigation-02.png](navigation-02.png) | `#/brokers` | Open Bellwether Consumer Data, then press Back. | The search and the cleared box are kept. | 1 change not saved yet. Press Update list to save it. |
| 3 | [navigation-03.png](navigation-03.png) | `#/status/di-br-16-1` | On Status, scroll down and open Northfield Tenant Reports. | The broker's page opens at the top. | Northfield Tenant Reports |

## A reload that keeps what was typed (workflow 8)

| Step | Screenshot | Page | Action | Expected | Observed |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 1 | [reload-01.png](reload-01.png) | `#/complaints/new?target=di-br-06-1&ground=missed_deadline` | Open File a complaint for Farrow Lane Data, type the statement, let an agent add a name through MCP, and press File the complaint. | Nothing is saved; the message has a Reload button and says that what was typed stays. | Hushgrove changed after this page was loaded, so nothing was saved. Press Reload to see the latest version, then try again. What you typed stays in the form. Reload |
| 2 | [reload-02.png](reload-02.png) | `#/complaints/new?target=di-br-06-1&ground=missed_deadline` | Press Reload in the message. | The page is drawn again from Hushgrove, and the statement, the request and the ground are kept. | Farrow Lane Data has not answered my deletion request, and its listing still sho… |
| 3 | [reload-03.png](reload-03.png) | `#/complaints/new?target=di-br-06-1&ground=missed_deadline` | Press File the complaint again. | The form is current now, so Hushgrove checks the complaint itself: the deadline has not passed yet. | The broker's deadline has not passed yet, so this complaint cannot be filed. |

## A registry search with no match (workflow 3)

| Step | Screenshot | Page | Action | Expected | Observed |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 1 | [no-match-01.png](no-match-01.png) | `#/brokers` | Search the registry for "zzz" from the header. | The page says that no broker matches, where the table would be. | No broker matches the search and filters above. |

## Brokers left out before submitting (workflow 3)

| Step | Screenshot | Page | Action | Expected | Observed |
| ---: | :--- | :--- | :--- | :--- | :--- |
| 1 | [leave-out-01.png](leave-out-01.png) | `#/submit` | With the story loaded again, tick Cardinal Point Analytics and Farrow Lane Data under Leave out these brokers, and press Submit. | Refused: a current verification is needed; nothing is sent. | This needs a current identity verification. Verify your identity first. |
| 2 | [leave-out-02.png](leave-out-02.png) | `#/submit` | Follow the link to verify, verify as Eleanor Garrity, and return to step 3. | Both brokers are still ticked. | Ticked: Cardinal Point Analytics and Farrow Lane Data |
| 3 | [leave-out-03.png](leave-out-03.png) | `#/submit` | Press Change it on your profile, then Back, then Submit. | The request is sent, and both brokers are left out. | Your request was sent to 35 brokers, and 1 broker is on hold until your profile has the identifiers it requires. Left out: Cardinal Point Analytics and Farrow Lane Data. |

## One screenshot per page

The test also saves each page once at the end of the run, after the sequences above, for the layout comparison and for review.

| Page | Route | Screenshot |
| :--- | :--- | :--- |
| registry | `#/brokers` | [page-registry.png](page-registry.png) |
| broker | `#/brokers/br-07` | [page-broker.png](page-broker.png) |
| complaint | `#/complaints/new` | [page-complaint.png](page-complaint.png) |
| verify | `#/verify` | [page-verify.png](page-verify.png) |
| profile | `#/profile` | [page-profile.png](page-profile.png) |
| submit | `#/submit` | [page-submit.png](page-submit.png) |
| status | `#/status` | [page-status.png](page-status.png) |
| requests | `#/requests` | [page-requests.png](page-requests.png) |
| parties | `#/parties` | [page-parties.png](page-parties.png) |
| complaints | `#/complaints` | [page-complaints.png](page-complaints.png) |
| notices | `#/notices` | [page-notices.png](page-notices.png) |
