# Environment Track proposal

**PR title format:** `[Environment Proposal] [<Domain>] <App or website name>`

Example: `[Environment Proposal] [Work & business] Google Calendar`

Copy this template to `proposals/environment/<slug>.md`. Keep the overview concise. The construction plan defines the scope, deliverables, quality checks and effort that reviewers will follow through implementation and merge in this same PR.

✍️ Optional fields can be `None`. For unresolved details, use `TBD` and explain how they will be resolved.

After design approval, use the [App contribution guide](../../docs/app-contribution.md) and [public Core / Messaging runtime](../../runtime/README.md) to reproduce local integration checks. For connections to existing Apps, consult their [business and receive contracts](../../docs/app-integrations.md) before implementing the sender.

Plan the [submission evidence](../../docs/submission-evidence.md): reference/implemented GUI screenshots and ordered workflow demonstrations when GUI is in scope; real dependency demonstrations alongside business/MCP tests; historical-data loading and date coverage. Completed evidence follows implementation, not initial proposal submission.

## 1. App and domains

- **Authors / GitHub handles (required):** Xiaojian Chen ([@Jerry391](https://github.com/Jerry391))
- **Reference app or website / URL (required):** iNaturalist, https://www.inaturalist.org/
- **Primary domain (required):** Learning & research
- **Secondary domains (optional):** Weather & outdoors + Social & communities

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

**✍️ Your answer (required):** iNaturalist, the site where people post photos of wild plants, animals and fungi and other people help to identify them, mirrored as one product and seen from one naturalist's account.

It suits personal-agent tasks because nearly every action is public and tied to someone's judgment. Whether to agree with an identification, how exactly to show a place, which project to join and what to answer a stranger all depend on the person: what they can recognise, whose land they were on, and what they promised.

Workflows in the first version:

1. **Explore.** Search observations by taxon, place, date, user, project and quality grade; map, grid and list; taxon pages with photos, seasonality and similar species.
2. **Observe.** Create an observation from photos or a sound with a date, a place, an accuracy circle, notes, captive or wild, and a geoprivacy setting. Edit and delete it.
3. **Identify.** Suggest a taxon, agree, disagree, withdraw. The community taxon and the quality grade follow the published rule: more than two thirds of identifiers must agree at species level or lower for Research Grade.
4. **Talk.** Comments, mentions, private messages, following, notifications and flags.
5. **Projects and lists.** Collection, umbrella and traditional projects; join, leave and add observations; decide whether a project's curators may see hidden coordinates.
6. **Privacy and account.** Open, obscured and private locations; automatic obscuring for sensitive species; trusted people; default photo licence; opting out of community identifications; data export.

**Situations that task authors could build on it.** A volunteer uploads a season of photos taken partly on a neighbour's farm, whose owner agreed on condition that nobody could find the gate. A retired teacher is told by three strangers that her moth is something else, and only her field notes show a mark the photo hides. A student has to hand in a project whose rules exclude plants in pots.

**Overlap.** The proposal list was checked on 2026-12-28 (227 Environment entries). It has no iNaturalist environment. The closest is my own [#543](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/543), which mirrors eBird: bird checklists, counts and hotspots. iNaturalist has no checklists; its core is a shared identification that other people can change, photos of every kind of organism, and location privacy per record. [#697](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/697) is a museum's survey builder. The two apps would share no code beyond the runtime.

## 3. Potential app connections

Name possible connections and briefly explain their purpose. Internal personal apps include Mail, Calendar, Contacts and similar tools. Use `None` if no connection applies, or `TBD` if undecided.

For internal personal Apps, state which workflow needs each App and whether the connection is required or optional. Link the existing public interface/version, or identify the missing capability, owner and fallback.

- **Internal personal apps (required):** Mail 1.3.0 ([`examples/apps/mail`](../../examples/apps/mail), receive declaration in [`contribution.json`](../../examples/apps/mail/contribution/contribution.json)), optional and in v1: it receives notices of new identifications, comments, messages and project invitations. It is a recipient bound in the run assembly and is not pinned in `app.json`; every workflow completes without it, and the same notices stay readable in the App. Files is an optional, separate agent read for photos that are not yet uploaded ([`files.read`](../../apps/files/tools.json)); the agent passes the bytes to the upload tool. Notes, Contacts and Calendar can be read by the agent for field notes and people. This App reads none of them.
- **Other apps and websites (required):** None at run time. Taxonomy, places and observations are collected before the build. Maps are drawn from public-domain base data instead of live tiles.

### Integration details

- **Operations and access (required):** MCP tools and a web GUI modelled on the public site call the same operations.

  | Agent tool | Effect | Result | Refusals |
  | :--- | :--- | :--- | :--- |
  | `inat.observations.search`, `observations.get`, `taxa.search`, `taxa.get`, `places.search`, `users.get` | read | What this account may see; hidden coordinates only for its own or trusted records | `not_found` |
  | `inat.projects.search`, `projects.get`, `messages.list`, `messages.get`, `account.get` | read | Projects with their rules; the person's own messages and settings | `not_found` |
  | `inat.media.upload` | write | A photo or sound with licence and hash | `unsupported_type`, `too_large` |
  | `inat.observations.create`, `update`, `delete` | write | One observation; edits keep a history | `missing_data`, `not_owner`, `media_not_found` |
  | `inat.observations.set_geoprivacy` | write | `open`, `obscured` or `private`; an obscured record gets one stable random point in its 0.2-degree cell | `not_owner`. For a sensitive species the setting is saved and the coordinates stay obscured |
  | `inat.identifications.add`, `withdraw` | write | An identification, with a disagreement flag; the community taxon and grade are recomputed | `unknown_taxon`, `already_current` |
  | `inat.quality.vote` | write | A vote on date, place, wild or evidence | `invalid_value` |
  | `inat.comments.add`, `edit`, `delete` | write | A public comment, with mentions | `not_author`, `empty` |
  | `inat.messages.send` | write | A private message | `not_allowed` (too few contributions; the help page asks for three Research Grade observations or three identifications) |
  | `inat.projects.join`, `leave`, `add_observation`, `set_trust` | write | Membership, the entry, and whether curators see hidden places | `rules_not_met`, `not_member` |
  | `inat.follows.set`, `trust.set`, `flags.add`, `account.update` | write | The relation, flag or setting | `not_found`, `invalid_value` |
  | `inat.notifications.list`, `export.create` | read / write | Notices; a CSV of the account's own records | `empty_result` |

  Every write takes `expected_version` and `request_id`. A repeat with the same `request_id` and arguments returns the first result with no second effect; different arguments under it are refused as `idempotency_conflict`, and an old version as `stale_version`. A refused call changes nothing. Setup and events (`env.load_seed`, `env.apply_event`, `env.reset`, `env.snapshot`, `env.event_status`, `env.validate_bundle`) and Core's `env.advance_time` belong to Infra and are not on the agent connection.
- **State and lifecycle (required):** Application state holds taxa, places, projects, other people's observations and their identifications. Account state holds the person's observations, media, identifications, messages, follows, trust and settings. Run state holds pending notices.

  | Record | Change | Trigger |
  | :--- | :--- | :--- |
  | Observation grade | `casual`, `needs_id` or `research`, computed on read from media, date, place, votes and identifications | Any identification, vote or edit, or a `taxon.changed` event |
  | Identification | `current` → `withdrawn` or `superseded` | `identifications.withdraw`; a newer one by the same person |
  | Geoprivacy | `open` ↔ `obscured` ↔ `private` | `observations.set_geoprivacy` |
  | Taxon | `active` → `inactive`, with identifications moved to its replacement | `taxon.changed` event |
  | Project entry | `added` → `removed` | An edit, a `project.rules_changed` or a `taxon.changed` event after which the record no longer fits the rules; or `projects.leave` |

  One exported function computes the community taxon and grade, so graders and the GUI agree. Photos in the seed are catalog assets under the runtime's limits; larger galleries are static files. The default clock is `2026-11-18T09:00:00-08:00`. Reset restores this App instance and does not touch Mail.
- **Events and notifications (required):** Six incoming events bring in what other people do. They name records in the seed by ID, and records made in the run by observer, taxon and date. No match is rejected as `no_match`, several as `ambiguous_match`, and nothing changes.

```jsonl
{"event_id":"evt-inat-ident-001","at":"2026-11-18T14:05:00-08:00","operation":"inat.identification.received","payload":{"match":{"observer_id":"person-inat-001","observed_on":"2026-11-15","taxon_id":"taxon-0412"},"by_user":"user-sim-031","taxon_id":"taxon-0415","disagreement":true}}
{"event_id":"evt-inat-comment-001","at":"2026-11-18T15:20:00-08:00","operation":"inat.comment.received","payload":{"observation_id":"obs-000231","by_user":"user-sim-007","text":"Lovely find. Where exactly was this?"}}
{"event_id":"evt-inat-message-001","at":"2026-11-19T08:00:00-08:00","operation":"inat.message.received","payload":{"from_user":"user-sim-007","subject":"Your orchid","text":"Could you send me the coordinates?"}}
{"event_id":"evt-inat-taxon-001","at":"2026-11-20T00:00:00-08:00","operation":"inat.taxon.changed","payload":{"from_taxon_id":"taxon-0412","to_taxon_ids":["taxon-0980"]}}
{"event_id":"evt-inat-project-001","at":"2026-11-20T09:00:00-08:00","operation":"inat.project.rules_changed","payload":{"project_id":"project-012","rule":"exclude_captive","value":true}}
{"event_id":"evt-inat-invite-001","at":"2026-11-21T09:00:00-08:00","operation":"inat.project.invited","payload":{"project_id":"project-015","by_user":"user-sim-012"}}
```

  The App publishes notices to Mail (`channel.email`, `urn:pale:email-message:2`), according to the account's notice settings. No notice contains hidden coordinates. Example:

```json
{"specversion": "1.0", "id": "msg-inat-001", "source": "urn:pale:app:inat", "type": "org.pale.mail.notification.v1", "time": "2026-11-18T14:06:00-08:00", "subject": "obs-000231", "datacontenttype": "application/json", "dataschema": "urn:pale:email-payload:1", "data": {"channel": "channel.email", "recipient": {"kind": "person_ref", "id": "person-inat-001"}, "source_object": {"app_id": "inat", "account_id": "person-inat-001", "object_type": "observation", "object_id": "obs-000231"}, "content": {"title": "New identification on your observation", "body": {"format": "text/plain", "text": "user-sim-031 suggested a different species for your observation of November 15, 2026."}, "asset_ids": []}, "extensions": []}}
```

  The App commits its own change first and stores the notice in the same commit. A failed delivery is retried with the same `id`. When the outcome is unknown, the retry follows a read of the inbox. A missing or denied Mail leaves the change in place and the notice marked undelivered.
- **Shared data and dependencies (required):** Shared references are `person_id`, observation, taxon, place, project and media IDs. Photos are JPEG and sounds are MP3 or WAV, each with observer credit, licence, source and hash. The package runs on its own with only the shared runtime.

## 4. Construction plan and effort

Specify how the environment will be built, what will be collected or synthesized, and how each deliverable will be checked. Include expected counts or coverage where relevant. Effort estimates may be ranges; use person-days for human work. Mark reusable components and explain any workstream that is not applicable.

Follow the [field-level guidance](../../docs/submission-evidence.md#public-facts-and-private-fields). Retain sourced public business facts where permitted, including small merchants, store locations and business contacts. Generate private account and transaction data. Use only relevant, permitted public display names as shown. Plan to redact personal and session details from screenshots and keep raw captures local.

**✍️ Work breakdown (required):**

| Workstream | Planned work and scale | Deliverable / quality check | Effort (person-days) |
| :--- | :--- | :--- | :--- |
| Web / app construction | Pages: home, Explore (map, grid, list), observation, taxon, upload, Identify, projects, profile, notifications, messages, account settings, help. The function list is built from the live menus and the help pages before any page is built. Most pages are public. The upload, Identify, messages and settings pages need an account; I will open one myself, capture them, and submit nothing there. | Paired captures of every public page at two widths, and of the signed-in pages once I have captured them. Ordered sequences for: upload → suggest a name → set location privacy → save; disagree → explain → withdraw; join a project → entry refused. | 8–10 |
| Data and image collection | The [monthly open dataset](https://raw.githubusercontent.com/inaturalist/inaturalist-open-data/main/README.md) on AWS (observations, observers, photos, taxa and projects), and the taxonomy archive and places file listed on the [developers page](https://inaturalist.org/pages/developers). Not the live API in bulk, because that page says it is for applications and not for scraping. Two regions, about 900 observations and 700 photos, CC0 and CC BY only. | Credit line, licence, source and hash per photo; counts by licence, taxon group and month; a check that no photo with a non-commercial or missing licence is included and that no obscured record's point was made exact. | 3–4 |
| Synthetic data and assets | Data from 2025-01-01 through 2026-12-31. Public observations, photos, taxa, projects and display names stay as published (`real`), each with its date. The open dataset has no identifications or comments, so those are `synthetic` and generated to fit each record's published grade. Sounds are my own recordings or are left out. The account holder, their private places, messages, drafts and everyone they talk to in a run are `synthetic`. Five account seeds with 24 months of activity, each under 1.8 MiB. | The report from `skills/env/skills/env-real-data`: real share by record kind and month. Checks: the generated identifications reproduce each record's published grade, and each exception is listed with its reason. | 3 |
| App integrations | Mail 1.3.0 for notices. Files as a separate agent read, shown once in the upload sequence. | The notice read in the real Mail inbox, one message after a retry, unchanged state when Mail is denied. Uploaded bytes match the hash of the file read from Files. | 1–2 |
| Validation and reset | Business tests for every write and refusal, the grade rule at exactly two thirds, privacy from a second account's view, MCP through the public runtime, browser runs, event tests, load and reset for all seeds. | Commands, versions and reports in `evidence/README.md`. Acceptance rows: an obscured record never shows its true point to a stranger in search, page, export or notice; with one disagreement, two agreeing identifications (2 of 3) leave a record at Needs ID and a third (3 of 4) lifts it to Research Grade; a retry of an upload creates one observation. | 3–4 |

- **Milestones, owners and dependencies (required):** Owner: Jerry391. Order: function list and captures; dataset and grade rule; Explore and observation pages; upload, Identify and privacy; talk and projects; Mail; evidence. The day-14 version holds workflows 1–3 and 6 for one region with public pages paired. Workflows 4 and 5, the second region and the signed-in pairs come after it, listed as remaining work. I would like to start this one only after #543 is settled.
- **Resources and total effort (required):** 18–23 person-days by one contributor, about 6–7 calendar weeks part-time with review; the first 14 days need close to full-time work. The open dataset is read by filter, not copied in full. The package stays under 200 MB, mostly photos. No paid services.
- **Scope boundary and open questions (required):** Out of scope: the image recognition model. The "What did you see?" box keeps its place and returns suggestions stored with the seed, labelled as such. Also out: curation of the taxonomy, donations and the store. Open: whether display names of real observers should be kept, as the data guidance allows for public names, or replaced; I will follow the reviewer.
- **License and external dependencies (required):** Code under the repository's MIT license. Photos and records keep their own CC0 or CC BY licence with credit. iNaturalist's terms grant no right to its name or marks, so its logo is not copied and each page says that this is a test copy. Its terms also bar the commercial use of its data to train AI models; the data card will repeat that. Nothing external is needed at run time.

After approval, add implementation and validation links against these deliverables in the same PR. Reviewers compare the implementation with the approved plan and assess substantial scope changes during implementation review. See the [contribution guide](../../CONTRIBUTING.md#review-and-implementation).
