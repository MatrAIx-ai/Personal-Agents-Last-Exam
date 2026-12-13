# Environment Track proposal

## 1. App and domains

- **Authors / GitHub handles (required):** Wanying Dou (@WdouNU)
- **Reference app or website / URL (required):** Household Pet Care, based on the [Hearthyn Companion HQ live demo](https://hearthyn.app/demo#pets)
- **Primary domain (required):** Health & care
- **Secondary domains (optional):** None

## 2. What you plan to build

**✍️ Your answer (required):** Shiro's dinner is on the family board. Sam served part of it before leaving for work. When another family member takes over, can they see exactly what happened, which bag was used and what still needs checking? Household Pet Care gives a personal agent a shared record of meals, walks, baths and nail trims for each pet. It distinguishes responsibility, an observed action and a later correction.

| Household workflow | What the App must preserve |
| :--- | :--- |
| Hand over a meal | The owner chooses a pet, time, package, planned grams and caregiver. Reassigning the slot keeps all earlier portions. An overdue slot with no report stays unconfirmed. |
| Reconcile reports | Compare the planned and reported packages. Open each portion to see its author, time and amendments. A second account of one serving and two actual servings have different effects on the total. |
| Check the next care date | Record a walk, bath or nail trim. Show the last confirmed occurrence and the next owner-defined review date for each kind of grooming. Changing a bath date leaves nail care and other pets alone. |

**One acceptance example.** The owner planned 80 g for dinner. Sam reports 30 g, then the owner takes over. Saving a stale form that still shows 80 g outstanding must fail. After refreshing, the owner records a separate 50 g serving. The board shows 80 g served. Sam later corrects 30 g to 40 g. It now shows 90 g and flags a 10 g discrepancy for review, retaining both reports. If Sam instead voids the mistaken 30 g entry, only 50 g remain confirmed. These are fictional instructions and observations of food served. The App makes no inference about consumption or what to feed next.

### Related proposals

I checked the [proposal index](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/blob/f183cf136509e8d1ba6456e0152f8fa2898beaeb/proposals/proposal-list.md) and related PRs on December 13, 2026. [Kinthread #85](https://github.com/suraj-ranganath/Personal-Agents-Last-Exam/blob/35764733a107ba2c39b550c8752269b190f4782b/apps/kinthread/tools.json#L2373-L2631) already supports family assignments and reopening chores. [Tasks #131](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/131) covers general to-dos. [Mossbell #514](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/514) handles human medication. The additional operation here is to reconcile several reports against **one pet's meal**, including a package mismatch, a partial handoff and a correction by the previous caregiver. A completed checkbox cannot tell the family which portions to count.

[CloverVet #184](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/184) and [PawChart #452](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/452) cover clinical records and services. [PawStay #250](https://github.com/QYechang/Personal-Agents-Last-Exam/blob/a40b5dc4a887ddbf501549ac16ac9da610a26f7b/apps/pawstay/docs/contract.md#L28-L45) hands instructions to a boarding provider. This App stays inside one household. [Task #205](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/205) remains independent and requires no migration.

## 3. Potential app connections

- **Internal personal apps (required):** None. Care due dates and review flags are local views. No Calendar, Tasks, Contacts, Notes or Messaging access.
- **Other apps and websites (required):** None at runtime. The demo informs the GUI. A local package catalogue and licensed pet portraits support identification.

### Integration details

- **Operations and access (required):** Package `apps/household-pet-care/`. A reviewer uses the [PALE Web Host](../../runtime/web/README.md) with `pale.web` v1. The agent uses stdio MCP. Both share the same run, bound owner and business handlers. Reject supplied actor or role overrides. Proposed tool suffixes under `household-pet-care.` follow.

| Access | Tools | Behavior |
| :--- | :--- | :--- |
| Read | `household.get`, `foods.search` | Bound owner, helpers and pets with grooming intervals. Search by label, filter by species and compare net weights and pack formats side by side. |
| Read | `care.list`, `care.get`, `history.list` | Filter by pet, local day, status and kind. Inspect assignments, totals, review dates and versioned reports. Paginate with a stable time and ID tie-break. |
| Write | `care.plan`, `care.assign`, `care.cancel` | Create a dated slot, transfer responsibility or cancel an open, unreported slot with a reason. |
| Write | `reports.add`, `reports.amend`, `reports.resolve` | Add an observation, correct or void it with a reason, or resolve a flagged pair as distinct or duplicate, identifying the surviving report. |

- **State and lifecycle (required):** Each run binds one account to its owner and a roster of people. One active slot per pet, care kind and planned instant. Keep server-issued slot IDs, dated assignments and an append-only report history. Confirm pet, slot, amount and package before posting a meal. The agent acts only as the owner. Assignment changes take effect at transfer time, never retroactively. Accept late reports from whoever held the slot at `performed_at`. The original reporter may amend their report after handoff. Only the owner plans, cancels, transfers or resolves. Seeded grooming intervals are read-only in v1. Reject unknown members, cross-pet references, future performances, invalid quantities and cancellation with any report history.
  - A report key is unique within a slot. Reject conflicting reuse. New portions must be marked distinct or point to a possible duplicate. For example, Sam submits a second 30 g entry under a new key and flags it as possibly repeating the first. The first counts and the second stays pending. The owner inspects both versions and confirms one surviving entry (30 g) or two distinct portions (60 g). Never merge by amount or time. Only pair live reports in the same slot, one pair per report. An edit invalidates the decision and reopens review if both remain live. A void leaves the survivor. Preserve all versions and reasons.
  - Sum positive integer grams from confirmed portions once each. Flag excess. A package mismatch or unresolved pair also forces review, even if the total matches. Show the underlying reports and suppress any remaining-amount prompt during review. For a matching plan, show unconfirmed, partial or complete. Do not dismiss a genuine discrepancy just to clear a flag. A correction recomputes the slot immediately. Walks and grooming accept one live completion per slot. For each grooming kind add the owner's interval in local calendar days to the latest valid performance. On void, fall back to the previous one or show unknown. Derive one review reminder per pet and kind on read.
  - Require `request_id` and Core `expected_version` (epoch and revision) on owner writes. Also compare the displayed slot revision on every change to an existing slot. Return affected IDs, business revision and Core version. Retry identical requests after lost replies. Changed arguments conflict. On stale state reload and reconfirm with a new ID. Discarding an edit, a denied write or a failed check leaves business state intact. Cancelled slots keep their history and reject further writes.
  - Infra alone loads a validated seed, bindings and clock with `env.load_seed`, advances virtual time with `env.advance_time` and inspects `env.snapshot`. Export trace, audit and snapshot before `env.reset`. Reset this App instance to the loaded baseline, assets and clock with a new epoch. Test isolation across runs and accounts.
- **Events and notifications (required):** One incoming operation, `care.member_action`, through Infra's `env.apply_event({expected_version, event})`. The inner event below uses `event_id` for retries. Tasks schedule helper reports and amendments. Apply the same assignment, authorship and revision rules as the owner path. An amendment names the original report, corrected fields or void action, and reason. Require `performed_at ≤ event.at` and monotonic event time. Roll back state and clock on rejection. Inspect `env.event_status` on uncertain outcomes. No external delivery or automatic wake-up.

```json
{
  "event_id": "sam-dinner-1",
  "at": "2026-11-27T18:07:00-06:00",
  "operation": "care.member_action",
  "payload": {
    "account_id": "home-a", "member_id": "sam",
    "occurrence_id": "shiro-dinner", "expected_revision": 1,
    "action": "serve", "portion_id": "s1", "relation": "distinct",
    "pack_id": "bag-fern", "grams": 30,
    "performed_at": "2026-11-27T18:05:00-06:00"
  }
}
```

For a matching assignment and pack on the 80 g plan, `care.get` must return revision 2, 30 g confirmed and 50 g outstanding. Replaying the event leaves one portion. After transfer and the owner's 50 g entry, Sam's event `sam-dinner-2` at 19:00 uses revision 4 and replaces the action fields with `{"action":"amend","portion_id":"s1","grams":40,"reason":"reading corrected"}`. Revision 5 shows the excess.

- **Shared data and dependencies (required):** Standalone on the [public runtime](../../runtime/README.md) 1.6.0, Core API 1.2.0 and Node.js 18+. Map roster members to binding person IDs. Validate all JSON references within the account. Reference local JPEGs by asset ID, with no remote image fetch, attachment grant or upload.

## 4. Construction plan and effort

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Build pet switcher, care board, plan and completion forms, history, package picker and review details. Reuse the public Host and generated contracts. | Six matched states below, working navigation, error recovery and GUI ↔ MCP read-back. | 3 |
| Data and image collection | Screen 122 package candidates and four licensed pet pictures. Verify labels and rights before freezing the catalogue. | Reproducible filter, source hashes, exclusion log, species counts, credits and offline image checks. | 1.5 |
| Synthetic data and assets | Generate the household and 24 months of selected handoffs from a fixed seed. Keep smoke fixtures separate. | Compare loaded counts with the manifest. Replay amendments and independently recompute totals, dates and assignment intervals. | 1.5 |
| App integrations | Connect owner tools, reviewer GUI and one Infra event to the public runtime. No dependent App. | Demonstrate a helper update during an open form, stale rejection, refresh and successful handoff on the real Host. | 1 |
| Validation and reset | Business tests, MCP sessions, browser journeys, full seed and reset. | Publish commands, exact versions, receipts, failure cases and reports in `evidence/README.md` per [submission guidance](../../docs/submission-evidence.md). | 2 |

### Data, rights and coverage

**Package identity.** I screened the [December 12 Open Prices snapshot](https://huggingface.co/datasets/openfoodfacts/open-prices/tree/d86ea0485ad98b3f620b955f98ebfd29a532ab5b) for [Open Pet Food Facts](https://www.data.gouv.fr/datasets/open-pet-food-facts) records. Of 879 in-window shelf-tag rows, 398 passed duplicate, product-type, barcode, species, label and pack-mass checks. These resolve to 122 candidate food or treat packages (30 dog, 92 cat). In a separate treat identification test, the same label appears on [440 g](https://prices.openfoodfacts.org/api/v1/prices/365485) and [720 g](https://prices.openfoodfacts.org/api/v1/prices/368806) packs. Exercise both search interfaces with these lookalikes, select one for the plan and report the other. Even equal served grams must trigger review. Net pack mass never sets a portion.

The 79 observation dates span 21 months from January 2025 through November 2026. January, April and December 2026 lack qualifying observations. November 2026 alone has 27 sightings of 23 packages. Count each snapshot definition once, undated. Sightings establish package evidence only. No purchases, receipt images, price series or reconstructed historical formulations. Keep raw identifiers local. Preserve species, format and mass, replace brands and names with consistent fictional labels and assign opaque IDs. Mark all retained entries `mixed` with field-level explanations. Use facts only, no product prose or packaging art. Publish filter counts, source-month gaps, selection rules, file hashes and two anonymization scans following [env-real-data](../../skills/env/skills/env-real-data/SKILL.md).

**Private activity.** Cover 2025-01-01 through 2026-12-31 in `America/Chicago`. Model selected shifts when the household shares care. Target three members, four pets, 144 meal slots, 24 walks, 36 grooming slots, 48 transfers, 216 initial reports and 24 amendments or decisions. That is 499 synthetic records across the household and its history, plus up to 122 source-derived definitions. At full retention, 122/122 catalogue entries and 122/621 records overall (19.6%) are source-derived. No real household history is collected. Exclude media, sighting counts, embedded interval settings and derived views. Vary pets, weekdays, late entries, split meals and unreported slots over 72 handoff days, at least two per month. Do not infer gaps in care from missing logs.

Use `2026-12-31T23:59:59-06:00` for full delivery. Generated dates after collection remain synthetic. Assign packs only after a source sighting. For earlier clocks truncate future actions and unseen packages, rebuild projections and verify links. Compare monthly counts and distinct local dates by kind, source and provenance through independent reads after loading. Use a walk at the start of the window, before the first eligible package. Test both period boundaries and daylight-saving changes.

**Portraits.** I verified four distinct Wikimedia Commons JPEG previews locally (405,468 bytes). Each illustrates a fictional profile. [White Shibainu](https://commons.wikimedia.org/wiki/File:White_Shibainu.jpg) by Red Whale, [gray tabby](https://commons.wikimedia.org/wiki/File:Domestic_short-haired_tabby_cat.jpg) by Ghost of a cat and [cream tabby](https://commons.wikimedia.org/wiki/File:Cream_tabby_domestic_short-haired_cat_facing_the_viewer.jpg) by EdSheeranTheCat use [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). [Black Labrador](https://commons.wikimedia.org/wiki/File:2014_Black_Labrador_head.jpg) by Kreuzschnabel/Wikimedia Commons uses [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Retain titles, authors, source revisions, license links, change notices and hashes in the asset manifest with visible credits. Test decode, alt text, broken links and correct pet binding after reset.

### GUI and verification

On December 13 I used [Hearthyn's temporary demo household](https://hearthyn.app/demo#pets) to add a planned feeding, edit its completion date and status, expand completed care and switch to a cat's nail-trim record. Reproduce its pet navigation, care groups, counts and forms with original branding. Capture six separate pairs at 1440 × 1000.

| Original business state | Corresponding reviewer view and check |
| :--- | :--- |
| Selected dog in Companions | Pet header and counts before editing |
| Add care → Feeding | New meal with pet, type and due date |
| Saved planned feeding | Pending row and incremented planned count |
| Edit care record → Completed | Completion status and actual date before saving |
| Expanded Completed care | Saved item in history and updated counts |
| Other pet's grooming detail | Cat's own due date and blank completion, unchanged by the dog edit |

Record source URL, capture date, browser, viewport, zone, demo state, Host version, App commit, run, synthetic account and full seed. Run [gui-layout-compare](../../skills/env/skills/gui-layout-compare/SKILL.md) under `apps/household-pet-care/evidence/layout/`. Require every expected pair scored and mean ≥0.50. Keep failed captures and the HTML report. Explain differences and document reviewer-approved exceptions. Package selection, shared portions and dispute resolution are extensions. Agree separate unscored interaction evidence for these additions at design review, since the demo lacks a matching screen.

For each flow show ordered start, action, result and recovery captures with browser steps, MCP reads, IDs and persisted versions. Verify GUI writes through MCP and the reverse after reload. Check back, forward, direct routes, all controls and console errors. Run `npm run app:verify -- --app apps/household-pet-care` with a separate Agent and Infra connection. Check that the page and agent cannot use Infra operations. Test competing assignments, identical retries versus genuine second servings, wrong packages, unauthorized changes, voiding the latest bath across a time change, independent nail dates and unchanged sibling pets. Rebuild and replay after reset.

- **Milestones, owners and dependencies (required):** Wanying Dou owns all streams. After first approval, freeze sources and contracts on days 1–3, build the handlers and GUI on days 4–8 and submit a runnable v1 with fixtures, reset, tests and reproduction steps by day 11. Allow through day 14 for evidence checks and fixes. The [14 calendar days](../../CONTRIBUTING.md#review-and-implementation) start at first approval. No dependency on the related PRs above.
- **Resources and total effort (required):** 9 person-days on a CPU laptop with Python, PyArrow, Node 18/22, Playwright and Chrome. Reuse the cached export. Allow 2 GB additional scratch space, no paid services or GPU. Measure the complete serialized seed request under 2 MiB and decoded assets under 1 MiB.
- **Scope boundary and open questions (required):** Please confirm the household reconciliation boundary, the public package versus private activity split and the GUI extension checks before implementation. Exclude clinical decisions, dosing, insurance, boarding, shopping, automatic feeders and outbound reminders. Bring material changes back for design review in this PR.
- **License and external dependencies (required):** MIT for original code and synthetic records. Credit Open Prices and Open Pet Food Facts contributors and distribute the adapted machine-readable catalogue separately under [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Preserve each photo's license and share-alike terms. Use authorized reference captures for comparison only. No hosted component or live service required.
