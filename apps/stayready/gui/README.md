# StayReady booking interface

The public interface uses the existing PALE Web Host and its authenticated Agent MCP connection. Run `npm run web` from the App package and open the access URL printed by the Host. No separate server, database or fixture state is maintained in the browser.

## Pages and original-platform layout

The implementation follows the current [GUI standard](../../../docs/gui-standard.md). Lyra was read at PR #328 and in `examples/apps/lyra/src/`, then run through the public Host and inspected in Chrome, including its illustrated home/detail pages and reload/back navigation. StayReady uses the same public Host capabilities without copying Lyra's content or introducing a build dependency.

**Hotel information** follows the public Premier Inn page. The hotel name, review score and count when available, description and labelled facilities sit beside the gallery on desktop. Mobile puts the main photograph first. The hotel map appears beside the address and reception information, followed by the room, available routes and reservation summary. Open the gallery with **See all photos** or either room or entrance photograph. Use the previous and next controls, arrow keys or photo picker. **Photo credit** gives the source, creator and licence for the selected image. **View larger map** opens a full-screen, scrollable map. Zoom, browser history, reload and Escape work from these views.

The original Premier Inn **Customise your stay** page puts horizontal meal cards on the left and a stay summary on the right. StayReady's **Breakfast options** page follows that layout. Its rows show each current guest's saved meal preferences and dates. Each guest has a separate edit, review and send workflow. The summary shows the reservation, guests, dates, selected and confirmed breakfasts, and room cancellation policy. On mobile it follows the primary controls. Room sales, payment and changes to the room quantity are outside the approved scope.

**Your stay** opens with the current room type and guest, then the booking and companion controls. **Customise your stay** offers three services and a shortcut to the hotel arrangements. **Requests & replies** offers quick actions and lists the latest requests first. Opening a request shows its status and dated replies ahead of other messages. The service and request views place the booking summary underneath.

**Review** is a full page for new requests, changes and cancellations. Following the public Stayhos guest workflow, it shows the hotel and room, the current step, a line-by-line request summary, and the controls to close or send. The live MCP preview determines the service details and permitted disclosures. Changes and cancellations also show the existing arrangement. A saved preference alone is never sent. Editing, replacing a companion and withdrawing a pending request use separate confirmation dialogs.

The inbox and the selected request distinguish a hotel approval from an approved change or cancellation. A thread retains the original reply and separately shows whether its arrangement was later cancelled, replaced or made unavailable. A declined cancellation leaves the earlier service in place. A partial breakfast confirmation lists the covered and missing mornings separately.

Private Premier Inn post-booking screens require a real reservation. The [layout evidence](../evidence/layout/) distinguishes original-platform captures from public guest-portal comparisons and lists exceptions. The hotel listings and maps use real locations. The guests, bookings, service schedules, route conditions and hotel messages are simulated. Commands update the local booking through MCP. They do not contact Premier Inn, reserve services or supply verified accessibility directions.

## Direct navigation

Each page and confirmation step has a URL. Navigation is not stored in sessionStorage. The one-time Host access hash is consumed before routing; the session cookie then permits direct visits.

| URL hash | Page |
| --- | --- |
| `#/stay` | Booking and current guests |
| `#/hotel` | Hotel information, pictures, address and access routes |
| `#/hotel/photos/<photo>` | Hotel gallery with `exterior`, `room`, `arrival`, `access`, `breakfast` and `continental` choices |
| `#/hotel/map` | Full-screen map centred on the property |
| `#/hotel/map/zoom` | Enlarged local map with keyboard and touch scrolling |
| `#/services` | Three supported service choices |
| `#/services/breakfast` | Breakfast choices for the two current guests |
| `#/services/arrival` | Late arrival |
| `#/services/access/<person>` | Access for one current guest |
| `#/services/breakfast/<person>` | Breakfast for one current guest |
| Service route + `/edit`, `/remove`, `/review`, `/change`, `/cancel` | Preferences or a fresh review of the relevant hotel operation |
| `#/requests` | Actual requests and their status |
| `#/requests/<request>` | Submitted conditions and hotel replies |
| Request route + `/withdraw` | Withdrawal review when still pending |
| `#/arrangements` | Actual hotel commitments, including earlier guests |
| `#/arrangements/<commitment>/cancel` | Cancellation review for the exact commitment |
| `#/activity` | Hotel-local grouped activity |
| `#/stay/companion` | Same-headcount companion change |

