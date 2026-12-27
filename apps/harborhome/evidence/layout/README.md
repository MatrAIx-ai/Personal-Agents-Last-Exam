# Layout evidence — HarborHome vs FolioSpace / AppFolio

Reference: FolioSpace App Store page
(https://apps.apple.com/us/app/foliospace/id1376350358, version 1.59.0, read
2026-12-14) and its preview pictures, as directed in the approval note. No
demo/sandbox AppFolio account is open to the contributor, and a lived-in or
fresh tenant account reaching a real office is not acceptable, so there is
no live reference page to score against: **no layout score is claimed** and
the scored-pair floor is reported unmet. Pages are judged by eye at phone
width (390×844) beside the named store pictures; any score would be the
measurement only. Implemented captures: `captures.json` + PNGs in this
folder (harbor-court seed at the clock, `runtime/web/server.cjs`, headless
Chromium, console clean; regenerate with
`node scripts/capture-gui-evidence.cjs`).

| State | Implemented | Reference picture (named) | By-eye verdict | Remaining differences and reasons |
| --- | --- | --- | --- | --- |
| hh-request-list | `hh-request-list-phone.png` (+ desktop) | FolioSpace App Store preview picture showing the maintenance request list: Request Maintenance button, each request's status/description/date/number, View details, Add Update, Request Cancellation, closed requests below | Match in structure: full-width Request Maintenance button, request cards with status/urgency pills, description, submitted date and HH number, View details / Add Update / Request Cancellation actions, closed requests in a separate tab/section below | HarborHome branding/colours instead of FolioSpace; extra search/sort/tabs toolbar (agent operability); SLA due line and vendor name on cards (HarborHome workflow fields the picture does not show); illustration photos instead of tenant photos (CC0 generated, non-identifiable) |
| hh-request-detail | `hh-request-detail-phone.png` (+ desktop) | FolioSpace App Store preview picture showing a maintenance request detail/status view | Match in structure: status, description, dates, entry permission and update/cancel actions on one phone-width page | Extra SLA/vendor/credit metadata and status timeline (workflow completeness); explicit catalog-byte `not_available` note until Infra registration lands; illustration photo |
| hh-new-request | `hh-new-request-phone.png` (+ desktop) | FolioSpace App Store preview picture / listing description for submitting a maintenance request ("submit and monitor maintenance requests") | Match: category, urgency, title, description, entry permission, photo picker, Submit Request | Unit selector added (manager-side multi-unit seed); 48-picture picker grid is denser than the store picture; no real photo upload (generated pictures only) |
| hh-schedule-access | `hh-schedule-access-phone.png` (+ desktop) | No FolioSpace store picture shows a visit-window confirm/decline state; the resident original is behind sign-in | N/A with reason: access is a panel/tab state of the detail route (`#/requests/<id>/access`), compared by workflow only; confirm/decline controls exercised in the browser flow | Window confirm/decline is HarborHome's access workflow; no reference state available without an account |
| hh-manager-queue | `hh-manager-queue-phone.png` (+ desktop) | AppFolio manager original behind sign-in; no store picture | N/A with reason: no lived-in capture, no demo account; compared by workflow (triage/assign/propose/complete/escalate/credit) | Manager queue is an original HarborHome surface over the same state; density higher than resident pages by design |
| hh-property | `hh-property-phone.png` (+ desktop) | No FolioSpace store picture for a property/amenities page | N/A; provenance surface showing anonymised public-listing facts | Extra route beyond the reference; kept for dataset provenance transparency |

Desktop captures (1440×900) use the same phone-first column widened; the
reference is a phone app, so desktop is reported as a responsive widening,
not a matched desktop original.
