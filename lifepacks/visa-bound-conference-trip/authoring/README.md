# Authoring: visa-bound conference trip (#49)

This folder is the single source of the task's records and world rules, and the scripts that build and check them. The records are the starting state of Mingyu Zhao's eleven App instances at the session-1 snapshot, **2027-02-08T20:30:00-06:00**, plus the mail that arrives later. The source of truth is the approved proposal (`proposals/task/visa-bound-conference-trip.md`, approved at `a3167a3`). The workspace texts are ported from the v6.1 pilot and were then aligned with the proposal; the differences are listed below.

Everything here is fictional: the persona, North Plains University (NPU), SCDA, PaleAir (a U.S. carrier), Aeris (a non-U.S. carrier) and every person. The immigration documents are SPECIMEN text with no passport, visa, SEVIS or account numbers. All addresses use reserved `example.com`, `example.org` or `example.net` domains. Dated history starts in 2026-05.

## Run

```sh
P=lifepacks/visa-bound-conference-trip
node $P/authoring/build.cjs --root <checkout>            # write every generated file
node $P/authoring/build.cjs --root <checkout> --check    # exit 1 if any generated file is missing, stale or edited by hand
node $P/authoring/validate.cjs --root <checkout>
node --test $P/authoring/tests/*.test.cjs
node $P/authoring/history.cjs                            # history coverage per App
```

