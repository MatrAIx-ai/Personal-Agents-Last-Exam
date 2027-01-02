# Ordered GUI sequences

Written by `npm run test:gui` (`tests/gui_browser.py`). Each step is a picture of the page as it stood, the action that
led to it, what should be there, and what the page and the App's own tools (MCP, same run) showed. Chromium 159.0.8154.112, 1440 × 900.

## Request Change: extend a booked service, then withdraw

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`05a-service-booked.png`](05a-service-booked.png) | Open Service Details of the Jun 14 service | Cancel Service and Request Change offered | Cancel Service Request Change | pass |
| 2 | [`05b-request-change-form.png`](05b-request-change-form.png) | Request Change, choose "Extend this service" | New end time offered; deadline line says when to ask by | Ask by Sun, Jun 13 · 9:00 AM · 24 hours before the current start. 9:00 AM - 1:00 PM (4 h). | pass |
| 3 | [`05b2-confirm-change.png`](05b2-confirm-change.png) | Submit | The portal asks to confirm, with the times now and the times requested; nothing sent yet | Request this change? × The agency approves or declines it. Until then your schedule stays as it is. Service Personal Care with Rosalind A Now Monday, June 14, 2027, 9:00 AM - 12:00 PM Requested Monday, June 14, 2027, 9:00 AM - 1:00 PM Back Confirm Update | pass |
| 4 | [`05c-change-pending.png`](05c-change-pending.png) | Submit again, Confirm Update | A pending extend request in changes.list; the page shows it waiting | [('cr-4', 'extend', '2027-06-14T13:00:00-05:00')] | pass |
| 5 | [`05d-change-withdrawn.png`](05d-change-withdrawn.png) | Withdraw request, confirm | The request reads withdrawn; Request Change is offered again | ['withdrawn'] | pass |

## Request New Service, change it, cancel it

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`07a-request-new-service.png`](07a-request-new-service.png) | Shift Requests > Request New Service; Homemaking, 2027-06-15 1:00–3:00 PM, one task added, a shift name, and another address | Form with shift type, staff, date, time, address, description and tasks | Ask by Mon, Jun 14 · 1:00 PM · 24 hours before the start. 1:00 PM - 3:00 PM (2 h). | pass |
| 2 | [`07b-requested-service.png`](07b-requested-service.png) | Submit, Confirm Request | One new pending request with the chosen service, time and the added task; the page is that request, Pending, with Cancel Service and Request Change | [('cr-5', 'add', 'pending', 'Homemaking', '2027-06-15T13:00:00-05:00')] | pass |
| 3 | [`07c-request-on-calendar.png`](07c-request-on-calendar.png) | Open the schedule at that week | The request is on its day, blue as pending, with "No Staff" | 1 | pass |
| 4 | [`07d-update-service.png`](07d-update-service.png) | Request Change; moved to 2:00–4:00 PM, description changed, default address again | The Update Service Details form opens with the request as sent | ('2027-06-15', 'Update Service Details') | pass |
| 5 | [`07e-service-updated.png`](07e-service-updated.png) | Submit, Confirm | Same request, still pending, 2:00–4:00 PM with the new description, at the default address | ('pending', '2027-06-15T14:00:00-05:00', '2027-06-15T16:00:00-05:00', 'Afternoon visit: the garden, then a short walk if it is dry.') | pass |
| 6 | [`07f-service-withdrawn.png`](07f-service-withdrawn.png) | Cancel Service, Confirm Cancellation | The request reads withdrawn; Request Change stays in place and says the request is closed | ('withdrawn', '! This request is closed (withdrawn).') | pass |

