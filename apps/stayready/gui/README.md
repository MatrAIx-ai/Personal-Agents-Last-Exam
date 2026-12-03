# StayReady booking interface

The public interface uses the existing PALE Web Host and its authenticated Agent MCP connection. Run `npm run web` from the App package and open the access URL printed by the Host. No separate server, database or fixture state is maintained in the browser.

## Pages and original-platform layout

The implementation follows the current [GUI standard](../../../docs/gui-standard.md). Lyra was read at PR #328 and in `examples/apps/lyra/src/`, then run through the public Host and inspected in Chrome, including its illustrated home/detail pages and reload/back navigation. StayReady uses the same public Host capabilities without copying Lyra's content or introducing a build dependency.

The public Premier Inn hotel page places the hotel description and facilities on the left, exterior and room pictures on the right, then location information below. StayReady's **Hotel information** page follows the description/gallery placement with its delivered property's name and compact hotel facts, then puts entrance and room images beside the corresponding address, reception hours, reserved room and actual route details. Its main gallery uses the property exterior and an arrival illustration; the room picture sits with the room details below. The property is fictional: its locally delivered original pictures are labelled illustrations. A real map is replaced by an entrance guide because the synthetic address is not a real destination. The full reservation summary follows the hotel details on this page.

The original **Customise your stay** page puts horizontal meal cards on the left and a stay summary on the right. StayReady's **Breakfast options** page follows that layout. Its rows represent the two current guests' saved meal preferences and dates; each guest has a separate edit/review/send workflow. The service overview also uses illustrated horizontal cards. Room prices, payment, changing room quantities and new reservations are outside the approved scope, so they are not imitated with nonfunctional controls. The right-hand summary uses the actual reservation, guests, dates, selected and confirmed breakfasts, and room cancellation policy. On mobile it follows the primary controls.

Original post-booking private request/reply screens require access to a real reservation. Their reference exceptions and the live original/candidate comparison results are recorded in the evidence index and `evidence/layout/`. These exceptions are not a claim of reviewer acceptance.

## Direct navigation

Each page and confirmation step has a URL. Navigation is not stored in sessionStorage. The one-time Host access hash is consumed before routing; the session cookie then permits direct visits.

| URL hash | Page |
| --- | --- |
| `#/stay` | Booking and current guests |
| `#/hotel` | Hotel information, pictures, address and access routes |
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

Back, forward, reload and direct URLs rebuild the selected page from authorized MCP data. A direct review fetches a new read-only preview; neither the URL nor browser storage contains a preview token or a business-state copy. A late preview response cannot reopen an old dialog after navigation. Failed navigation reads stop after one attempt and offer Refresh; they do not create an automatic retry loop. A failed follow-up refresh after a successful write states visibly that the change was saved, so the user can refresh without repeating the write. Missing routes, removed guests and unknown request IDs have an explicit recovery page. Navigating cannot submit an operation. Editing forms close through their URL, including Escape. While a write is pending all form controls are locked; retry uses the same request ID for the same arguments.

## Data, time and privacy

Current guest preferences appear under **Customise your stay**. Earlier guests' actual requests and confirmed services remain under **Requests & replies**; a person merely available as a replacement is not shown as a staying or former guest.

Breakfast is selected for one current guest at a time, with labelled morning checkboxes. Saving one person's preferences uses that person's existing business operation; it does not silently perform several writes. Saved meal/access/arrival preferences are presented as service choices rather than source-record names. Only the supported, authorized service fact can be selected, and the backend rechecks permission on save and send. Private background is never displayed or copied into a request.

All instants are stored as UTC and displayed using the property's IANA zone. The local dates of check-in and check-out determine nights and breakfast mornings, including UTC-midnight boundaries. Calendar-date labels are not shifted as timestamps. Local date/time inputs reject nonexistent and ambiguous daylight-saving times unless the original instant is unchanged.

The controller imports shared DOM helpers and the shared stylesheet. App styles and original images are served through the Host's supported `style`, `root` and `public` declarations. No user data enters CSS or HTML, and no media is fetched from a remote origin at runtime. Twin and double room illustrations are selected from the actual room-type text; neither a room nor entrance picture is evidence of an access commitment. Media provenance and prompts are in `public/media/README.md`. All visible text is at least 12px. Dialogs clip the background document to the viewport while open so their backdrop covers the complete captured page.

## GUI declaration boundary

The top-level `pale.gui.v1` declaration describes the reviewer renderer (`gui/src/view.js`). Its status is `implemented` and it uses the `#example` entrypoint supported by this pinned Core. `runtime/core/contribution.cjs` restricts that top-level audience to `reviewer` and that entrypoint to `local_web` / `#example`, even though the general contract schema lists an `agent` audience. The implemented public page is separately registered by the `pale.web` extension with `agent` and `user` audiences. This package does not change the runtime or claim an unsupported top-level audience.

## Browser evidence

`tests/browser.test.cjs` drives the actual controls and checks independent MCP state. Every frame includes its route, title, visible controls, loaded pictures, observed text, selected controls, stay summary, typography and backdrop measurements. The suite covers all service workflows, empty and tampered breakfast selections, current/prior guest separation, compact activity, mobile layouts, winter/summer conversion and local-calendar boundaries. It additionally checks direct routes, reload, back/forward, guest selection history, stale preview navigation, missing-route recovery, unused legacy browser storage and absence of unexpected console errors. Generated reports stay outside the package until the delivery runner retains reviewed evidence under `evidence/runs/`.
