# NYC 311 Watch UI

Use the loopback PALE Web Host with this App's staged registry, and a separate
Infra connection to load a seed or inject approved scenario events. The GUI
does not own the clock, database, authorization or a second session state.

Use either request-number form to look up a case. The immediately visible
map groups the current result page by borough and filters on click or
keyboard. Date and problem narrow the Core-visible dataset before pagination.
On the detail page, Subscribe opens the Core-backed watch settings. Reporting
dates, status, problem and agency are readable in two unboxed columns;
administrative updates are presented in Agency Feedback. Review, discard,
save, edit and remove watches; refresh and acknowledge activity. Restricted
profiles hide unavailable write controls.

The geography is a local borough schematic, not an authority for exact
addresses or individual points. Request numbers are local aliases; entering
a real NYC confirmation number does not access city records. Watch and
activity controls do not connect to a NYC account.

## Routes and Host

The December GUI uses same-origin App CSS via current PALE Web Host
configuration (main `a53babc328865678d04ca6d971ae7e4e0a3273ca` or newer with the
same App stylesheet support). Open the Host access URL as supplied.
Within that browser session, the hash routes are `#/lookup`,
`#/not-found?case_id=...`, `#/request?request=...`,
`#/watch?request=...`, `#/preview?request=...&changes=...`,
`#/remove?request=...`, and `#/activity`. For first access directly to an
App view within a fresh browser context, append `&route=` plus the
URL-encoded route (without its leading `#`) to your Host access link. That token is
removed immediately upon initialization. Browser navigation preserves lookup,
selection and draft fields; it never writes a watch or acknowledgement on load.
Preview and removal versions are retained for the current history entry.
Confirmation, optimistic concurrency and policy remain Core-backed.