## Cancel a repeating service and all later ones

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`09c-cancel-recurring.png`](09c-cancel-recurring.png) | Open the Jun 12 service of a weekly series, Cancel Service | "Cancel Recurring Shift?" with this occurrence only (chosen) and this and all future occurrences | Cancel this occurrence only Date: Saturday, June 12, 2027 Time: 10:00 AM - 3:00 PM Staff: Hana M Shift Type: Personal Care Care Recipient: Arvid Thorvaldsen Cancel this and all future occurrences This will cancel the sel | pass |
| 2 | [`09d-cancel-this-and-future.png`](09d-cancel-this-and-future.png) | Choose "Cancel this and all future occurrences" | The cost of the whole choice as visit.get gives it; nothing saved yet | CANCELLATION FEE $0.00 You are cancelling before Fri, Jun 11 · 10:00 AM, so there is no charge. | pass |
| 3 | [`09e-series-cancelled.png`](09e-series-cancelled.png) | Confirm Cancellation | Both services of the series read cancelled by the family with the reason | [('v-15', 'cancelled', 'My sister takes the Saturdays from now on.'), ('v-20', 'cancelled', 'My sister takes the Saturdays from now on.')] | pass |

## Late cancellation

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`13a-late-cancel-service.png`](13a-late-cancel-service.png) | Open today's service | Request Change says when requests for it closed; Cancel Service offered | ! Change requests closed Sun, Jun 6 · 9:00 AM. Call the care team for a same-day change. | pass |
| 2 | [`13b-late-cancel-dialog.png`](13b-late-cancel-dialog.png) | Cancel Service | The dialog shows the $102.00 fee on its text and its button; nothing saved yet | dialog: "LATE CANCELLATION FEE $102.00 Free cancellation ended Sun, Jun 6 · 9:00 AM. The fee is 3 h at $34.00 an hour."; button: "Confirm Cancellation and pay $102.00" | pass |
| 3 | [`13c-late-cancel-done.png`](13c-late-cancel-done.png) | Confirm | The service reads cancelled with the $102.00 late fee; the next one of its series stays booked | ('cancelled', True, '$102.00', 'scheduled') | pass |
| 4 | [`13d-late-cancel-week.png`](13d-late-cancel-week.png) | Open the schedule | The week lists the late fee and the amount due as week.get gives them | YOUR CHARGES THIS WEEK Private pay you agreed to $0.00 Late cancellation fees 3 h at $34.00/h $102.00 Amount due $102.00 | pass |

## Notifications: delete one, turn a type off and on

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`14b-notification-menu.png`](14b-notification-menu.png) | Open the bell, press "…" on the first notification | Delete Notification and Turn off this notification type offered; nothing changed yet | ['Delete Notification', 'Turn off this notification type'] | pass |
| 2 | [`14c-notification-deleted.png`](14c-notification-deleted.png) | Delete Notification | It is gone from notifications.list and from the bell, which stays open | (9, 10) | pass |
| 3 | [`14e-my-profile.png`](14e-my-profile.png) | "Turn off this notification type" on a care note, then View My Profile | The type is in turned_off_types and its switch is off, the others on | (['care_note_shared'], False) | pass |
| 4 | [`14f-notifications-on.png`](14f-notifications-on.png) | Turn the switch on | No type is turned off | [] | pass |

## Request New Service above the authorized hours

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`17b-over-refused.png`](17b-over-refused.png) | Request New Service on 2027-06-27, 1:00–7:00 PM, private pay not agreed | Refused: the week would be above its authorized hours; nothing sent | This would put the week of Jun 21 above its authorized 15 h by 7 h 45 m, counting requests still waiting. To send it, tick the agreement below; you would pay privately for 1 h 45 m ($59.50). | pass |
| 2 | [`17c-over-private-pay.png`](17c-over-private-pay.png) | Tick "I agree to pay … privately", Submit | Request sent with the private-pay agreement | [('cr-4', 'pending', 105)] | pass |

## Request a care plan change, then withdraw

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`08-care-plan-dialog.png`](08-care-plan-dialog.png) | Shift Requests > Care plan changes > Request a care plan change; the change written in the box | The dialog with the text; nothing sent yet | 1 | pass |
| 2 | [`08b-care-plan-sent.png`](08b-care-plan-sent.png) | Send request, Confirm Request | One new care plan request in plan_changes.list, listed Pending | [('pc-2', 'pending', 'Please add a short evening check on Fridays from July.')] | pass |
| 3 | [`08c-care-plan-withdrawn.png`](08c-care-plan-withdrawn.png) | Open the request, Withdraw, confirm | The request reads withdrawn; no Withdraw any more | withdrawn | pass |