Back, forward, reload and direct URLs rebuild the selected page from authorized MCP data. A direct review fetches a new read-only preview. Its token and business data stay out of the URL and browser storage. A late preview response cannot reopen an old review after navigation. Failed navigation reads stop after one attempt and offer Refresh. A failed follow-up refresh after a successful write states visibly that the change was saved, so the user can refresh without repeating the write. Missing routes, removed guests and unknown request IDs have an explicit recovery page. Navigating cannot submit an operation. Escape closes the current edit or returns from a review without sending it. While a write is pending all form controls are locked. Retry uses the same request ID for the same arguments.

## Data, time and privacy

Current guest preferences appear under **Customise your stay**. Earlier guests' actual requests and confirmed services remain under **Requests & replies**; a person merely available as a replacement is not shown as a staying or former guest.

Breakfast is selected for one current guest at a time, with labelled morning checkboxes. Saving one person's preferences uses that person's existing business operation; it does not silently perform several writes. Saved meal/access/arrival preferences are presented as service choices rather than source-record names. Only the supported, authorized service fact can be selected, and the backend rechecks permission on save and send. Private background is never displayed or copied into a request.

All instants are stored as UTC and displayed using the property's IANA zone. The local dates of check-in and check-out determine nights and breakfast mornings, including UTC-midnight boundaries. Calendar-date labels are not shifted as timestamps. Local date/time inputs reject nonexistent and ambiguous daylight-saving times unless the original instant is unchanged.

## Local media

The controller imports shared DOM helpers and the shared stylesheet. The Web Host serves all media from this package via its `style`, `root` and `public` declarations. The app inserts guest data as plain text. No origin outside the Host is contacted at runtime.

- [Photo credits and licences](public/media/README.md) cover nine property photographs, two room types and four service photographs. The room picture follows the booked room type. Rooms, access and food photographs are examples from the locations in the credits. Only confirmed hotel terms determine a guest's arrangements.
- [Map sources and checksums](public/maps/sources.json) identify nine Standard layer JPEGs exported from OpenStreetMap using **Share → Image**. The London views use zoom 13 and the other cities use zoom 14. Each screen displays the hotel pin and [© OpenStreetMap contributors](https://www.openstreetmap.org/copyright). Zoom enlarges the same local image. Only the expected map path for a known property is accepted.
- The facility, navigation and location icons use the unmodified [Bootstrap Icons 1.13.1 WOFF2](https://cdn.jsdelivr.net/npm/bootstrap-icons@1.13.1/font/fonts/bootstrap-icons.woff2) with its [MIT notice](public/icons/LICENSE.txt). Its SHA-256 is `6c75710364a1ca5604267716f6d28997b26319fdb078cf11e0b42ab66ff2ea61`.

## GUI declaration boundary

The top-level `pale.gui.v1` declaration describes the reviewer renderer (`gui/src/view.js`). Its status is `implemented` and it uses the `#example` entrypoint supported by this pinned Core. `runtime/core/contribution.cjs` restricts that top-level audience to `reviewer` and that entrypoint to `local_web` / `#example`, even though the general contract schema lists an `agent` audience. The implemented public page is separately registered by the `pale.web` extension with `agent` and `user` audiences. This package does not change the runtime or claim an unsupported top-level audience.

## Browser evidence

The final browser journey changes the requested start of step-free access from 15:00 to 19:00 through the guest form. Independent reads verify that only the hotel approval replaces the earlier commitment. Two cancellation requests use separate, prewritten time windows. The hotel declines the first and accepts the second. The browser reopens the original change thread to check its historical reply and the later cancellation. Phone captures also show the companion confirmation, arrival refusal and partial breakfast reply.

`tests/browser.test.cjs` drives the actual controls and checks independent MCP state. Each frame records the active page or dialog's route, title, controls, loaded pictures, observed text, selection and typography. The suite checks the stay summary, minimum 12px text and full-viewport dialog backdrops. It covers the service workflows, empty and tampered breakfast selections, current and prior guests, compact activity, mobile layouts, winter and summer conversion and local-calendar boundaries. Other checks cover direct visits, reload, history, stale previews, missing-route recovery, guest-facing terminology and unexpected console errors. The hotel checks cover every gallery choice and credit, facilities, map zoom, mobile navigation, request shortcuts and absence of remote requests. Generated reports stay outside the package until the delivery runner retains reviewed evidence under `evidence/runs/`.
