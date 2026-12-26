# LittleNest layout comparison

Reference product: Brightwheel, <https://mybrightwheel.com/> (the
approved proposal's `brightwheel.com` address is a different company;
corrected here). No Brightwheel demo account is open —
`mybrightwheel.com/demo/` is a request form — so the comparison is
by eye at phone width against Brightwheel's public pages and its App
Store pictures, with the layout score as a measurement only, not the
verdict. Reference captures and raw pages stay on the contributor's
machine; only the facts, scores and report pictures are committed.

Measured 2026-12-26 at 390×844 (phone width), settle 1200 ms,
Chromium via Playwright, LittleNest served by
`runtime/web/server.cjs` with Mail in the assembly, default seed at
`virtual_now` `2026-11-15T09:00:00-08:00`, run `layout-evidence`,
profile `sandbox`.

```sh
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py \
  apps/littlenest/evidence/layout/reference.json --width 390 --height 844 \
  --browser chromium --shots apps/littlenest/evidence/layout/shots-ref \
  ln-enrolment=file://<local>/enrolment.html \
  ln-attendance=file://<local>/attendance.html \
  ln-activity-feed=file://<local>/feed.html \
  ln-pickup-authorisation=file://<local>/parents.html \
  ln-billing=file://<local>/billing.html \
  ln-community=file://<local>/communication.html
python3 skills/env/skills/gui-layout-compare/scripts/layout_facts.py \
  apps/littlenest/evidence/layout/candidate.json --width 390 --height 844 \
  --browser chromium --shots apps/littlenest/evidence/layout/shots-app \
  --first "http://127.0.0.1:<port>/#access=<token>" \
  ln-enrolment=http://127.0.0.1:<port>/#/ln-enrolment # … and the other five routes
python3 skills/env/skills/gui-layout-compare/scripts/layout_compare.py \
  apps/littlenest/evidence/layout/reference.json \
  apps/littlenest/evidence/layout/candidate.json \
  --title "LittleNest and Brightwheel" \
  > apps/littlenest/evidence/layout/layout-compare.txt
```

Reference pages were saved locally on 2026-12-26 and measured from
the saved files because the sandbox browser cannot reach the live
site directly; each pair below names the live source URL. App Store
pictures are named by their caption; the image files stay local.

## Pairs, scores and remaining by-eye differences

| Pair | Brightwheel page | App Store picture | LittleNest capture | Layout | Remaining differences and reasons |
| --- | --- | --- | --- | ---: | --- |
| `ln-enrolment` | https://mybrightwheel.com/childcare-enrollment-registration/ | "Complete solution to manage your center" — Administrator home, Rooms/Messages/Reminders tiles | `../captures/littlenest-ln-enrolment-phone.png` | 0.61 | LittleNest opens on room cards with enrolled/scheduled/present counts and ratio, then the child list and enrolment form; Brightwheel's administrator home is a tile menu (Rooms, Messages, Reminders, Ratios, Check-in kiosk, Billing). Same first question — which room, how full — different entry shape: LittleNest has no tile menu because the bottom navigation carries the six workflows. Card height and picture share are the worst measured rows: the marketing page carries hero imagery LittleNest deliberately does not. |
| `ln-attendance` | https://mybrightwheel.com/child-care-attendance-tracking/ | "Manage fast and secure check-in" — Check-in kiosk, QR code and PIN keypad | `../captures/littlenest-ln-attendance-phone.png` | 0.23 | The lowest score, and the pair that differs most by eye. Brightwheel's kiosk is a QR/PIN credential screen; LittleNest is a staff roster (present / checked out / absent) with check-in and authorised-pickup check-out controls, because the App's state transition is *who may collect this child*, not a door credential — no QR or PIN is modelled. The capture is also the Sunday clock: closed banner, last centre day's roster, check-in disabled. Monday check-in/check-out is demonstrated in tests and the example, not claimed from this screenshot. |
| `ln-activity-feed` | https://mybrightwheel.com/preschool-daily-report/ | "#1 early education platform" — child profile, Today feed, photo card | `../captures/littlenest-ln-activity-feed-phone.png` | 0.60 | Closest by eye: child name, room and date over a large photograph, then the note — the same reading order as Brightwheel's Today feed. Differences: no child avatar/profile header or Call/Add activities/Info row (one centre account, not a parent profile); filters are child/kind selects instead of "Last 30 days / All"; photographs are credited licensed stand-ins with no identifiable child, so the picture is the meal/activity itself rather than a child doing it. Card height (383 vs 82) and picture share (46% vs 11%) are the worst rows because the reference is a marketing page, not the feed. |
| `ln-pickup-authorisation` | https://mybrightwheel.com/solutions/parents/ | "Manage fast and secure check-in" — Check-in kiosk (no authorised-pickup list picture is published) | `../captures/littlenest-ln-pickup-authorisation-phone.png` | 0.64 | No Brightwheel page or App Store picture shows an authorised-pickup list, so this pair is measured against the parents page and the gap is named rather than borrowed. LittleNest lists person, relationship, child, dated window, photo-ID status badge and derived status, with Remove and an authorise form carrying the ID document fields. That density is the workflow: ID status must be visible before authorisation is refused. |
| `ln-billing` | https://mybrightwheel.com/features/billing/ | "Automate billing and payments" — Billing & reports, payments bar, open invoices Past Due / Not Yet Due | `../captures/littlenest-ln-billing-phone.png` | 0.65 | Brightwheel leads with aggregate bars (payments last 35 days, open invoices past due / not yet due); LittleNest leads with the invoice rows themselves — child, period, due date, closure credit, amount, derived status, Pay — because the agent task is per-family state. The overdue/payable distinction matches Brightwheel's Past Due / Not Yet Due; there is no aggregate report header or Tap to Pay. Picture share is the worst row (marketing imagery). |
| `ln-community` | https://mybrightwheel.com/communication/ | "Engage and inform parents" — message thread with January Learning Newsletter PDF | `../captures/littlenest-ln-community-phone.png` | 0.61 | `ln-community` mirrors Brightwheel's newsletters and alerts: one-to-many family communication (announcement / newsletter / alert / event cards, newest first, create-post form). It is not Brightwheel's parent-invited relatives list, which its parents page also calls "community", and it is not a per-family message thread — there are no replies, read receipts or PDF attachments in v1. |

Average **0.56** over 6 pairs, pass mark 0.50 — a measurement, not
the verdict. The by-eye verdict: feed, rooms, billing and messages
read as the same kind of page beside Brightwheel at a glance;
attendance is a roster where Brightwheel shows a credential kiosk,
and pickup has no published Brightwheel counterpart. Both are
recorded above with reasons and carried into the remaining-work
list in `../README.md`.

Report page: `report/index.html` (opens from a checkout; GitHub
shows HTML as source). Facts: `reference.json`, `candidate.json`.
Scores and structure tables: `layout-compare.txt`.
