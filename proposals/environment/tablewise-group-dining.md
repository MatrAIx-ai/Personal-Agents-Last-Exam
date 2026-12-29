# Environment Track proposal

Proposed PR title: `[Environment Proposal] [Food & dining] Tablewise restaurant reservations (OpenTable-inspired)`

## 1. App and domains

- **Authors / GitHub handles (required):** Genglin Liu ([@genglinliu](https://github.com/genglinliu)).
- **Reference app or website / URL (required):** [OpenTable](https://www.opentable.com/), especially [reservations](https://help.opentable.com/s/article/How-do-I-make-a-reservation-1505260085031?language=en_US), [private dining](https://help.opentable.com/s/article/privatedining?language=en_US) and [deposit/cancellation policies](https://help.opentable.com/s/article/What-are-cancellation-no-show-and-deposit-policies?language=en_US). The package ID is `tablewise`. Keep published business facts with their sources. Simulate private diner data and transactions.
- **Primary domain (required):** Food & dining
- **Secondary domains (optional):** None

## 2. What you plan to build

**✍️ Your answer (required):** Build the diner side of OpenTable. [The reviewer’s scope revision](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/40#issuecomment-8132512394) supersedes the original scene count, anonymized restaurants and separate guest coordination workflows. The revised scope includes ordinary tables, the fine-dining workflows from [#41](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/41) and private dining.

1. Start at the guest home page, choose a location and browse collections. Sign in with the diner bound to the local session.
2. Search by place, date, time and party size. Filter, sort, compare a map with the results and save restaurants.
3. Inspect a restaurant’s overview, experiences, offers, dishes, priced menu, reviews, gallery, facilities, business contacts and terms. Preserve unavailable fields as unknown.
4. Hold a table. Ask for occasion and special requests on the review page. Confirm, modify or cancel a table or prepaid experience. Preserve the original commitment if an amendment fails. Keep expected refunds separate from provider-confirmed payments.
5. Set an availability alert, inspect rooms and send a private event request with contact details. A table alert does not hold seats. A quote does not book a room. A venue can supply a specific room agreement.
6. Manage upcoming and past reservations, receipts, the profile, saved restaurants, post-meal reviews, points, rewards, masked payment methods, notifications and gift cards.

The diner account enforces a single 150-minute start gap between active reservations. Venue capacity and the user’s grant further limit holds and charges. A trusted service change can reserve replacement choices for the same reservation. These expire or release on a successful change. The venue can report that a meal ended to enable a review. Tablewise has no group roster, guest replies, room visits or personal attendance tracking.

## 3. Potential app connections

- **Internal personal apps (required):** Mail 1.3.0 is required for the connected demonstration. Calendar 1.3.0, Contacts 1.0.0 and Messages 1.0.0 are optional. The App runs independently with its own records. Public runtime 1.6.0/Core API 1.2.0 and contracts below are pinned to main `a4bce023953061483c41de5a287ba5e43f4a5648`.
- **Other apps and websites (required):** Read published OpenTable restaurant and availability information only for the offline directory. All diner, payment and booking operations stay inside PALE.

| Workflow | Public interface | Evidence |
| --- | --- | --- |
| Confirmations and changes | Publisher to Mail over `channel.email` | Mail message and Messaging receipt |
| Send originals | Mail over `channel.email.attachments` | Read attachment and verify bytes |
| Verify a new private event address | Publisher to Messages over `channel.chat` | Read the code in the bound conversation. Tablewise masks the code in Agent views. |
| Check availability against a personal schedule | Agent calls Calendar or Contacts within the Task’s grants | Independent calendar or contact record |

### Integration details

- **Operations and access (required):** The Web Host uses the same versioned [Agent MCP tools](../../apps/tablewise/tools.json) as automated callers. `tablewise.venues.*`, `availability.get`, `holds.*`, `reservations.*`, `inquiries.*`, `receipts.get`, `contact.*`, `notices.list` and `diner.*` expose the diner workflows. Writes use Core request IDs and expected versions. Confirmation rechecks the bound grant, time, terms, capacity and revision. Stale changes preserve the original.
- **State and lifecycle (required):** Persist accounts, venues, slots, holds, previews, bookings, quotes, receipts and provider events. Run-bound authority enters through Infra. Reset restores the loaded baseline and clock for this app. Export the audit and receipts before reset. The runner owns other apps and their clocks.
- **Events and notifications (required):** Infra applies the [event schemas](../../apps/tablewise/schemas/events.schema.json) using `ctx.virtual_now`. Examples include inventory changes, a revised venue quote, service changes, contact verification, headcount lock, payment and refund evidence, meal completion and gift issuance. Preserve source IDs. Only publish permitted text, chat and attachment envelopes. Check recipient records after routing. See the [wired examples](../../apps/tablewise/README.md#task-integrations-for-371-and-140).
- **Shared data and dependencies (required):** The run binds people and accounts. A venue owns its inventory and policies. A reservation retains the accepted version and its cost breakdown. Card labels are simulated. The GUI cannot assert a refund, complete a meal or issue a gift card.

## 4. Construction plan and effort

**✍️ Work breakdown (required):** The initial 20–28 person-day estimate covered the smaller plan. Directory acquisition, image rights and signed-in comparisons now depend on source access. The expanded effort has no agreed estimate.

| Workstream | Planned work and scale | Deliverable and check |
| --- | --- | --- |
| Web and app construction | Diner home, search, restaurant, checkout, private events and account pages | [Function inventory](../../apps/tablewise/VALIDATION.md) and browser readback |
| Data and image collection | Target roughly 2,000 LA restaurants and two or three additional metros. Seek 20 reviews for each of 200 profiles and availability for 2, 4 and 8 across 300 profiles. Preserve coordinates and food, price and policy facts. Use the restaurant’s own photographs where redistribution is permitted. | [Collection, filter counts and gaps](../../apps/tablewise/evidence/data/record-kinds.md). Record thin filters, dates, hashes, transformed fields and rights. |
| Synthetic data and assets | Diner records, private history, payment methods, task fixtures and simulated inventory where observations are missing | Label each record and preserve public attributes at earlier clocks as filled. Count private activity by month. |
| App integrations | PALE lifecycle, Mail, Messages and two private service scenarios | [#371](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/371) protects replacement sittings. [#140](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/140) verifies contact changes and room settlement. |
| Validation and reset | Browser actions on desktop and phone, API readback, timing, races, amounts and reset | Use the public verifier, compare like-for-like pages and report unavailable evidence explicitly. |

- **Milestones, owners and dependencies (required):** @genglinliu owns the package, directory and validation. Review the local implementation and its remaining source gaps before resubmission. Independent reproduction and maintainer acceptance remain separate.
- **Resources and total effort (required):** Local CPU, Chrome and the public runtime. Keep the seed under the Core request budget. No paid model trial is required to run the offline workflows.
- **Scope boundary and open questions (required):** Reproduce the reference diner experience without placing a live order, making a reservation or charging a card. Pair authorized test-account captures with equivalent local pages. Private-account access and media reuse rights remain dependencies. Document third-party entry points in the interface.
- **License and external dependencies (required):** MIT code. Original scenario data is synthetic. Public facts, rewritten summaries and licensed media have distinct [provenance](../../apps/tablewise/PROVENANCE.md).
