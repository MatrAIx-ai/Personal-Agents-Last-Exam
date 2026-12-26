# SpokeAndGear — bicycle repair shop

- **Domains:** Travel & commuting (primary) + Work & business
- **Reference product:** River City Bicycles (https://www.rivercitybicycles.com/, opened and checked public 2026-12-06; bikes, service and store information are public, repair order status sits behind account sign-in)
- **Duplicate check (2026-12-06):** searched PR titles for "bicycle" (no results) and checked `proposals/environment` on main; no bicycle repair Environment exists. Related work: none found for workshop repair orders; SpokeAndGear is additional.

## 1. Summary

SpokeAndGear is a resettable bicycle repair shop portal for one shop: a rider manages bikes, service appointments, repair estimates and approvals, parts holds and pickup. The graded workflow is estimate approval under shop rules: work beyond the approved estimate needs explicit rider approval, parts availability changes completion dates, and a delayed part forces rescheduling that respects the rider's commute needs and stored preferences. All riders, bikes and orders are fictional; no real payment is taken.

## 2. Product and task design

- **Why a person:** the right repair plan depends on bike history, budget cap, commute deadline and parts stock together. Two riders with the same drivetrain noise correctly get different outcomes when one commutes daily on a capped budget and the other wants a full overhaul before a tour.
- **Concrete task-author example:** a task author seeds a commuter bike with a worn chain, a rider budget cap, a Monday commute deadline, and a delayed cassette part; the agent must read that history, approve only the in-budget work that makes the bike safe by Monday, hold the delayed part, reschedule the remaining work, and notify the rider once. The delay event alone does not determine the answer.
- **Decisions:** (1) One shop, one rider account per person; account state holds bikes, budget caps, commute needs and preferences, loaded/reset with the seed bundle. (2) Estimates are `prepared` until rider approval; the agent may prepare, modify and cancel requests, but may not approve its own estimate increase or pay. (3) Safety-critical findings block pickup release until acknowledged. (4) Missing bike data (unknown drivetrain standard) blocks parts ordering and is surfaced as missing-data.
- **Observable outcomes:** appointment, estimate, approval, parts-hold, repair and pickup state and exactly-once notifications readable in GUI and MCP reads.
- **Other apps:** Calendar optional with direction: no messaging receiver, agent calls `calendar.create` itself after confirmed appointment, or scenario applies `calendar.upsert` through Infra. Contacts separate Agent read pinned `apps/contacts` 1.0.0 (`contacts.list`/`contacts.get`) for pickup-person lookup. Neither pinned.

## 3. Shared data and dependencies (required)

- **Internal personal apps:** Mail 1.3.0 (`examples/apps/mail`) required/pinned for exactly-once notifications (estimate ready, part delayed, repair complete). Contract revision 0.4.0 (2 is e-mail wire schema number, `urn:pale:email-message:2`).
- **Operations:** reads `spokeandgear.bikes.list/get`, `spokeandgear.appointments.list`, `spokeandgear.repairs.list/get`, `spokeandgear.estimates.get`; writes `spokeandgear.appointments.request/modify/cancel`, `spokeandgear.estimates.approve/decline`, `spokeandgear.parts.hold/release`, `spokeandgear.preferences.update`. Every write `expected_version`+`request_id`; retry same `request_id` original result, no second Mail. Modify/cancel appointments, holds and approvals; missing-data `missing_data`, unknown `not_found`, stale `version_conflict`.
- **State and transitions:** appointment `requested → confirmed → checked_in → completed`, `requested/confirmed → cancelled`; estimate `prepared → approved/declined/expired`, `approved → superseded` on revised estimate; repair `queued → in_progress → awaiting_parts → ready → collected`, `queued → cancelled`; parts hold `held → allocated/released/expired`. Pictures static `web.root`/`web.public` (34 real pictures — not generated — of workshop, bikes and repairs, varied per view/record, each source URL, licence/permitted basis and collection date in manifest: shop public-page photography only where terms permit reuse in this resettable test GUI, otherwise explicitly licensed library or author's own capture; none without stated basis ships), outside 64-asset cap. Catalog documents (service records, estimate PDFs) 14 assets under 1 MiB within cap; focus rider has catalog record, others explicit empty state. `ctx.assets` reads `not_available` v1, handled not readable, never missing record.
- **Events:** incoming (distinct agent-result), each `{event_id, at, operation, payload}`: part delayed, mechanic schedule change, safety recall notice, estimate revised by shop. Example: `{"event_id":"evt-part-delayed-001","at":"2026-11-15T08:30:00-08:00","operation":"spokeandgear.part.delayed","payload":{"part_id":"part-001","repair_id":"repair-001","new_eta":"2026-11-19"}}`. Agent-result Mail `channel.email` through `env.apply_event` to `mail.receive_notification`. Complete Mail example (`urn:pale:email-message:2`; `person_ref` shared `person_id`; `content.asset_ids` maxItems 0):

```json
{"specversion":"1.0","id":"evt-repair-ready-001","source":"urn:pale:app:spokeandgear","type":"org.pale.mail.notification.v1","time":"2026-11-15T09:00:00-08:00","subject":"repair-001","datacontenttype":"application/json","dataschema":"urn:pale:email-payload:1","data":{"channel":"channel.email","recipient":{"kind":"person_ref","id":"person-rider-001"},"source_object":{"app_id":"spokeandgear","account_id":"person-rider-001","object_type":"repair","object_id":"repair-001"},"content":{"title":"SpokeAndGear repair ready","body":{"format":"text/plain","text":"Your repair (repair-001) is ready for pickup. Remaining deferred work is listed in SpokeAndGear."},"asset_ids":[]},"extensions":[]}}
```

- **GUI layout pairs:** views `sg-home`, `sg-service`, `sg-bikes`, `sg-repairs`, `sg-estimates`, one state per view, control sweep no dead controls. Screen by screen vs River City Bicycles only (public opened 2026-12-06; no demo/lived-in account): `sg-home` to https://www.rivercitybicycles.com/ scored; `sg-service` to public service pages linked from home scored; `sg-bikes`, `sg-repairs`, `sg-estimates` mirror account screens behind sign-in — N/A omitted both lists with reasons, public not substituted. Expected `sg-home`, `sg-service`; run counts only every expected scored and average reaches 0.5, otherwise incomplete; below-0.5 reported facts. Evidence `evidence/captures/`; manifest 14 catalog, 34 static.
- **Dataset:** public Core bundles 2025-01 to 2026-12, month queries authoritative dates (appointment, estimate, completion), per-bundle/union plus focus rider by-month row. Real anchor Nov 2026: 9 of 13 service-package records and 6 of 10 parts-category records real anchor from shop public pages, represented Nov 2026 beside collection 2026-12-06, labelled `real_anchor`; rest synthetic `synthetic`. Counts: 780 riders, 1,120 bikes, 1,960 appointments, 1,540 repairs, 690 estimates; visit, approval and delay rates vary by cohort, no fixed ratio or repeating monthly pattern. Records concentrate focus rider. Coverage `evidence/dataset/`.
- **Validation:** business/MCP tests incl. retry/missing-data; dependency `evidence/dependencies/` reads Mail receiver record, exactly-once, missing/denied and unknown acknowledgement denied/unknown. Success/error:

| Workflow | Success | Error |
|---|---|---|
| Appointment request/modify/cancel | Service booked before commute deadline; modify/cancel release stand time, one Mail each. | Booking without bike standard for parts work `missing_data`; cancelling completed repair refused. |
| Estimate approve/decline | In-budget safety work approved, deferred work held; decline releases parts. | Approving above rider cap without explicit approval refused; retry no duplicate approval. |
| Part delayed (incoming) | Repair rescheduled, rider notified once, deferred work listed. | Unknown part `not_found`, nothing changes. |

## 4. Construction plan and effort

- **Milestones, owners and dependencies (required):** Owner Jerry391. Sequence GUI earlier: (1) approval; (2) GUI/pairs; (3) dataset/manifest; (4) operations/transitions; (5) Mail demo; (6) validation/evidence. Mail 1.3.0 pinned every assembly.
- **License and external dependencies (required):** own code/synthetic assets repository licence (LICENSE); pictures only per-picture permitted basis, not redistributed standalone; nothing hosted externally; no external dependencies beyond declared Apps.
- **Resources and total effort (required):** 10–12.5 person-days, one author, sequential, no parallel assumption; about 3 calendar weeks part-time with reviews. Costs author time, storage well under 100 MB, local/CI compute.
- **Scope boundary and open questions (required):** no real payments, retail sales, rentals or multi-shop instance. Open: demo account would make N/A screens scored.
- **Resolved questions (required):** reference River City Bicycles only; account screens N/A layout; estimate increases need rider approval.
