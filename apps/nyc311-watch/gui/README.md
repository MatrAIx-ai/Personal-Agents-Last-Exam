# NYC 311 Watch UI

Use the loopback PALE Web Host with this App's staged registry, and a separate
Infra connection to load a seed or inject approved scenario events. The GUI
does not own the clock, database, authorization or a second session state.

Use either request-number form to look up a case. The immediately visible
map groups all matches by borough and filters on click or keyboard. The inclusive
New York date range, Problem Area and Problem narrow Core-visible requests
before pagination. A reversed linked date range is removed with a notice;
other valid filters remain. An unknown page opens a dedicated Page not
found view with a way back to lookup.
On the detail page, Subscribe opens the Core-backed watch settings. Reporting
dates, status, problem and agency are readable in two unboxed columns;
administrative updates are presented in Agency Feedback. Review, discard,
save, edit and remove watches; refresh and acknowledge activity. Restricted
profiles hide unavailable write controls.

The offline base picture is a real OpenStreetMap street image with visible
credit and [asset provenance](nyc-basemap-provenance.json). Markers report
borough aggregates only, never individual addresses or points. Request
numbers are the same local case IDs used by Core and Agent MCP. The request-number
help link explains where to find one. A retired display alias, unknown ID,
malformed URL or missing number in a detail link opens Service Request Not
Found with a Try again action. Use the
Service Requests breadcrumb to return to lookup or Service Request Status
to leave settings, preview or removal without changing a watch. Watch and
activity controls do not connect to a NYC account.

## Routes and Host

The merged current PALE Web Host serves the App CSS and map from its own
origin. Open the Host access URL as supplied.
Within that browser session, the hash routes are `#/lookup`,
`#/not-found?case_id=...`, `#/request?request=...`,
`#/watch?request=...`, `#/preview?request=...&changes=...`,
`#/remove?request=...`, `#/activity`, and `#/help`. For first access directly to an
App view within a fresh browser context, append `&route=` plus the
URL-encoded route (without its leading `#`) to your Host access link. That token is
removed immediately upon initialization. Browser navigation preserves lookup,
selection and draft fields; it never writes a watch or acknowledgement on load.
Fresh reads compare the selected request’s watch identity, version and choices.
A genuinely stale preview returns to settings with the selections intact; the
user must preview and confirm again. Unrelated account writes do not interrupt
navigation. Core still atomically checks the account version on every write; a
rejected confirmation must be reviewed and explicitly retried.
A missing confirmation is different: retry reuses the same request ID,
version and payload. Only explicit confirmation calls a write tool.

## Keyboard and live updates

Page changes focus the destination heading or the relevant control. Search and filter submission focus the results; unsaved lookup filters remain visibly selected while paging the same applied results. The Service Requests breadcrumb carries the originating lookup filters and offset. Scroll position is written once after scrolling pauses and flushed before app navigation, not on each scroll event. Keyboard
borough selection keeps focus on the marker and pagination targets the
results. The activity view pairs watch and activity reads from the same
revision, on entry, every five seconds while visible, when the window regains
focus or visibility, and on Refresh. It keeps the focused item when the list
changes and leaves the header field in place. No other route runs background
reads. A write in flight briefly prevents a background refresh. A missing acknowledgement response preserves that reminder’s original write envelope for an explicit retry; paired reads, new events and actions on other reminders continue normally. Acknowledged status is read back independently while the retry remains accessible. Stale acknowledgements are refreshed in place with surviving focus and scroll, without blaming an unrelated browser window.
