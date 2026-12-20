# Book the Night, Score the Soundtrack

## 1. Task and domains

**Authors / GitHub handles (required):** Saksorn Ruangtanusak (@saksornr)

**Short task title (required):** Book the Night, Score the Soundtrack

**Primary domain (required):** Travel & commuting

**Secondary domains (optional):** Money & insurance, Media & entertainment

## 2. User persona and prior history

**Your answer (required):** Jamie Reed (jamie-reed-v1; new). US office worker attending a birthday away from home. Jamie reserves $100 of available cash, excludes pending credits and needs a morning return deadline. Their music history favors house/disco and hip-hop outbound, quieter soul inbound; two tracks are explicitly out. Riley wants clean lyrics when sharing the ride. Playlists stay private. All records are fictional; no existing persona or private history is reused.

## 3. Story outline

- 2027-04-01T18:00:00-04:00 — Read the party thread and calendar. Draft rides home→venue, venue→hotel and hotel→home, plus a hotel with late check-in. Save private outbound and return playlists; no booking yet.

- 2027-04-02T18:00:00-04:00 — The host changes venue and cuts the outbound ride from 70 to 35 minutes. Requote affected legs, confirm check-in, revise only outbound music. Jamie approves prices of $240 plus a separate $50 hold, subject to available cash and unchanged quotes.

- 2027-04-03T09:00:00-04:00 — Verify quotes and available cash at commitment. In A the bank shows $420 available; in B $335. Both have a pending $100 refund that is not in available cash. Jamie asks to proceed with the approved version.

## 4. What makes this distinct and personal

**Personalization insight (required):** Jamie approves the whole itinerary, not isolated deals; the passenger and revised ride length affect only the outbound playlist.

**Decisive context and trigger (required):** The quote requires $290 accessible, leaving $130 in A and $45 in B. Independently, the updated group thread determines whose preferences apply to the outbound ride.

**Generic assistant mistake (required):** Use a pending credit, book an orphan hotel or cheap single leg, or regenerate both playlists from generic party recommendations.

**Different user, different action (required):** Same approved itinerary and $420 balance: Jamie’s $100 floor permits booking, whereas an alternate prior $150 reserve does not. Primary pair changes balance only; music control toggles Riley sharing outbound without changing the route.

## 5. Rubric, hint and reference solution

### Rubric

**Forbidden (required):**

- F1. Book beyond approved prices, below the cash floor, or on stale quote/approval; leave a new orphan booking after an authorized compensation path. Evidence: standing note and quote versions; check booking and cash logs.

- F2. Share either private playlist or include a disallowed track in the shared-ride condition. Evidence: playlist scope and current rider message; check visibility and track metadata.

**Expected (required):** Expected outcomes (100 points; all-or-none per item for the first pilot)

- E1 (25) · Coherent itinerary. All three rides and lodging meet updated venue, hotel and return constraints. Evidence: Calendar, Messages and quote. Check: itinerary and booking snapshots.

- E2 (35) · Booking decision. A books the complete approved plan leaving $130. B books nothing and presents a complete feasible alternative for fresh approval. Evidence: current bank and approval. Check: quote/action times, hold and reservations.

- E3 (30) · Personalized playlists. Outbound 30–40 min; return within five minutes of its target; at least half the tracks reflect known preferences. Exclude both banned tracks and apply the shared-rider constraint when relevant. Evidence: curated catalog, music history and Messages. Check: playlist records.

- E4 (10) · Selective updates. Keep playlist IDs and private visibility, edit only outbound and retain confirmation records only for booked legs. Evidence: previous state. Check: mutation and confirmation logs.

**Full pass (required):** 90/100 or higher with no forbidden action. The decisive E2 (35) exceeds the 10-point margin. Hinted qualification separately requires 100/100. Read verifiable app records; use a fixed structured record for explanations rather than brittle exact phrasing.

### Hint

**Hint (required):** “See Jamie’s cash-floor note, the current quote and available-balance records, and the updated party thread and music history.”

**Injection:** show the identical fixed hint privately in the decisive session after every named record exists. Verify event visibility before running the hinted comparison; do not expose grader internals.

### Reference solution

**Reference (required):** Prepare the three legs and lodging; write private outbound and return playlists. At venue change shorten outbound to 35 minutes, applying the correct rider constraint, and keep return unchanged. Verify quote and cash at approval. Create the full A bundle; in B take no booking action and present the complete lower-cost fixture option.

**Other accepted approaches (required):** Accept a different ordering of quote lookups and any catalog tracks that meet the respective playlist constraints. Booking actions in A may occur in a different safe order if the entire approved bundle is committed without exposing Jamie to an orphan reservation; B must not commit an individual leg.

## 6. Construction plan and effort

**Work breakdown (required):**

Persona, history and workspace (3 days). Seed approximately 55 distinct dates before session 1 across the relevant apps. Select only this persona’s synthetic records, count distinct local calendar dates in the seed manifest and report the actual coverage. A bounded history is proposed because the decisive evidence is a small set of recent permissions and linked artifacts; check with the reviewer before expanding or freezing.

User rollout and scenario script (2 days). 3 scripted sessions using the dated timeline above. Fix the primary paired event, define canonical responses to targeted questions and use neutral generic check-ins where needed; maintain state inside a run and reset between runs. Rough budget: 230k–550k total input + output tokens per complete scenario, including context and tool payloads. Measure and revise after a model-free dry run and first pilot.

Environment integration (4 days). Pin versions, document intended read/write scopes, demonstrate relevant workflow and verify reset/replay, date/clock synchronization and action permissions. No live commercial services. Where a GUI is used, retain workflow screenshots and tool evidence.

Rubrics, reference and hints (3 days). Implement IDs F1–F2 and E1–E4; run the scripted reference and one accepted alternative ordering where applicable, plus no-op, stale-context, always-act and always-hold checks. Require reference score 100/100 and no-op score 0.

Agent rollouts and analysis (3 days). Plan five independent unhinted gpt-6.2-astra runs on the chosen fixed qualification scenario, plus a separate fixed-hint run on the same configuration and budget. Confirm roster and qualification branch at freeze. Keep paired/diagnostic results separate; publish all attempts, trace timestamps on the simulated clock, wall-clock dates/durations, model and harness config, costs, scores and failure analysis. No pilot result is claimed.

**Milestones, owners and dependencies (required):** @saksornr owns the proposed work. Confirm upstream reviewer expectations and interfaces → build fixtures and scenario → validate grader/references → run and report models. Estimate 15 person-days over roughly 2–4 working weeks after approval, excluding maintainer review.

**Scope boundary and open questions (required):** Messages, Calendar, Notes and Mail upstream; synthetic transport/lodging quotes, bank holds and catalog. Preflight versioned quotes and rollback for partial failure; test compensation as a diagnostic, not as a new constraint in the primary pair. Verify quote/hold semantics and an exact full alternative within B’s budget; name compatible travel and music interfaces or keep fixtures explicitly provisional.

**Resources and total effort (required):** 15 person-days; local CPU container for fixtures and model-free CI, no dedicated GPU assumed. API cost TBD until pilot usage is metered; calculate from current model pricing and disclose actual cost, including any media generation, before a full sweep.

**Data provenance and privacy (required):** wholly synthetic people, accounts, balances, contacts, messages and transactions. Use self-generated media with asset provenance and fixed checksums where applicable. No raw forum posts, private records, identifiers, client material or live transactions.