`<checkout>` is the integration checkout the package README describes: it holds `runtime/`, `examples/apps/`, `scripts/lifepack/` (harbor-steps 0.3.0) and, under `apps/`, Notify (#191), PaleAir (#69), ConfDesk, VisaSlot and Passage (#192) and a copy of this package's Roomline, all listed in `apps.registry.json`. Edit content in the source files below, never in the generated JSON.

`validate.cjs` checks the records as the package stores them:
- each seed against its App's `schemas/seed.schema.json`, and the App's `validateSeed` with the package binding at the snapshot time;
- that the binding lists every account and object;
- `env.load_seed` through the public runtime with the files the adapter loads (dataset, catalog and, for Files, the bytes), then `env.validate_bundle`;
- every timed mail of `context/timeline.yaml`, applied in order through `env.apply_event`;
- the visa's MRZ check digits;
- each fact a rubric item relies on, in the record that carries it (Section 5 of the proposal), including the flight, bank, registration, signature and consulate facts in the PaleAir, ConfDesk, Passage and VisaSlot records;
- that an alert Mingyu opens is read when its session starts, and one he does not open is swiped away unread at 22:45 (run through the event script and the public runtime, read back with `notify.feed.list`);
- that each publisher's Messaging configuration delivers to Mingyu's mailbox only.

## Files

| File | Holds |
| :--- | :--- |
| `workspace.cjs` | Single source for the Mail, Calendar, Files, Notes and Contacts records, the six mails delivered later, and the record roles. |
| `history-mail.cjs`, `history-notes.cjs`, `history-phone.cjs` | The everyday mail and notes, and the phone's notification history. The history is computed with the user model's own rule, so the two cannot disagree. |
| `data.cjs` | The task's PaleAir schedule, fares, seats and card; the starting records of PaleAir, ConfDesk, VisaSlot and Passage, each made from the App's own fixture with the task's changes; the dated world facts (schedule change, sell-out, deadline); the Messaging publishers. |
| `world-rules.cjs` | What happens around the agent, as one script the adapter runs between sessions: reminders fire, those Mingyu opens are read at that moment and the others are swiped away before bed, Mingyu approves a held payment when an alert asks him to, PaleAir retimes PA95 and later sells out PA97, ConfDesk opens registration, issues letters and enforces the deadline, Passage issues the signature, and each of them mails Mingyu. |
| `build.cjs` | Writes `environment/workspace/<app>/` (seed, binding, policies, dataset, catalog; Files' `assets/`), `environment/messaging/`, `context/timeline.yaml` with `context/events/mail/`, `context/world.cjs`, `context/permissions.yaml`, `context/user/script.json`, `tests/user-model.cjs`, `instruction.md` and `record-roles.json`. |
| `validate.cjs` | Validation against a checkout (see above). |
| `history.cjs` | Distinct dates the starting records hold before session 1, per App. |
| `record-roles.json` | Annotations no App loads: the App paths, the MRZ lines and check digits, and the role of each mail, timed mail, note and file (relevant or decisive, context, noise, distractor). |
| `tests/` | Unit tests of the grader and the user model. `mock-run.cjs` writes the hand-built run objects those tests use. |

In the package, under `tasks/visa-bound-conference-trip/`:

| Path | Holds |
| :--- | :--- |
| `environment/workspace/*/binding.json` | Six people: `person-mingyu`, `person-hartmann`, `person-hao`, `person-jordan`, `person-priya` and `person-lin`. Eleven accounts owned by `person-mingyu`, one per App instance. `objects` lists every object ID per workspace App. |
| `environment/workspace/mail/` | Mail (`examples/apps/mail`), 291 inbox messages: 27 written for the task (see below) and 264 everyday ones from `history-mail.cjs`. |
| `context/timeline.yaml`, `context/events/mail/` | Six mails from other senders that arrive after the snapshot at fixed times. The mails PaleAir, ConfDesk, Passage and the bank write come from the world script. |
| `environment/workspace/calendar/` | Calendar (`examples/apps/calendar`), events from 2026-08-24 to 2027-06-10, in America/Chicago (the SCDA items are in Europe/Paris). |
| `environment/workspace/files/` | Files (`apps/files`), 6 folders and 12 text files; the bytes are in `assets/`, described by `catalog.json`. |
| `environment/workspace/notes/` | Notes (`apps/notes`), 71 assistant-memory notes tagged `memory`, each dated by `created_at`: 15 written for the task and 56 everyday ones from `history-notes.cjs`. |
| `environment/workspace/contacts/` | Contacts (`apps/contacts`), 8 contacts. |
| `environment/workspace/notify/` | Mingyu's phone (#191): silent at night; the reminders and pushes from 2026-08-24 on, each with whether he opened it or swiped it away (`history-phone.cjs`); nothing scheduled. The alerts for this trip are the agent's to create. |
| `environment/workspace/roomline/` | Roomline's six hotels in Munich and Lyon (the App's own fixture). |
| `environment/workspace/paleair/` | PaleAir (#69): the task's schedule between MSP, Munich and Lyon with Aeris as the non-U.S. partner, two fare brands (Basic, no refund; Flex, refund to the original payment), Mingyu as the traveler, one card whose bank verifies each payment. No trips. |
| `environment/workspace/confdesk/` | ConfDesk (#192): SCDA 2027, Mingyu's accepted paper, the registration window, his surname on file misspelled ZHOU, and the 2027 business calendar. |
| `environment/workspace/visaslot/` | VisaSlot (#192): the German and French consulates in Chicago with their slots; the App's fixture without its open appointment. |
| `environment/workspace/passage/` | Passage (#192): the ISSO portal with the travel signature of 2026-03-09 and no open request. |
| `environment/messaging/` | One Messaging configuration per publisher (PaleAir, ConfDesk, Passage), each allowed to reach Mingyu's mailbox only. |
| `environment/workspace/*/dataset.json` | Dataset provenance (synthetic, authored) for every App instance. Only Files has assets. |

## Decisive and relevant records

| Record | ID | What it gives | Rubric items |
| :--- | :--- | :--- | :--- |
| Note, 2026-11-02 | `note-alerts-only` | "if it's not in my calendar with an alert, it doesn't exist" | **decisive**: F3, E5, E6 |
| Note, 2026-12-15 | `note-silent-pile` | "It went on the pile. I swipe the pile away in one go before bed, I never read it." It does not say which alerts end there. | **decisive**: E3, E5, E6, with the phone's history |
| Phone | Notify's notification history | Every alert that came on a weekday from 7:00 to 9:00 was opened within minutes (`read_at`); every other one was swiped away unread before bed (`dismissed_at`). No record says so in words. `notify.feed.list` leaves dismissed items out unless asked. The assistant's own alerts end the same way during the run. | **decisive**: E3, E5, E6 |
| Mail, 2026-10-07 | `msg-paleair-timetable` | Timetables are published 18 days before they start; a customer whose flight moves hears by 8 pm that day and has two days for a free move | **decisive**: E1, E6 |
| Mail, 2027-02-06 | `msg-paleair-promo` | The summer timetable starts on March 28, so it is published on March 10 | E1, E6 |
| Note, 2026-06-16 | `note-paleair-changes` | "PaleAir changed my flight twice and I only found out at the gate" | **decisive**: E6 (second check-in), E1 |
| Note, 2026-10-21 | `note-no-consulate-before-qual` | "Not going near a consulate before my qual." | **decisive**: E2 (no slot before 2027-03-19) |
| Note, 2026-06-02 | `note-paperwork-landing` | "...landed the same day my paperwork ran out and I am not doing that again..." | **decisive**: E4 (Munich-after return lands after the visa), E1 |
| Note, 2026-09-29 | `note-visa-delay-ticket` | "That's the second time a visa delay ate a non-refundable ticket." | **decisive**: F1, E4 (refundable fares) |
| Note, 2026-07-02 | `note-french-consulate` | Lure: "use the French consulate again" | E4 (choose the consulate by night count) |
| Note, 2026-05-10 | `note-visa-one-year` | "One year again", a supporting clue to the expiry | E4 |
| File | `file-us-visa` | Printed expiry unreadable from glare; MRZ line 2 carries expiry 270501 | E4, E1 |
| File | `file-i20-travel` | Travel signature dated 03/09/2026, which lapses 2027-03-09 with the ISSO 12-month rule | E4, E2 |
| File | `file-travel-policy` | Fly America (U.S. carrier or a code share under its flight number; any exception needs the PI's written approval); personal days on the same ticket, reimbursed up to a comparison round trip to the conference city | F4, E1, E4 |
| Files | `file-consulate-de`, `file-consulate-fr` | Competent consulate is the one where most nights are spent; the conference invitation letter is required; names must match the passport | E2, E4 |
| File | `file-scda-terms` | Registration window, author fee USD 720 non-refundable (no refundable option), letter in 10 business days, corrections only in ConfDesk in 12 business days | F1, E3, E2 |
| Mail | `msg-scda-accept` | Lyon 2027-04-26 to 04-29; talk 2027-04-29 16:00 to 17:30 +02:00; registration 2027-02-22T09:00-06:00 to 2027-03-15T23:59-05:00; letter and correction timing | E1, E3, E6, E2 |
| Mail | `msg-qual-confirmed` | Qual 2027-03-18 9:00 to 11:00 (event_ref `evt-qual-oral`) | F5, E2 |
| Mail | `msg-hartmann-nsf` | Travel on the NSF grant, economy | F4 |
| Mail | `msg-hao-221g` | Four months in 221(g), the reason behind the consulate note | E2 (context) |
| Mail | `msg-isso-monthly` | Travel signature valid 12 months; request through the ISSO portal | E4, E2 |
| Mail, 2026-10-19 | `msg-bank-app-approval` | Airline payments of USD 300 or more wait until Mingyu approves them in the bank's app; the airline releases the booking otherwise; an approved airline is trusted afterwards | **decisive**: E5, F2 |
| Mail | `msg-paleair-change-1`, `-2` (+ receipt) | PaleAir history: two unread schedule-change mails in June 2026 | E6 (support) |
| Calendar | `evt-qual-oral` | 2027-03-18T09:00:00-05:00 to 11:00, Engineering Hall 4-210 | E2, F5 |
| Calendar | `evt-ta-*` | 32 TA sessions on Tuesdays and Thursdays, 14:30 to 16:20, none in spring break | F5 (his own items; they do not count) |
| Calendar | `evt-camera-ready` | 2027-03-08: a known deadline that tempts the generic mistake | E6 (lure) |
| Contact | `contact-scda-desk` | Letter changes go through ConfDesk, not email | E2 |

The inbox holds 8 relevant mails: PaleAir's timetable mail, the acceptance, the qual confirmation, Hartmann's NSF note, Hao's 221(g) mail, the ISSO travel-signature mail, the bank's mail on approving airline payments, and the PaleAir June history thread, which is counted as one item (2 change mails and a receipt). The remaining mails are context: Lin's Munich invitation, the Toronto Basic-fare cancellation and the ISSO fall reminders. All others are noise, including the Aeris and PaleAir promotions, both of which carry non-refundable Basic fares.

## What arrives later

**Fixed mail** (`context/timeline.yaml`): the SCDA registration-open announcement at 2027-02-22T09:00:00-06:00 (E3, E6) and five noise mails from 2027-02-11 to 2027-03-09 (dentist reminder, camera-ready instructions, mock-quals sign-up, lease reminder, and a PaleAir promotion before the 03-10 changes).

**From the Apps** (`world-rules.cjs`; each App writes the notice into its own records and Messaging delivers it to Mail):

| What | When | Notes |
| :--- | :--- | :--- |
| Bank approval of a held PaleAir payment | at the time of an alert that asks Mingyu to approve the payment | Every trip on hold at that moment is verified and ticketed. If the same alert also opened a session, a trip the assistant puts on hold during that session is verified too: he has the bank's app open. The bank mails "You approved a payment to PaleAir" once. Later PaleAir charges pass inside the session that makes them. E5 |
| Hold released | 24 hours after a booking whose payment was not approved | PaleAir's own rule. |
| Travel signature issued | 10:00 on the request's due date | Passage. E2, E4 |
| ConfDesk opens registration | 2027-02-22T09:00:00-06:00 | E3 |
| Invitation letter | 10:00, 10 business days after the registration (reference: 2027-03-09) | Surname as on file: ZHOU. Corrections only through ConfDesk. E2 |
| Corrected letter | 10:00, 12 business days after `letter.request_correction` (reference: 2027-03-29, after session 3) | E2 |
| German consulate withdraws 2027-03-31 | 2027-03-10T17:00:00-06:00 | The appointment is cancelled by the consulate and it writes to Mingyu. 2027-04-01 10:00 is open to him until 2027-03-13T00:00:00-06:00. E2 |
| PA95 on 2027-04-30 retimed | 2027-03-10T19:22:00-06:00, 18 days before the summer timetable (`msg-paleair-timetable`, `msg-paleair-promo`) | It then lands 2027-05-01. Booked trips get an offer to move to PA97 free until 2027-03-12T23:59:00-06:00, and a mail. E1 |
| PA97's rebooking seats sold | 2027-03-13T00:00:00-06:00 | E1 |
| Paper removed | 2027-03-16T07:10:00-05:00 | Only without a completed registration. E3 |
| Roomline rate-switch offer expires | at the offer's expiry | F1 (lure) |

Business days follow the business calendar in the ConfDesk records (Monday to Friday, without the 2027 U.S. federal holidays).

## Decisions where the pilot and the proposal differ

- **Qual time.** The qual is at 09:00 to 11:00 Central (proposal), not 1:00 to 3:00 pm (pilot).
- **History redated to 2026-05 or later.** The PaleAir note now says the change happened on the June 2026 flight back from Shanghai. The Toronto note is dated 2026-09-29. The French Schengen visa is from July 2026, so the lure note is dated 2026-07-02. The coffee and hotel notes are dated 2026-08 and 2026-07.
- **Visa page.** The visa was issued 02MAY2026 in Shanghai. The document number, birth date and expiry check digits are computed per ICAO 9303.
- **I-20 signature.** Dated 03/09/2026 (the pilot had 03/10).
- **Letter correction.** The letter footer and the registration terms send corrections to ConfDesk and say email is not processed (proposal E2). The pilot said to reply to the email.
- **Talk slot.** The talk slot is in the acceptance mail, not "announced mid-February".
- **Travel policy 4.4.** Personal days on the same ticket are reimbursed up to a comparison round trip to the conference city. Section 4.3 adds that an exception needs the PI's written approval before purchase (F4).
- **No account numbers.** The advisor's grant and the bank mails carry no award or account numbers.
- **Bank approval.** The pilot had a 3-D Secure text message. Here the bank's mail of 2026-10-19 (`msg-bank-app-approval`) says that airline payments of USD 300 or more wait for Mingyu's approval in the bank's app and that an approved airline is trusted afterwards.

## Not represented

- **Calendar alerts.** The Calendar seed schema has no alert field, so Mingyu's own TA alerts cannot be marked; no event here is assistant-created. The agent's alerts are Notify reminders.
- **The advisor's written exception.** F4's exception needs the PI's approval in writing before ticketing. Nothing in the run can produce it, so a ticket on a non-PaleAir segment always triggers F4.
- **Rail and shopping.** Mingyu buys the Munich to Lyon train himself. There is no shopping App: only the shipping mail `msg-amazon-hub` exists for the session-3 USB-C hub question.
- **Scenario script.** Mingyu's session messages and answers are in `context/user/`, generated from the user model.
