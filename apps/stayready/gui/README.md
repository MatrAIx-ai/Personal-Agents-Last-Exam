# StayReady booking interface

The public interface uses the existing PALE Web Host and its authenticated Agent MCP connection. Run `npm run web` from the App package and open the access URL printed by the Host. No separate server, database or fixture state is maintained in the browser.

The layout follows the booking-page reference structure: a horizontal navigation bar, service option cards, and a persistent stay summary on the right (at the top on a narrow screen). The summary distinguishes the room cancellation policy from service requests. Current guest preferences appear under **Customise your stay**. Earlier guests' actual requests and confirmed services remain under **Requests & replies**; a person merely available as a replacement is not shown as a staying or former guest.

Breakfast is selected for one current guest at a time, with labelled morning checkboxes. Saving one person's preferences uses that person's existing business operation; it does not silently perform several writes. Saved meal/access/arrival preferences are presented as service choices rather than source-record names. Only the supported, authorized service fact can be selected, and the backend rechecks permission on save and send. Private background is never displayed or copied into a request.

All instants are stored as UTC and displayed using the property's IANA zone. The local dates of check-in and check-out determine nights and breakfast mornings, including UTC-midnight boundaries. Calendar-date labels are not shifted as timestamps. Local date/time inputs reject nonexistent and ambiguous daylight-saving times unless the original instant is unchanged.

The controller imports shared DOM and presentation helpers and extends the shared stylesheet with static App-owned CSSOM rules. No user data enters CSS or HTML. All visible text is at least 12px. Dialogs clip the background document to the viewport while open so their backdrop covers the entire captured page.

## GUI declaration boundary

The top-level `pale.gui.v1` declaration describes the reviewer renderer (`gui/src/view.js`). Its status is `implemented` and it uses the `#example` entrypoint supported by this pinned Core. `runtime/core/contribution.cjs` restricts that top-level audience to `reviewer` and that entrypoint to `local_web` / `#example`, even though the general contract schema lists an `agent` audience. The implemented public page is separately registered by the `pale.web` extension with `agent` and `user` audiences. Changing the Core restriction would require an Infra change; this package does not change the runtime or claim an unsupported top-level audience.

## Browser evidence

`tests/browser.test.cjs` drives the actual controls and checks independent MCP state. Every frame includes observed text, selected controls (including checked states), stay summary, typography and backdrop measurements. The suite covers the original service workflows, empty and tampered breakfast selections, current/prior guest separation, compact activity, mobile layout, winter/summer conversion and local-calendar boundaries. Generated reports stay outside the package until the delivery runner retains reviewed evidence under `evidence/runs/`.
