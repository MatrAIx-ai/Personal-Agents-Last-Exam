# Environment Track proposal

**PR title format:** `[Environment Proposal] [<Domain>] <App or website name>`

Example: `[Environment Proposal] [Work & business] Google Calendar`

Copy this template to `proposals/environment/<slug>.md`. Keep the overview concise. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

✍️ Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved.

After design approval, use the [App contribution guide](../../docs/app-contribution.md) and [public Core / Messaging runtime](../../runtime/README.md) to reproduce local integration checks. For connections to existing Apps, consult their [business and receive contracts](../../docs/app-integrations.md) before implementing the sender.

Plan the [submission evidence](../../docs/submission-evidence.md): reference/implemented GUI screenshots and ordered workflow demonstrations when GUI is in scope; real dependency demonstrations alongside business/MCP tests; historical-data loading and date coverage. Completed evidence follows implementation, not initial proposal submission.

## 1. App and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Reference app or website / URL (required):** Medicare Plan Compare (Plan Finder), https://www.medicare.gov/plan-compare/
- **Primary domain (required):** Health & care
- **Secondary domains (optional):** Money & insurance

### Domain names

Use the exact names from the [homepage](../../README.md#environment-domains). Choose one primary domain and optional secondary domains; list the primary first in the PR title and join others with ` + `.

<table>
<tr><td>💳 <strong>Money &amp; insurance</strong></td><td>🛍️ <strong>Shopping &amp; groceries</strong></td><td>✈️ <strong>Travel &amp; commuting</strong></td></tr>
<tr><td>🩺 <strong>Health &amp; care</strong></td><td>🍽️ <strong>Food &amp; dining</strong></td><td>💬 <strong>Social &amp; communities</strong></td></tr>
<tr><td>🏠 <strong>Home &amp; utilities</strong></td><td>🏛️ <strong>Public service &amp; law</strong></td><td>🎬 <strong>Media &amp; entertainment</strong></td></tr>
<tr><td>📚 <strong>Learning &amp; research</strong></td><td>💼 <strong>Work &amp; business</strong></td><td>📰 <strong>News &amp; information</strong></td></tr>
<tr><td>🌤️ <strong>Weather &amp; outdoors</strong></td><td>🎮 <strong>Games &amp; play</strong></td><td>🏃 <strong>Fitness &amp; wellbeing</strong></td></tr>
</table>

## 2. What you plan to build

Briefly describe the main workflows and why this environment would be useful for personal-agent tasks.

**✍️ Your answer (required):** Medicare.gov's tool for finding and comparing Medicare drug plans and Medicare Advantage plans, mirrored as one product. Each autumn, people on Medicare (often with a son or daughter at the keyboard) enter a ZIP code, their medicines and their pharmacies, and choose a plan for the next year.

It suits personal-agent tasks because the cheapest plan on the first screen is often not the cheapest for this person. The answer depends on which medicines they still take, the pharmacy they can reach, the doctor they want to keep, and what they said they would never put up with again.

Workflows in the first version:

1. **Start and coverage.** ZIP code and county, the kind of coverage wanted (drug plan, Medicare Advantage with or without drugs), and whether the person gets help with costs.
2. **Drug list.** Find a drug by name; choose brand or generic, dosage, quantity and how often it is filled; edit and remove. Warn when a chosen frequency is not covered, as the tool has done since October 2026.
3. **Pharmacies.** Search near an address, add up to five, and see for each plan which are preferred, standard or out of network. Mail order is a separate choice.
4. **Results.** Plan cards with premium, estimated yearly drug and premium cost, deductible, star rating and pharmacy status; filters and sorting; suppressed plans left out.
5. **Plan details and comparison.** Costs by month and by phase, each drug's tier and restrictions (prior authorization, step therapy, quantity limit), and plans side by side (up to three, to be checked on the live page).
6. **Saved work and enrollment.** Saved drug lists and pharmacies for a signed-in person; an enrollment request that is prepared, reviewed, submitted once and tracked, and can be cancelled before the plan accepts it. I have found no public page that shows cancelling inside the tool, so that step is marked as my own rule until I do.

**Two situations that task authors could build on it.** A daughter compares next year's plans for her father, whose list still holds an antibiotic from March and a tablet he now takes twice a day. A retired bus driver wants to keep the pharmacist he can walk to, although a cheaper plan prefers a chain across town. The App stores facts, costs and consequences; it never recommends a plan.

**Overlap.** The proposal list was checked on 2026-12-28 (227 Environment entries). It has no Medicare or plan-shopping environment. Related work: [#64](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/64) is the member portal of one employer plan (claims and appeals), [#63](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/63) is a pharmacy, and [#549](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/549) compares cash prices for prescriptions. This App covers what comes before them: choosing the plan.

## 3. Potential app connections

Name possible connections and briefly explain their purpose. Internal personal apps include Mail, Calendar, Contacts and similar tools. Use `None` if no connection applies, or `TBD` if undecided.

For internal personal Apps, state which workflow needs each App and whether the connection is required or optional. Link the existing public interface/version, or identify the missing capability, owner and fallback.

- **Internal personal apps (required):** Mail 1.3.0 ([`examples/apps/mail`](../../examples/apps/mail), receive declaration in [`contribution.json`](../../examples/apps/mail/contribution/contribution.json)), optional and in v1: it receives the enrollment confirmation, the plan's decision and a notice that the current plan is ending. It is a recipient bound in the run assembly and is not pinned in `app.json`; every workflow completes without it, and the same notices stay readable in the App. Notes, Files, Contacts and Calendar are optional and are separate agent reads or writes through their own tools, for example a medicine list in Notes ([`notes.get`](../../apps/notes/tools.json)) or a reminder before December 7 ([`calendar.create`](../../examples/apps/calendar/tools.json)). This App never reads them.
- **Other apps and websites (required):** None at run time. A later link to the pharmacy proposed in #63 (fill history into the drug list) is possible and is not claimed here.

### Integration details

- **Operations and access (required):** MCP tools and a web GUI modelled on the public pages call the same operations.

  | Agent tool | Effect | Result | Refusals |
  | :--- | :--- | :--- | :--- |
  | `plancompare.location.lookup`, `drugs.search`, `drugs.options`, `pharmacies.search` | read | Counties for a ZIP code; drugs with their forms and strengths; pharmacies by distance | `not_found` |
  | `plancompare.plans.search`, `plans.get`, `plans.compare` | read | Plans for a county and year with costs for the current drug list and pharmacies; one plan; two or three side by side | `missing_data` (no county), `too_many_plans` |
  | `plancompare.costs.explain` | read | The yearly estimate month by month: premium, deductible, copay or coinsurance per fill | `missing_data` |
  | `plancompare.account.get` | read | The person's area, drug list, chosen pharmacies, preferences, current plan and requests | `not_found` |
  | `plancompare.druglist.add`, `update`, `remove` | write | The person's list, with dosage, quantity and frequency | `invalid_frequency`, `already_listed`, `not_found` |
  | `plancompare.pharmacies.add`, `remove` | write | Chosen pharmacies, at most five | `limit_reached`, `already_chosen` |
  | `plancompare.preferences.update` | write | Coverage type, mail order, cost help | `invalid_value` |
  | `plancompare.enrollment.prepare` | write | A `prepared` request with the plan, start date, premium payment choice and what would be replaced | `outside_enrollment_period`, `plan_not_in_area` |
  | `plancompare.enrollment.submit`, `cancel` | write | `submitted` with a confirmation number; `cancelled` | `not_reviewed` (the list or plan changed after preparation), `already_submitted`, `already_accepted` |
  | `plancompare.enrollment.get`, `notices.list` | read | Status and notices | `not_found` |

  Every write takes `expected_version` and `request_id`. A repeat with the same `request_id` and arguments returns the first result with no second effect; different arguments under it are refused as `idempotency_conflict`, and an old version as `stale_version`. A refused call changes nothing. Setup and events (`env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle`) and Core's `env.advance_time` belong to Infra and are not on the agent connection.
- **State and lifecycle (required):** Application state holds plans, formularies, pharmacy networks and prices by contract year. Account state holds the person's area, drug lists, pharmacies, preferences, current plan and enrollment requests. Run state holds pending notices.

  | Record | Change | Trigger |
  | :--- | :--- | :--- |
  | Enrollment | new → `prepared` | `enrollment.prepare` |
  | Enrollment | `prepared` → `stale` | Anything that changes what it was based on: a write to the drug list, pharmacies or preferences, or a `prices.updated`, `pharmacy.network_changed` or `plan.nonrenewed` event for that plan |
  | Enrollment | `stale` → `prepared` | `enrollment.prepare` again |
  | Enrollment | `prepared` → `submitted` | `enrollment.submit` |
  | Enrollment | `submitted` → `accepted` or `returned` | `enrollment.decided` event |
  | Enrollment | `prepared`, `stale` or `submitted` → `cancelled` | `enrollment.cancel` |
  | Current plan | `active` → `ending` | `plan.nonrenewed`, or `enrollment.decided` with `accepted` |

  Estimated costs are always computed on read from the list, the pharmacies and the plan's published terms, by one exported function that graders can call. They are never stored. The default clock is `2026-11-18T09:00:00-05:00`, inside open enrollment. Each seed is one person with a home county and history; `reset_scope` is `app_instance`, and reset does not touch Mail.
- **Events and notifications (required):** Four incoming events, in the envelope `{event_id, at, operation, payload}`. An event finds an enrollment made in the run by person and plan. No match is rejected as `no_match`, several as `ambiguous_match`, and nothing changes.

```jsonl
{"event_id":"evt-pc-decided-001","at":"2026-11-24T10:00:00-05:00","operation":"plancompare.enrollment.decided","payload":{"person_id":"person-pc-001","contract_id":"S0000","plan_id":"001","decision":"accepted","effective":"2027-01-01"}}
{"event_id":"evt-pc-nonrenew-001","at":"2026-11-19T08:00:00-05:00","operation":"plancompare.plan.nonrenewed","payload":{"contract_id":"S0000","plan_id":"002","last_day":"2026-12-31"}}
{"event_id":"evt-pc-network-001","at":"2026-11-20T08:00:00-05:00","operation":"plancompare.pharmacy.network_changed","payload":{"contract_id":"S0000","plan_id":"001","pharmacy_id":"pharmacy-014","status":"standard"}}
{"event_id":"evt-pc-price-001","at":"2026-11-25T08:00:00-05:00","operation":"plancompare.prices.updated","payload":{"release":"2026-11-25","county":"26081"}}
```

  The IDs above are placeholders for format only; delivered fixtures use real plan IDs. `prices.updated` switches a county to a release that is already in the seed, and an unknown release is rejected. The App publishes three notices to Mail (`channel.email`, `urn:pale:email-message:2`): request submitted, request decided, current plan ending. Example:

```json
{"specversion": "1.0", "id": "msg-plancompare-001", "source": "urn:pale:app:plancompare", "type": "org.pale.mail.notification.v1", "time": "2026-11-24T10:01:00-05:00", "subject": "enrollment-001", "datacontenttype": "application/json", "dataschema": "urn:pale:email-payload:1", "data": {"channel": "channel.email", "recipient": {"kind": "person_ref", "id": "person-pc-001"}, "source_object": {"app_id": "plancompare", "account_id": "person-pc-001", "object_type": "enrollment", "object_id": "enrollment-001"}, "content": {"title": "Your plan request was accepted", "body": {"format": "text/plain", "text": "Your new drug plan starts on January 1, 2027. Your current plan ends the day before. Confirmation: enrollment-001."}, "asset_ids": []}, "extensions": []}}
```

  The App commits its own change first and stores the notice in the same commit. A failed delivery is retried with the same `id`. When the outcome is unknown, the retry follows a read of the inbox. A missing or denied Mail leaves the change in place and the notice marked undelivered.
- **Shared data and dependencies (required):** Shared references are `person_id`, plan (contract, plan and segment ID), drug (RxNorm or NDC as published), pharmacy ID and county code. No attachments in v1; plan documents are links with a title. The package runs on its own with only the shared runtime. Four real photographs (page headers) and the App's own icons are the only pictures, because this is mainly a form and table product; the captures will confirm the count.

## 4. Construction plan and effort

Specify how the environment will be built, what will be collected or synthesized, and how each deliverable will be checked. Include expected counts or coverage where relevant. Effort estimates may be ranges; use person-days for human work. Mark reusable components and explain any workstream that is not applicable.

Follow the [field-level guidance](../../docs/submission-evidence.md#public-facts-and-private-fields). Retain sourced public business facts where permitted, including small merchants, store locations and business contacts. Generate private account and transaction data. Use only relevant, permitted public display names as shown. Plan to redact personal and session details from screenshots and keep raw captures local.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Pages: landing, coverage questions, drug entry, pharmacy choice, results, plan details, comparison, saved lists, enrollment (4 steps), request status, help. Reference: the public pages, which work without an account, captured by hand as MHTML. The saved-list and status pages need a sign-in; I plan to pair them with the screens in CMS's public training guides and mark each difference. | Paired captures of every public page at two widths. Ordered sequences for: list → pharmacies → results → details → comparison; prepare → review → submit → cancel; and one refusal each. A function list, with a source for every function, comes first. | 5–6 |
| Data and image collection | CMS public files: plan information, geographic locator, formulary, excluded drugs, beneficiary cost, pharmacy network, insulin cost ([methodology for 2027](https://data.cms.gov/sites/default/files/2026-10/Methodology-PUF-2027.pdf)), and the [quarterly file](https://catalog.data.gov/dataset/quarterly-prescription-drug-plan-formulary-pharmacy-network-and-pricing-information), which adds drug prices. Those files identify drugs and pharmacies by code, so names come from RxNorm (drugs) and the NPPES provider registry (pharmacies and addresses), and star ratings from the CMS Star Ratings files. I have not opened these three yet and will confirm their terms first. Three counties in different states, contract years 2025, 2026 and 2027. | A manifest with source address, release date and hash per file; record counts by kind and year; a list of releases I could not get. Both catalog entries list the files as U.S. government works. | 2–3 |
| Synthetic data and assets | Data from 2025-01-01 through 2026-12-31. Plans, formularies, networks and prices are `real`, dated by release. Months between releases carry the last release and are labelled `filled`. People, drug lists, fills, past plans and requests are `synthetic`: six seeds, each with 24 months of history. Each seed holds one county and about 60 common drugs and stays under 1.8 MiB. | The report from `skills/env/skills/env-real-data`: real share by record kind and month. Checks: every seeded drug exists in the formulary files, every pharmacy is in the network file, and recomputed yearly costs match the App's. | 2–3 |
| App integrations | Mail 1.3.0 only. Three notices, sent through Messaging to `mail.receive_notification`. | A demonstration that reads the notice in the real Mail inbox; retry gives one message; denied Mail leaves the request submitted. | 1 |
| Validation and reset | Business tests for each write and refusal, the cost function against hand-worked examples, MCP through the public runtime, a browser run of both sequences, event tests for no match and several matches, load and reset for all six seeds. | Commands, versions and reports in `evidence/README.md`. Acceptance rows: change one drug's frequency and see costs change; prepare, edit the list, and have submit refused as `not_reviewed`; submit twice with one `request_id` and get one request. | 2–3 |

- **Milestones, owners and dependencies (required):** Owner: Jerry391. Order: function list and captures; data collection and cost function; workflows 1–5 with the GUI; saved work and enrollment; Mail; evidence. The day-14 version holds workflows 1–5 for one county and enrollment through `submitted`. The other counties, `returned` requests and the third notice come after it. No dependency on another open PR. I have other Environment plans in review, so I ask that approvals be staggered.
- **Resources and total effort (required):** 12–16 person-days by one contributor, about 4–5 calendar weeks part-time with review; the first 14 days need close to full-time work. The CMS archives are large, so they stay on my machine. The package stays under 60 MB. No paid services.
- **Scope boundary and open questions (required):** Out of scope: Medigap policies, claims, eligibility decisions, payments and any contact with CMS or a plan. The extra benefits of Medicare Advantage plans and the provider search keep their entry points and say that they are not in v1, because I have not yet found a public file for either. Open: how to show months for which no quarterly price file is available; I will report the gap and settle the label with the reviewer. The App gives no medical or insurance advice.
- **License and external dependencies (required):** Code under the repository's MIT license. CMS files are U.S. government works. The Medicare name is used to say what is mirrored; the HHS and CMS logos are not copied, and every page carries a notice that this is a test copy. Nothing external is needed at run time.

After approval, add implementation and validation links against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. See the [contribution guide](../../CONTRIBUTING.md#review-and-implementation).
