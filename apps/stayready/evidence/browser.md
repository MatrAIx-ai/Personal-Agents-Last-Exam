# StayReady browser evidence

The packaged GUI uses `runtime/web/server.cjs`, its authenticated session and fixed Agent MCP bridge. `gui/src/app.js` imports the shared DOM, presentation and metadata helpers from `/shared/client.js`, and `gui/index.html` uses `/shared/style.css`. No private server, management API, copied business state or browser fixture loader is added.

Run from the repository root after installing the pinned Playwright dependency and Chromium:

```sh
node apps/stayready/tests/browser.test.cjs
```

The test defaults to an OS temporary output directory and writes `report.json` and ordered PNGs there. Pass `--output /absolute/directory` to select it explicitly. Set `STAYREADY_BROWSER_REPORT_DIR` to choose a different output directory. It launches the public Web Host against the package-owned `web.registry.json`, creates an isolated temporary run, and cleans up the run and browser processes after writing the evidence. The report includes Node, Playwright, Chromium and Host versions, viewport, App package hash, static event inputs, observed browser requests, independent Agent MCP inspections, Infra snapshots and receipts, console errors and page errors. The lost-response check deliberately produces a network error after a successful server commit; its second unchanged submission uses the original transport request ID. Separate follow-up-read and navigation-read failures must stay visible, preserve the committed state and stop automatic retries until the user refreshes. All three injected network failures and the management-denial HTTP 403 are correlated with the report’s negative checks.

## Workflow comparison

StayReady is a service-arrangement workspace with packaged hotel and service photography. Its reference-product comparison is about the booking details, special-request, confirmation and history workflows; the [comparison report](layout/README.md) measures only public Premier Inn pages using the repository layout skill. The [workflow gallery](layout/workflow-gallery.html) labels supplemental comparisons and simulated outcomes. The implementation intentionally separates a confirmed room reservation, a current local need, a pending request and the hotel's actual terms. An arrival acknowledgment is visibly unconfirmed. A change or cancellation request leaves the earlier promise visible until a valid hotel response changes it. The property declares `Europe/London`; hotel instants display local GMT/BST and breakfast mornings display human-readable local dates. Storage and event selectors remain UTC. Form conversion does not depend on the browser zone.

The interface uses horizontal navigation, individual workflow routes, photo-led service rows and a permanent booking summary column. The summary shows hotel name/address, booking reference, local dates and two nights, room type, current guests, requested and confirmed meals, and the room-cancellation policy. The hotel route separates property information from the reservation overview. Service routes use traveler-facing preferences and breakfast morning checkboxes. Requests, confirmed arrangements and activity each have their own location; direct navigation, in-page links and history all read the latest authorized state through MCP.

Preferences still require an authorized fact. The UI does not accept unsupported disclosures or grant itself source access. The hotel record shows what was sent, actual replies, confirmed terms and current availability. Backend authorization is rechecked for every operation; the GUI does not contain reset, seed, future-event or management controls. Real local JPEGs, published review aggregates, facility icons and street maps appear inside the interactive pages. Their source ledgers are linked from [notices](../NOTICES.md).

## Ordered sequence

The report is the authoritative index for the current run's filenames, actions, expected outcomes and explicit observed results. The sequence covers:

| Workflow | Browser controls and evidence | Independent state check |
| --- | --- | --- |
| Inspect location, gallery and facilities | Open the photo viewer, inspect the credit, change photos, return to the hotel and open the map | Local image, attribution, review count, facility icons, zoom and navigation correspond to the current property. |
| Inspect booking and hotel policy | Your stay → Hotel information → Booking & guests | Fixed reservation and current people are visible; published access information and guest assistance are distinguished. |
| Maintain a need and companion | Preference update → Refresh → Edit preferences → Save preferences → simulated lost reply → unchanged retry → reload; Remove preference for confirmed breakfast → reload; Change companion → confirm → reload | The authorized preference is saved once; one successful write receipt survives the retry; removing a preference preserves its hotel-confirmed service; the companion changes with the reservation and headcount preserved. |
| Preview and submit a service request | Review request → inspect exact disclosure → Send to hotel → awaiting-hotel state | Preview does not change business state or version. A submitted request creates no commitment. Private background is absent from the request. |
| Follow up and manage an arrangement | Refresh after acknowledgment → refresh after confirmation → Hotel arrangements; Review change → send → Withdraw request; Review cancellation → send → refresh after hotel cancellation | Static hotel events match the actual request history. Acknowledgment creates no promise; change/withdraw and pending cancellation preserve earlier promises; confirmed cancellation affects only its selected service. |
| Breakfast with a partial confirmation | Edit and save both breakfast mornings → preview → send → refresh after the prewritten one-day confirmation → inspect arrangements | The immutable request asks for 2 and 3 December. The hotel reply and commitment cover only 2 December; the GUI explicitly retains that narrower date coverage. |
| Track an access change on mobile | Change the start from 15:00 to 19:00, read the approval, request cancellation twice and reopen the earlier approval | The first refusal leaves the arrangement active. A later approval ends only this service. The previous decision remains readable with the new status. |
| Invalid, stale and denied operations | Invalid breakfast selection; submit an open form after a second Agent writes; preview after source sharing is revoked | Failed operations retain prior business state, display the reason, and do not silently overwrite newer data or create a hotel request. |
| Content, management boundary and mobile layout | Preview a permitted source fact containing literal markup; directly attempt a hidden management request; inspect a 390 × 844 viewport | No script executes or image element appears; private background remains omitted; Host returns 403 for management calls; no horizontal page overflow. |

