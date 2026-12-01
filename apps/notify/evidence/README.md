# Notify GUI evidence

Review evidence for [#191](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/191), following [submission evidence](../../../docs/submission-evidence.md) section 1. These files are not runtime assets and are not part of the App's media bundle.

## Reference and implementation side by side

The reference images are crops of Apple's public support pages, captured on 2026-11-29 with headless Chrome at a 1280-pixel window and no sign-in. They contain only Apple's own sample content. They are here to compare layouts and states; Notify does not reuse their artwork, icons or branding.

| Reference | Notify | Image |
| --- | --- | --- |
| [Reminders User Guide for Mac](https://support.apple.com/guide/reminders/welcome/mac): lists, a scheduled count, reminders with an open circle | Upcoming: reminders with an open circle, grouped under the phone's date, with flags for "Needs action" and a Calendar anchor (step 1) | [compare-1](compare-1-reminder-list.jpg) |
| [Use Reminders on your iPhone](https://support.apple.com/en-us/102484): New Reminder with title, notes, date and time | New reminder: title, details, a time and Needs action (step 2) | [compare-2](compare-2-new-reminder.jpg) |
| [Use notifications on your iPhone or iPad](https://support.apple.com/en-us/108781): Lock Screen notifications, each with app, time, title and text | Lock screen at phone width: a card per notification with the sending App, arrival time, title, text, and Mark read or Read (steps 8–9) | [compare-3](compare-3-lock-screen.jpg) |
| [Google Calendar notifications](https://support.google.com/calendar/answer/37242): an alert a set number of minutes before an event | Reminders the assistant anchors to a Calendar event over MCP; the "15 min before an event" flag on the fired design review (step 10) | Text only. The help page has no screenshot of the alert, so it is compared by its description. |

![Apple Reminders list and Notify Upcoming](compare-1-reminder-list.jpg)
![Apple New Reminder and Notify New reminder](compare-2-new-reminder.jpg)
![iPhone Lock Screen notifications and Notify Lock screen](compare-3-lock-screen.jpg)

[ntfy](https://github.com/binwiederhier/ntfy) and [Gotify](https://github.com/gotify/server) are the other references in the approved proposal: services push messages to one device feed. Notify's counterpart is the pushes from Order Notifier and Bank Alerts in the Lock screen (step 8).

## Implementation run

- App: Notify 1.0.0. Steps 1 and 3-14 were captured at `8bcb4000b12b78a89418b9ffd07dcbc365e9d169` (run `evidence-v3`); step 2 was retaken at `ddf1dd0` (run `notify-evidence-v4`, same fixture and inputs) after the form stopped showing the Calendar anchor fields, the only page change since. Served by `node runtime/web/server.cjs --app notify --registry registry.notify.json --run evidence-v3 --profile sandbox` on a new state directory, with the shipped `fixtures/` (account `notify-maya`, synthetic). The run clock is the registry's `initial_time`, 2026-11-18 09:00 Pacific.
- Browser: the Chromium 156 browser pane of the Claude desktop app on macOS, viewport 1280×800 (steps 1–12) and 375×812 (13–14), browser time zone America/Chicago. The phone's time zone is America/Los_Angeles, so times on the page are Pacific. Desktop screenshots are scaled to 800×500.

## Ordered demonstration

| Step | Action | Expected | Observed |
| --- | --- | --- | --- |
| 1 | Open the page ([01](01-upcoming.jpg)) | Two scheduled reminders under Wednesday, November 18, on the phone's clock | Pantry at 5:30 PM with "Needs action", plants at 11:00 PM; the footer reads "This phone, Times in Pacific Time" |
| 2 | New reminder: title, details, Nov 19 12:30 in the browser's time zone ([02](02-create-form.jpg)) | The form takes a browser-local time; no Calendar IDs to type (anchoring is the assistant's, over MCP) | As expected |
| 3 | Submit ([03](03-created.jpg)) | `notify.reminder.create` commits; the reminder is Upcoming at 10:30 AM Pacific | "Reminder scheduled."; a new Thursday, November 19 group; Upcoming shows 3 |
| 4 | Edit reminder: change only the title ([04](04-edit-form.jpg)) | The time field starts empty so the time is kept | As expected |
| 5 | Save ([05](05-edited.jpg)) | New title, still November 19, 10:30 AM | "Reminder updated." |
| 6 | Cancel reminder ([06](06-cancel-confirm.jpg)) | A confirmation names the reminder and the way back | "Cancel “Bring the visa photos to the consulate”? It will not fire, and it moves to Cancelled." with Keep reminder and Cancel reminder |
| 7 | Confirm ([07](07-cancelled.jpg)) | It moves to Cancelled; Upcoming is back to 2 | "Reminder cancelled."; Cancelled shows 2 |
| 8 | Open Lock screen ([08](08-lock-screen.jpg)) | Newest first; pushes from two senders and two reminders; silent arrivals marked; unread ones have Mark read | "2 unread"; Order Notifier's "Your order shipped" arrived silently and is unread |
| 9 | Mark read on "Your order shipped" ([09](09-marked-read.jpg)) | `notify.feed.mark_read` commits; the button becomes "✓ Read" and the unread dot goes | "1 unread"; the panel reads "1 unread of 6 notifications" |
| 10 | Fired → the prescription reminder ([10](10-fired-silenced.jpg)) | Fired at 2:00 PM inside Work focus, so it reached the phone silently | "Arrived silently · 2:00 PM"; "Nov 13, 2:00 PM (silently)" |
| 11 | New reminder with a time before the run clock, Submit ([11](11-rejected-past-time.jpg)) | Rejected; nothing is created; the reason is in view | "The reminder time has already passed." above the buttons; the form stays open |
| 12 | Reload the page, open Cancelled, select the visa reminder ([12](12-after-reload.jpg)) | The changes come from stored state | The edited, cancelled reminder is still there |
| 13 | Phone width, Upcoming ([13](13-mobile-upcoming.jpg)) | All four sections reachable without sideways scrolling; readable type | Navigation wraps to two rows; titles 15 px, times 13 px |
| 14 | Phone width, Lock screen ([14](14-mobile-lock-screen.jpg)) | Notification cards fill the width | As expected |

The same transitions are covered without a browser by `tests/business.test.cjs` (create, update, cancel, mark read, rejected past time, silence inside focus) and by the verifier's real-MCP stages. The page shows times in the device time zone; a business test checks this with a browser in another zone.

## Differences from the references

- Focus, silence and dismissal are user actions applied by Infra events (`notify.focus.set`, `notify.device.silence`, `notify.feed.dismiss`), because the Web Host connects as the Agent. The page shows their result, such as "arrived silently" and "Dismissed", but has no controls for them. See "Interfaces adjusted to runtime 1.6.0" in [validation.md](../contribution/validation.md).
- Notifications are not grouped by App as on iPhone, and there is no swipe to clear: the feed is short, and dismissal is a user action outside the Agent's tools.
- The form's date fields come from the shared Host form and take the browser's local time, as their hint says. Everything the page displays uses the phone's time zone.
- Pushes carry an App ID, not a display name. The page shows it as a name ("order-notifier" as "Order Notifier").
- The line under the search box ("All changes saved", or the last action's message) and the dialog layout come from the shared Host.