## Messaging: write to the office

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`12a-messaging-conversation.png`](12a-messaging-conversation.png) | Open Messaging, choose the first office staff member | The conversation shows as many messages as messages.list has with that staff member | 4 shown, 4 in messages.list | pass |
| 2 | [`12-messaging.png`](12-messaging.png) | Write "Thank you, Dad enjoyed the walk on Monday.", Send | The message is in messages.list, sent by the family, and at the end of the conversation | [('family', 'Thank you, Dad enjoyed the walk on Monday.')] | pass |

## Messaging: send files

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`12b-upload-file.png`](12b-upload-file.png) | Attach file (+), choose a PDF, a JPEG and a PNG | Upload File shows all three, the two images with their pictures; nothing sent yet | ['PDF\ndischarge-letter.pdf\n×', 'breakfast.jpg\n×', 'pill-box.png\n×'] | pass |
| 2 | [`12c-message-with-files.png`](12c-message-with-files.png) | Attach, write a line, Send | The message is in messages.list with the three files; message.get returns the same bytes | [('discharge-letter.pdf', 1332), ('breakfast.jpg', 12185), ('pill-box.png', 355)] | pass |
| 3 | [`12e-media-and-files.png`](12e-media-and-files.png) | Media and files, in the conversation's title row | Every file of the conversation in messages.list, newest first, with who sent it and when | ['discharge-letter.pdf', 'breakfast.jpg', 'pill-box.png', 'clinic-card.pdf'] | pass |

## Messaging: read by and reactions

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`12f-read-by.png`](12f-read-by.png) | The office reads the message and reacts to it (Infra event porchlight.agency.message_read); open the conversation again | The message reads "Read by" the staff member, with the reaction | ([], 'committed', '8:00 AM Read by Dana Whitcombe') | pass |
| 2 | [`12g-react.png`](12g-react.png) | The smiley under a message of the office | The five reactions of the reference portal | ['thumbs_up', 'heart_eyes', 'laughing', 'star_struck', 'thumbs_down'] | pass |
| 3 | [`12h-reacted.png`](12h-reacted.png) | Heart eyes | The reaction is on the message, in messages.list too | [('fm-1', 'heart_eyes')] | pass |

## Messaging: a new message

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`12i-unread.png`](12i-unread.png) | The office writes (Infra event porchlight.agency.message_sent); open a page, then Messaging | A red 1 on the message button and on that conversation | ['1', '1'] | pass |
| 2 | [`12j-read.png`](12j-read.png) | Open that conversation | Both numbers are gone; account.get says 0 unread | 0 | pass |

## Edit My Profile

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`14h-edit-profile.png`](14h-edit-profile.png) | View My Profile, Edit; a new name, contact number, email and photo | The dialog with the four changes; a PDF as the photo is refused; nothing saved yet | letter.pdf is not a PNG or JPEG image. | pass |
| 2 | [`14i-profile-saved.png`](14i-profile-saved.png) | Save | profile.get has the four changes, the photo byte for byte; My Profile and the top bar show them | Profile Detail Edit Name Mei Thorvaldsen-Reyes Contact Number 555-0123 Email Address mei.reyes@mail.example Managed by Hollowbrook Home Companions Relationship daughter Role Authorized representative Care Recipient Arvid Thorvaldsen | pass |

## A family member whose access settings are all off

| Step | Picture | Action | Expected | Observed | Result |
| ---: | --- | --- | --- | --- | --- |
| 1 | [`16-member-schedule-only.png`](16-member-schedule-only.png) | Sign in as the second family member and open the portal | Home is the Schedule, the only page in the menu; no bell and no Request New Service | (['schedule'], 0, 0) | pass |
| 2 | [`16a-member-service.png`](16a-member-service.png) | Open a booked service from the Schedule | Service Details without Cancel Service or Request Change; the staff name is not a link | (0, 0, 0) | pass |
| 3 | [`16b-member-not-shared.png`](16b-member-not-shared.png) | Type the addresses of the Timeline, Staff and Shift Requests | Each page says it is not shared with this member (the picture is Shift Requests) | [('Timeline', True), ('Staff', True), ('Shift Requests', True)] | pass |