Screenshots supplement the real controls, MCP inspections and persisted receipts. The independent M4 reviewer still needs to reproduce the evidence against the submitted commit. Local browser success is not an independent acceptance decision.

The browser opens `#/` directly and verifies the resulting booking home. It saves a winter service window, reads the save confirmation, navigates to requests and checks that the confirmation clears. The form uses London time labels and the stored values still round-trip through UTC. Every evaluation stay also checks reception hours, the displayed cancellation policy, the check-in and check-out times, and the absence of unsourced building directions.

## Current execution and visual inspection

The retained [browser report](runs/browser/report.json) is the authoritative current screenshot index and result count. Each frame records the action, expected result, observed visible state, correlated checks and a screenshot path. The [delivery manifest](runs/manifest.json) binds the exact source inputs and artifacts as explained in the [evidence index](README.md#hash-scope-and-isolation).

The regression checks include winter GMT and summer BST, property-local form input round trips to UTC, a local-midnight stay whose UTC date differs, human-readable breakfast checkboxes, visible App text at least 12px, full-page modal coverage, and 390 × 844 mobile layout. An empty breakfast selection and a tampered out-of-stay checkbox value are rejected. During an in-flight save, editable controls and guest switching are locked so the previous guest's response cannot close a different guest's form. Business workflows still exercise real controls and independent persisted MCP state. No browser JavaScript exceptions are expected; the three intentionally injected network failures and one management-denial console error are recorded separately.

The package-only delivery runner performs this same browser suite without the root registry, root npm scripts or root evidence directory. Reviewer reproduction and human judgment remain required; this report does not self-approve M4.

## Interaction and navigation checks

Run `node apps/stayready/tests/interactions.cjs` for the [December 14 checklist](revision-2026-12-14.md) and [December 15 follow-up](revision-2026-12-15.md). This uses a dedicated scenario run, two tabs and an independent Agent. It exercises delayed reads, an external withdrawal, a service interruption, conflicts, focus and an inspect-only policy. The [results](runs/interactions/report.json) include the actual event and seven extra screenshots. The follow-up checks the service address, Back and Forward after an unavailable action, and Activity after one request replaces another. The primary browser sequence uses the sandbox profile.

The [route matrix](runs/dataset-browser.json) checks every declared route at 1280 × 900 and 390 × 844. It matches each direct visit against reload and Forward, then checks that Back returns to the same preceding page. Visiting these pages leaves the inspected data and version unchanged. Each result includes its scenario, hash, viewport and heading or form.

## Rendering the evaluation library

Run `node apps/stayready/tests/dataset-browser.cjs` from the checkout with Playwright installed. The [retained report](runs/dataset-browser.json) covers 96 separate seed loads and 727 page visits in addition to the route matrix. The first 384 visits check Your stay, hotel information, services and requests at one of four widths per stay. They cover local photos and maps, image decoding, ratings, facilities, booking identity, private context and horizontal overflow.

A further 343 visits cover every request thread, arrangements, activity and selected booking and arrival pages. The reader checks the rendered terms, local times and reply text against the loaded history. It checks which requests allow withdrawal and whether earlier arrangements are active, superseded, cancelled or unavailable. It compares all 391 activity timestamps in reverse order and checks the visible label of each of the 142 submissions against the original request. A separate Agent reads the App before and after browsing to verify that the data and version remain unchanged. The [guest history index](runs/guest-states/index.html) links one full-page example per workflow to the results for all stays.
