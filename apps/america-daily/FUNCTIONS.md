# America Daily functions (dated-slice v1)

All functions are MCP tools on the Agent connection (`service.cjs --role agent`). The web pages use the same
tools through the shared Web Host; there is no other business API. 26 of 38 declared tools are implemented.
The other 12 are declared in the approved proposal but not built in this slice: they stay in `tools.json` with a
description that starts with `NOT IMPLEMENTED`, and every call returns `status: not_implemented` without
changing anything.

**Names.** The proposal names tools `ad.*`. The runtime on this branch requires every tool name to start with the
App ID (`runtime/core/registry.cjs`), so each `ad.X` is registered as `america-daily.X`. The mapping is one to
one; no tool was renamed otherwise. Event types keep their `ad.*` names (no such rule applies to events).

**Writes** require `expected_version` (the version from the last read) and `request_id`. A stale version is
refused with `stale_version`; repeating a request_id with the same arguments returns the first receipt with
`duplicate: true`; reusing it with other arguments is `idempotency_conflict`. Business refusals (for example
`already_saved`, `payment_declined`, `invalid_state`) change nothing.

**Time.** Every read is evaluated at the run's virtual now (see `SPEC.md`). Records published later are reported
as `not_found`, exactly like unknown IDs.

| Tool | Proposal name | Effect | Status | Inputs (`?` optional) | What it does |
| --- | --- | --- | --- | --- | --- |
| `america-daily.sections.list` | `ad.sections.list` | read | implemented | none | List the sections with how many records are published at virtual now and when each front was captured. |
| `america-daily.front.get` | `ad.front.get` | read | implemented | `section_id`?, `limit`? | Home page or a section front: the captured front placements (with capture time) and the latest records published by virtual now. |
| `america-daily.articles.search` | `ad.articles.search` | read | implemented | `query`?, `section`?, `kind`?, `topic_id`?, `from`?, `to`?, `limit`?, `offset`? | Search published records by words in the headline, label, byline and available body text; filter by section, kind, topic and publish date (ET). Newest first. |
| `america-daily.articles.get` | `ad.articles.get` | read | implemented | `article_id` | One published record. The body is returned only for a captured version in effect at virtual now; otherwise body_status is unavailable with the reason. Correction notes appear only with the version that carries them. Does not record history. |
| `america-daily.videos.list` | `ad.videos.list` | read | implemented | `limit`?, `offset`? | Published video records (headline and URL only; no video was fetched). |
| `america-daily.videos.get` | `ad.videos.get` | read | implemented | `video_id` | One published video record (headline and URL only). |
| `america-daily.live.get` | `ad.live.get` | read | not implemented | none | No live-update pages were captured in this slice. |
| `america-daily.puzzles.list` | `ad.puzzles.list` | read | not implemented | none | The puzzles catalog was not captured in this slice. |
| `america-daily.puzzles.get` | `ad.puzzles.get` | read | not implemented | none | The puzzles catalog was not captured in this slice. |
| `america-daily.account.get` | `ad.account.get` | read | implemented | none | The active reader: profile, preferences, counts, subscription summary and simulated payment method label. |
| `america-daily.history.list` | `ad.history.list` | read | implemented | `limit`? | Reading history, newest first. |
| `america-daily.saved.list` | `ad.saved.list` | read | implemented | none | Saved articles. |
| `america-daily.shares.list` | `ad.shares.list` | read | not implemented | none | Sharing needs contact binding that this slice does not provide. |
| `america-daily.topics.list` | `ad.topics.list` | read | implemented | `query`?, `followed_only`? | Topics (section labels shown on captured fronts) with published counts and whether the reader follows each. |
| `america-daily.alerts.list` | `ad.alerts.list` | read | implemented | none | Account alerts (renewal reminders in this slice), newest first. |
| `america-daily.newsletters.list` | `ad.newsletters.list` | read | not implemented | none | The newsletter catalog was not captured in this slice. |
| `america-daily.newsletters.issues` | `ad.newsletters.issues` | read | not implemented | none | The newsletter catalog was not captured in this slice. |
| `america-daily.subscription.get` | `ad.subscription.get` | read | implemented | none | The subscription with its status at virtual now (renewal_pending and expired are derived from time, never stored). |
| `america-daily.subscription.plans` | `ad.subscription.plans` | read | implemented | none | The three plans and key terms recorded on Dec 6, 2026. |
| `america-daily.subscription.cancel_preview` | `ad.subscription.cancel_preview` | read | implemented | none | What cancelling now would mean: effective end date, refund under the recorded terms, retention offers (none captured). |
| `america-daily.billing.list` | `ad.billing.list` | read | implemented | none | Billing history (simulated payments), newest first. |
| `america-daily.history.record` | `ad.history.record` | write | implemented | `article_id` | Record that the reader opened a published article at virtual now. Reading an article never records history by itself. |
| `america-daily.saved.add` | `ad.saved.add` | write | implemented | `article_id` | Save a published article. |
| `america-daily.saved.remove` | `ad.saved.remove` | write | implemented | `article_id` | Remove a saved article. |
| `america-daily.shares.create` | `ad.shares.create` | write | not implemented | none | Sharing needs contact binding that this slice does not provide. |
| `america-daily.topics.follow` | `ad.topics.follow` | write | implemented | `topic_id` | Follow a topic. |
| `america-daily.topics.unfollow` | `ad.topics.unfollow` | write | implemented | `topic_id` | Stop following a topic. |
| `america-daily.newsletters.subscribe` | `ad.newsletters.subscribe` | write | not implemented | none | The newsletter catalog was not captured in this slice. |
| `america-daily.newsletters.unsubscribe` | `ad.newsletters.unsubscribe` | write | not implemented | none | The newsletter catalog was not captured in this slice. |
| `america-daily.preferences.update` | `ad.preferences.update` | write | implemented | `patch` | Update reader preferences (email_reminders, default_section, text_size). |
| `america-daily.puzzles.record_play` | `ad.puzzles.record_play` | write | not implemented | none | The puzzles catalog was not captured in this slice. |
| `america-daily.subscription.start_trial` | `ad.subscription.start_trial` | write | implemented | `plan_id` | Start the introductory offer of a plan that has one (Digital, pay monthly: $1 for 4 weeks). New customers only, once. Simulated payment. |
| `america-daily.subscription.subscribe` | `ad.subscription.subscribe` | write | implemented | `plan_id` | Subscribe to a plan at its full price. Simulated payment. |
| `america-daily.subscription.change_plan` | `ad.subscription.change_plan` | write | not implemented | none | Plan changes are not built in this slice; no proration terms were captured. |
| `america-daily.subscription.set_auto_renew` | `ad.subscription.set_auto_renew` | write | implemented | `enabled` | Turn auto-renew on or off for a trial or active subscription. |
| `america-daily.subscription.accept_offer` | `ad.subscription.accept_offer` | write | not implemented | none | No retention offers were captured in this slice. |
| `america-daily.subscription.cancel` | `ad.subscription.cancel` | write | implemented | none | Cancel at the end of the current period. Access continues until then; no refund under the recorded terms. |
| `america-daily.subscription.resume` | `ad.subscription.resume` | write | implemented | none | Undo a pending cancellation before the period ends. |

