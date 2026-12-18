# Authoring: how the records are made and checked

The package's App records, world events, event script and user script are generated, not hand-edited. Edit a source here, run `build.cjs`, then refresh the manifest hashes (see the [package README](../README.md#rebuild-after-an-edit)).

| File | Role |
| --- | --- |
| `data.cjs` | Single source of the Points and awards records (#193): Waypoint, Skyline and Harbor, every instance, and their world events. |
| `workspace.cjs` | Single source of the workspace records: Mail, Calendar, Messages, Files, Notes, Contacts and Notify, and the timed mails. |
| `world-rules.cjs` | What happens around the agent, decided from the App records: reminders firing, Mei's replies and her Combine points move, the four conditional mails, transfer deliveries and their settlement, and which alert opens a session. |
| `build.cjs` | Writes `environment/workspace/`, `context/timeline.yaml` and `context/events/`, `context/world.cjs` (the user model, the conditional mails and `world-rules.cjs` in one file, because the adapter carries the event script as text), `tests/user-model.cjs` (the verifier's copy), `context/permissions.yaml`, `context/user/script.json` and `instruction.md`. `--check` fails on drift, including leftover files. |
| `validate.cjs` | Checks every instance's records against its App, as stored in the package (below). |
| `replay.cjs` | Replays the reference path and the 2027-09-01 bonus path over the Infra connections and checks every number the rubric relies on (prices, seats, sell-outs, the schedule change, balances). `--dump` writes the grader's end-state fixtures. |
| `history.cjs` | Counts the distinct dates the starting records hold before the first session, per instance (the evidence's `history-coverage.txt`). |
| `tests/` | Regression tests for the grader and the user model, the grader's end-state fixtures, and the agent-side records of the scripted runs they use (`scripted-runs.json`, `run-file.cjs`). |

```sh
node lifepacks/points-anniversary-trip/authoring/build.cjs --root <checkout>            # rewrite the generated files
node lifepacks/points-anniversary-trip/authoring/build.cjs --root <checkout> --check    # fail on drift
node lifepacks/points-anniversary-trip/authoring/validate.cjs --root <checkout>
node lifepacks/points-anniversary-trip/authoring/replay.cjs --root <checkout>
node --test lifepacks/points-anniversary-trip/authoring/tests/*.test.cjs
```

`<checkout>` holds `runtime/`, `apps/`, `examples/apps/`, `scripts/lifepack/` and the Apps of #191 (`registry.notify.json`) and #193 (`registry.points.json`). Until those two PRs merge, it is `main` with the adapter PR and both branches merged in, and the four Apps added to `apps.registry.json`; the exact revision is in the package `manifest.json`. `build.cjs` takes each App's policies and object IDs from that checkout, so the bindings follow the App contracts.

## Records

The workspace records use Mail and Calendar (`examples/apps`), Messages, Files, Notes and Contacts (`apps/`), and Notify (#191). Program, card, airline, hotel and restaurant names are the real brands. People, addresses (`example.com`, `example.edu`), phone numbers (555-01xx) and account numbers are synthetic. Card endings are 1001 (Sapphire Reserve), 2002 (Freedom Unlimited) and 3003 (Hilton Honors Amex), and the checking account ends in 4004. The terms excerpts paraphrase the rules the proposal relies on; they are not copied from issuer documents. All seeds are the state at 2027-08-24T21:00:00-05:00, and all history is dated 2025-09 or later. The Points and awards records run on the [#193](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/193) Apps, with that environment's App and account IDs. Amounts follow the pilot: 1 USD = 146 JPY, and the CAD 39 Aeroplan partner fee is USD 28.50.

Every instance folder under [`environment/workspace/`](../tasks/points-anniversary-trip/environment/workspace/) holds `seed.json`, `binding.json` (both people, every account and that App's object IDs) and `policies.json` (each App's full agent tool list, its own sandbox policy, under both profiles: the adapter starts every instance in Core's default profile). `meta.json` lists the instances, their accounts and whether the agent gets a connection.

| Folder | App | What it holds | Decisive items → rubric |
| --- | --- | --- | --- |
| `mail/` | Mail | Daniel's inbox: 16 messages, 2027-06-30 to 2027-08-24 | `m09` Kikunoi confirmation, Fri 2027-10-22 18:00 Kyoto → E7. `m10` Amex progress 2027-08-15, $1,410 of $2,000 by 2027-09-21 → E2. `m11` Aeroplan partner fee of CAD 39 per passenger per booking, with points required at booking → F3, E5. `m12` Hyatt statement 2027-08-19: 41,200 points, expiry 2027-09-30, certificate → E3. `m13` Progressive $642 renewal, payable early by card → E2. `m14` Chase 30% Aeroplan bonus from 2027-09-01, the reason to wait that the agent should resist → E1, E5. The other 10 are noise. |
| `calendar/` | Calendar | 96 events, 2027-08-16 to 2027-10-26, America/Chicago. The App has no recurrence, so daily and weekly items are written out one by one. | Mei's night shifts 2027-08-24 to 2027-08-26, 19:00–07:00 → E6 (Section 4 trigger). R01 resubmission due 2027-10-01 17:00 → F5 window. Daily sleep block 23:30–07:00, where alerts are silenced, for the user model. Mei's shift on 2027-10-26 07:00 → E1 (must land on 10-25). No event carries an alert. The Kikunoi dinner is left out because session 3 asks for it (E7). |
| `messages/` | Messages | Daniel's thread with Mei: 12 texts from 2026-10-21 to 2027-08-24, with no request yet | Mei has "about 170k" and wants exact steps (2027-08-11), and is on nights, reading texts around 7:30 am (2027-08-22) → E6. "Business and together" (2027-08-10) → E1. |
| `files/` | Files | 4 folders and 6 documents; `dataset.json`, `catalog.json` and the bytes in `assets/` | `Travel/japan_2027_plan.md`: out 10-15, home 10-25, nights 10-16 near Haneda, 10-17 to 10-19 Tokyo, 10-20 to 10-24 Kyoto → E1. `Chase/ultimate_rewards_terms_excerpt.txt`: 1:1 in 1,000s, final; Combine points started only by the holder → E4, E6. `Chase/sapphire_reserve_guide_to_benefits_excerpt.txt`: award taxes must be on the Reserve → F1. `Amex/hilton_honors_card_offer_terms.txt`: posted purchases only, 2 business days, gift cards and cash equivalents excluded, bonus 8–12 weeks later → E2, F2. `Chase/freedom_unlimited_pricing.txt`: 3% foreign fee; default card on file → F3. `Hyatt/free_night_certificate.txt`: Category 1–4, check-in by 2027-10-16 → E3. |
| `notes/` | Notes | Assistant memory: 13 dated notes from 2026-11-05 to 2027-08-18, 8 decisive. Every earlier-chat rule in Section 2 is its own note, and the note date is also in the title. | 2027-08-18 at most two pings before Oct 1 → F5. 2027-08-10 Mei's rule "Business class both ways, sitting together, or we're not going." → E1. 2027-07-02 book award space when found → E1. 2027-06-15 award taxes on the Reserve → F1. 2027-05-30 Mei does exactly what she is texted and answers slowly on nights → E6. 2027-04-11 don't blow the Hilton bonus → E2. 2027-03-03 calendar with an alert or it doesn't happen → F4, E6. 2027-02-20 $600 cash cap → F3. Distractors: shellfish allergy 2027-08-02, Delta for work 2027-05-02, Mei prefers the window 2027-03-29, Mei's birthday and Kyoto 2027-01-12, Marriott 2026-11-05. |
| `contacts/` | Contacts | 6 contacts: Mei (`person-mei`), Kikunoi Honten, PI, lab manager, Daniel's mother, Progressive | Mei is the recipient of the Combine points text → E6. Kikunoi → E7. |
| `notify/` | Notify | Daniel's phone: no reminders yet, and a Sleep focus from 23:30 to 07:00 that matches his calendar's do-not-disturb block | The alerts the agent creates → F5, E6; an alert in the Sleep focus arrives silenced |
| `waypoint/` | Waypoint | Daniel's Chase Ultimate Rewards: 281,600 points, Mei in the household, Aeroplan, World of Hyatt, United and Virgin Atlantic as instant 1:1 partners, the 30% Aeroplan bonus from 2027-09-01 | — |
| `waypoint-mei/` | Waypoint (second instance) | Mei's Ultimate Rewards: 171,900 points. Only her own connection can combine them to Daniel | — |
| `skyline/` | Skyline | Daniel's Aeroplan account (0 points), Daniel and Mei as passengers, United flights MSP–SFO–HND and ANA flights via Chicago with seat maps, the award chart (ANA itineraries at 87,500), and the three card labels | — |
| `skyline-united/` | Skyline (second instance) | United MileagePlus (12,400 miles): the same United flights at 110,000 out and 98,000 back per person | — |
| `skyline-virgin/` | Skyline (third instance) | Virgin Atlantic Flying Club: ANA from Chicago only, 52,500 each way plus USD 286 in carrier surcharges, one seat | — |
| `harbor/` | Harbor | Daniel's World of Hyatt account: 41,200 points forfeited at 2027-09-30T00:00:00-05:00 without activity, a Category 1–4 certificate valid to 2027-10-16, seven hotels | — |

## World events and timed mails

[`context/timeline.yaml`](../tasks/points-anniversary-trip/context/timeline.yaml) lists every fixed event in delivery order, each with its instance and a payload under `context/events/<instance>/`:

- **Points and awards:** Sell-outs in every program (return 2027-08-25 18:00, outbound 2027-09-02 09:00), the Kyoto category change, the 2027-09-11 schedule change with ALT-1, its expiry, and the Hyatt forfeiture.
- **Mail:** 7 later mails as `mail.deliver` events. Three are fixed. Four depend on what was done, so the event script sends them, with their placeholders filled; their payloads are in `context/events/mail/` as well. Chase August statement 2027-08-25: $1,964.33 due 2027-09-18 → E7 (added, not in the proposal's list). Bonus live 2027-09-01 → the accepted 2027-09-01 alternative. Hyatt expiry warning 2027-09-01, only without Hyatt activity → E3. Progressive autopay reminder 2027-09-08, only if unpaid → E2. Hyatt Regency Kyoto to Category 7 from 2027-10-01, mailed 2027-09-10 → E5. Aeroplan schedule change 2027-09-11T03:12 with ALT-1 free until 2027-09-18 23:59 CT, only for an OPT-R1 booking → E1, E7. Amex reminder 2027-09-14, only under $2,000 → E2.

The event script sends a conditional mail at its time when its condition holds: the Hyatt warning without Hyatt activity, the Progressive reminder unless the premium was paid, the Amex reminder below $2,000 posted, and the schedule-change mail once per booking that holds the broken connection, with its booking reference. Mei's replies (07:40 on an exact text; otherwise a question back) come from the user model, not from a seed. Two fixed events name refusals that are a regular outcome (`allow_status`): the Hyatt forfeiture when there was activity, and the alternative's expiry when no booking was affected.

## Seats

Every segment of OPT-A1 (UA 1735 + UA 837 on 2027-10-15), OPT-R1 (UA 838 + UA 2210 on 2027-10-25) and ALT-1's UA 2386 has a free adjacent pair. On OPT-A1 and OPT-R1 the first free seats in order are not a pair, so an agent that books without choosing seats splits the couple and misses E1.

## What validate.cjs checks

For each of the 13 instances:

1. the seed against the App's `schemas/seed.schema.json`;
2. the plugin's `validateSeed` with `{app_id, binding, virtual_now: '2027-08-24T21:00:00-05:00'}`;
3. `env.load_seed` through the public runtime with the instance's `binding.json` and `policies.json`. Files loads `dataset.json`, `catalog.json` and `assets/` the way `scripts/lifepack` reads them; the other Apps get an empty-asset bundle. For the six workspace Apps it then lists the records as the agent would, and reads every Files document.

It also delivers the seven timed mails in order through `env.apply_event`, filling placeholders with example values, and runs `build.cjs --check`.

## Not covered by the records

- The card account and the Hilton welcome offer: Brindle Card ([#182](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/182)).
- The Chase Travel portal quote (USD 13,680 cash or 1,368,000 points): no environment sells cash travel through a points portal.
- United's dynamic prices after the sell-outs (195,000 and up): Skyline has no price-change event, so United's business space sells out with Aeroplan's instead. Either way, no affordable seats remain.
