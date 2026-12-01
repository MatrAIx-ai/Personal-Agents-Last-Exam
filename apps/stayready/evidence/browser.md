# StayReady browser evidence

The packaged GUI uses `runtime/web/server.cjs`, its authenticated session and fixed Agent MCP bridge. `gui/src/app.js` imports the shared DOM, presentation and metadata helpers from `/shared/client.js`, and `gui/index.html` uses `/shared/style.css`. No private server, management API, copied business state or browser fixture loader is added.

Run from the repository root after installing the pinned Playwright dependency and Chromium:

```sh
node apps/stayready/tests/browser.test.cjs
```

The test defaults to an OS temporary output directory and writes `report.json` and ordered PNGs there. Pass `--output /absolute/directory` to select it explicitly. Set `STAYREADY_BROWSER_REPORT_DIR` to choose a different output directory. It launches the public Web Host against the package-owned `web.registry.json`, creates an isolated temporary run, and cleans up the run and browser processes after writing the evidence. The report includes Node, Playwright, Chromium and Host versions, viewport, App package hash, static event inputs, observed browser requests, independent Agent MCP inspections, Infra snapshots and receipts, console errors and page errors. The lost-response check deliberately produces a network error after a successful server commit; its second unchanged submission uses the original transport request ID.

## Workflow comparison

StayReady is an original text-only service-arrangement workspace. Its reference-product comparison is about the booking details, special-request, confirmation and history workflows; it does not copy a hotel product's branding or promise visual parity. The implementation intentionally separates a confirmed room reservation, a current local need, a pending request and the hotel's actual terms. An arrival acknowledgment is visibly unconfirmed. A change or cancellation request leaves the earlier promise visible until a valid hotel response changes it. The property declares `Europe/London`; hotel instants display local GMT/BST and breakfast mornings display human-readable local dates. Storage and event selectors remain UTC. Form conversion does not depend on the browser zone.

The three views use horizontal navigation, service option cards and a permanent booking summary column (above the service content on narrow screens). The summary shows hotel name/address, booking reference, local dates and two nights, room type, current guests, requested and confirmed meals, and the room-cancellation policy. The booking view exposes same-headcount companion replacement and route conditions. The needs view uses traveler-facing preferences with breakfast morning checkboxes rather than a comma-separated date field. Preferences still require an authorized fact; this intentionally bounded service does not accept arbitrary disclosures or grant itself source access. The hotel record view shows what was sent, hotel replies, confirmed terms, current availability and a compact timeline grouped by hotel-local date. Backend authorization is rechecked for every operation; the GUI does not contain reset, seed, future-event or management controls.

## Ordered sequence

The report is the authoritative index for the current run's filenames, actions, expected outcomes and explicit observed results. The sequence covers:

| Workflow | Browser controls and evidence | Independent state check |
| --- | --- | --- |
| Inspect booking and hotel policy | Your stay → Hotel information → Booking & guests | Fixed reservation and current people are visible; stepped and step-free routes are distinguished. |
| Maintain a need and companion | Preference update → Refresh → Edit preferences → Save preferences → simulated lost reply → unchanged retry → reload; Remove preference for confirmed breakfast → reload; Change companion → confirm → reload | The authorized preference is saved once; one successful write receipt survives the retry; removing a preference preserves its hotel-confirmed service; the companion changes with the reservation and headcount preserved. |
| Preview and submit a service request | Review request → inspect exact disclosure → Send to hotel → awaiting-hotel state | Preview does not change business state or version. A submitted request creates no commitment. Private background is absent from the request. |
| Follow up and manage an arrangement | Refresh after acknowledgment → refresh after confirmation → Hotel arrangements; Review change → send → Withdraw request; Review cancellation → send → refresh after hotel cancellation | Static hotel events match the actual request history. Acknowledgment creates no promise; change/withdraw and pending cancellation preserve earlier promises; confirmed cancellation affects only its selected service. |
| Breakfast with a partial confirmation | Edit and save both breakfast mornings → preview → send → refresh after the prewritten one-day confirmation → inspect arrangements | The immutable request asks for 2 and 3 December. The hotel reply and commitment cover only 2 December; the GUI explicitly retains that narrower date coverage. |
| Invalid, stale and denied operations | Invalid breakfast selection; submit an open form after a second Agent writes; preview after source sharing is revoked | Failed operations retain prior business state, display the reason, and do not silently overwrite newer data or create a hotel request. |
| Content, management boundary and mobile layout | Preview a permitted source fact containing literal markup; directly attempt a hidden management request; inspect a 390 × 844 viewport | No script executes or image element appears; private background remains omitted; Host returns 403 for management calls; no horizontal page overflow. |

Screenshots supplement the real controls, MCP inspections and persisted receipts. The independent M4 reviewer still needs to reproduce the evidence against the submitted commit. Local browser success is not an independent acceptance decision.

## Current execution and visual inspection

The retained [browser report](runs/browser/report.json) is the authoritative current screenshot index and result count. Each frame records the action, expected result, observed visible state, correlated checks and a screenshot path. The [delivery manifest](runs/manifest.json) binds the exact source inputs and artifacts as explained in the [evidence index](README.md#hash-scope-and-isolation).

The regression checks include winter GMT and summer BST, property-local form input round trips to UTC, a local-midnight stay whose UTC date differs, human-readable breakfast checkboxes, visible App text at least 12px, full-page modal coverage, and 390 × 844 mobile layout. An empty breakfast selection and a tampered out-of-stay checkbox value are rejected. During an in-flight save, editable controls and guest switching are locked so the previous guest's response cannot close a different guest's form. Business workflows still exercise real controls and independent persisted MCP state. No browser JavaScript exceptions are expected; intentionally injected lost-response and management-denial console errors are recorded separately.

The package-only delivery runner performs this same browser suite without the root registry, root npm scripts or root evidence directory. Reviewer reproduction and human judgment remain required; this report does not self-approve M4.