## Infra events (`env.apply_event`)

| Event | Status | Effect |
| --- | --- | --- |
| `ad.subscription.renewal_reminder` | implemented | Adds a renewal reminder alert (next charge date and amount). If the reader has email reminders on, also queues one Mail copy (`outbox`, `pending_delivery`). Refused when auto-renew is off or no trial or active subscription is in effect. |
| `ad.subscription.cycle_close` | implemented | At or after `period_end`: charges the plan price and opens the next period (simulated payment), or ends the subscription when auto-renew is off, a cancellation is pending, or the payment is declined. Each cycle closes once. |
| `ad.notification.delivery_recorded` | implemented | Records the Messaging outcome of a queued Mail copy (`delivered`, `delivery_failed`, `delivery_unknown`). Never changes the alert it belongs to. Added for the Mail publisher; not in the proposal list. |
| `ad.breaking.publish`, `ad.article.revise`, `ad.live.entry_post`, `ad.travel.story_publish`, `ad.subscription.price_change`, `ad.newsletter.issue_send` | declared, not implemented | Listed in `contribution/contribution.json` with status `declared`; not in `app.json` `event_types`, so the runtime refuses them as undeclared. |

## Mail

`src/publisher.cjs` publishes each pending copy through Messaging to Mail (`channel.email`,
`urn:pale:email-message:2`, payload `urn:pale:email-payload:1`) and records the outcome with
`ad.notification.delivery_recorded`. Only the renewal reminder produces Mail in this slice. Automatic invocation
after each commit belongs to the planned runner; `examples/mail-integration/run.cjs` drives it explicitly.
