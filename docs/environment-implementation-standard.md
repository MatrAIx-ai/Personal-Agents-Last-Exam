# Environment implementation and review standard

Use this instruction when planning, building, self-testing or reviewing an Environment App. It covers UI and functional fidelity, realistic data coverage, and independent interactive verification. It supplements [App contribution](app-contribution.md), [Submission evidence](submission-evidence.md), [GUI standard](gui-standard.md), and the [implementation acceptance checklist](review/app-implementation-checklist.md).

## 1. UI and functional fidelity

Inspect the actual reference product named in the approved proposal in a browser before implementing it. Reproduce the reference layout, pages, navigation, typography, states, controls, dialogs, images, maps and data presentation as closely as practical without copying protected branding or assets without permission.

- Preserve the reference-visible links, buttons, tabs, filters, menus, search, sort, pagination, and dialogs on reproduced pages. The simulation should behave like the reference, not just resemble a static screenshot.
- **Implemented workflows:** every required or claimed business workflow must execute end to end against real simulated App state. Include editing, cancellation, notifications, likes or similar interactions and errors when relevant. Verify the result after reload and through the same run's MCP/API when available.
- **Deferred secondary controls:** if a reference-visible control is outside the approved business scope and backend implementation is deferred, retain it and make it clickable with an honest response (e.g. a dismissible "Not available in this simulation" dialog). It must not report false success, mutate state, violate authorization, or be represented as a delivered capability. List each deferred control and limitation. Removing or disabling such controls is not the default solution. A stub never satisfies a required workflow.
- Use relevant, permitted images, icons and maps. Preserve real geographic positions and meaningful map details, markers and interactions. Avoid repeated generic placeholders, fabricated public facts, broken images and empty maps. Document sources and reuse terms; use licensed or independently created assets.
- Compare equivalent reference and implementation screenshots at the same state and viewport. Document inaccessible originals and obtain reviewer agreement on an alternative; never invent a capture. A layout score is evidence, not a substitute for actual interaction and human visual judgment.

## 2. Data coverage and realism

Classify meaningful record kinds as public or private and static, chronological, geographic, or spatiotemporal. Apply the conditional requirements to public factual data relevant to approved workflows. A date field alone does not make static data chronological; private account histories must not be crawled.

| Applicable public data | Minimum real coverage | Evidence |
| --- | --- | --- |
| Static catalogue/reference | Meaningful variation; no artificial time quota | Sources, counts, filters and field coverage |
| Chronological observations (including seasonal/time-dependent information) | At least one year (365 calendar days inclusive) and 300 distinct real represented event dates | Earliest/latest date, distinct dates, monthly/source counts, timezone and reproducible counting rule |
| Location-dependent data with meaningful geographic coverage | Ten standard cities below, at least 50 distinct real points per city | City-by-city counts, stable source IDs, verified locations/coordinates, representative map/search behavior |
| Spatiotemporal data | Both applicable minima: one year and 300 distinct real event dates across the dataset, plus 50 distinct real points in each standard city | Both breakdowns including city-by-date distribution |

### Standard city set

The standard set is fixed to these ten U.S. cities, not a dynamically updated population ranking. For applicable geographic coverage, count at least 50 distinct real points **in each city** (at least 500 total, without double counting). Extra cities may be included but cannot replace a missing standard city without a recorded scope exception.

| City | State | Country |
| --- | --- | --- |
| New York City | New York (NY) | United States |
| Los Angeles | California (CA) | United States |
| Chicago | Illinois (IL) | United States |
| Houston | Texas (TX) | United States |
| Phoenix | Arizona (AZ) | United States |
| Philadelphia | Pennsylvania (PA) | United States |
| San Antonio | Texas (TX) | United States |
| San Diego | California (CA) | United States |
| Dallas | Texas (TX) | United States |
| San Jose | California (CA) | United States |

Multiple observations on one date count once toward distinct dates. For geographic points count distinct source-grounded locations, not repeated snapshots or duplicate records. A mixed record counts only if the relevant date/location/point is unchanged from the source. Synthetic or filled values, collection timestamps, and generated future availability do not count as observed facts. Respect access permissions, privacy, site terms and source licenses.

Retain the existing **2025-01-01 through 2026-12-31** evaluation-data window. Add as much useful realistic synthetic data as needed for diversity and task coverage, preserving seasonal, geographic and relational consistency; do not pad with duplicates or patterned filler. Report real, mixed, filled and synthetic counts separately. If older data cannot be retrieved, real November 2026 data and synthetic completion can support a documented exception but do not establish the real minimum. Private histories remain synthetic and may reference public facts; static or legitimately local-only scope may make an axis inapplicable. Document actual shortfalls and obtain explicit reviewer agreement on exceptions. Do not bypass access controls or copy private account histories.

Deliver a loadable full evaluation dataset (permitted, versioned external data references may be used if applicable). A small smoke seed or local raw collection count alone is not delivered coverage. Demonstrate loading and retrieval through published interfaces. Maintain existing manifests, source links, permissions, labels, hashes, sample evidence and private-field leak scans. These are Environment requirements; the separate Task recommendation of 300 history dates remains unchanged.

## 3. Actual implementation and review checks

Before submission, the implementing human or Agent must start the exact candidate App with its documented Host, open the actual GUI in a browser, and click through reproduced pages and controls. Run business and MCP checks independently. Reproducible browser automation is welcome, but autogenerated replies, static screenshots, test summaries and unsupported claims are not verification.

For core workflows record starting state, action, intermediate/result, errors and reload/persistence. For deferred secondary controls record the real click and honest response. Test navigation, dialogs, forms, filtering, sorting, maps/images and failure paths as applicable. A person should visually inspect reference and candidate side by side; the human reviewer judges fidelity, usefulness, media and actual behavior.

Submit an evidence index pinned to candidate SHA, hosted URL/run instructions, reference URLs or reviewed alternatives, screenshots/recordings, action logs, actual MCP/state receipts, data coverage and known limitations. Do not disclose credentials or private data. Reviewers reproduce representative interactions themselves; do not use automatic Agent-generated replies or approval as substitutes for review. Agents may prepare a report for the human reviewer, not independently post or accept on their behalf.

## 4. Reviewer checklist

Use the [Environment implementation evidence and review template](review/environment-implementation-evidence-template.md), which follows the existing implementation acceptance report format. For each applicable item record **passed / failed / not run / not applicable**, scope, command/browser action, observed result, artifact and gap/owner. An honest deferred button passes only UI affordance, not business functionality.

- [ ] Actual reference and candidate pages compared: controls, layout, states, images and maps.
- [ ] Required/claimed workflows execute end to end; secondary deferred controls respond honestly and are documented. No dead buttons or false success.
- [ ] Record kinds classified; applicable real temporal date span/count reproduced separately from synthetic data.
- [ ] Applicable geographic coverage verified per standard city; distinct real points and representative map/filter behavior checked.
- [ ] Real/synthetic counts, source permissions, provenance, integrity, actual loading and retrieval checked; approved scope exceptions recorded.
- [ ] Contributor opened the exact hosted App and tested actual controls. Reviewer reproduced representative clicks and human visual comparison. Automatic responses alone are not acceptance.

Retain other acceptance requirements (approved scope, privacy, licenses, real state, authorization, dependencies and runtime checks). Agree and record additional work against already-approved scope. This standard supersedes only conflicting UI-control and applicable Environment real-data language from #348, #260, #531 and #633; it does not change Task Track, automated lifecycle commands or merge permissions.
