# America Daily: dated-slice v1 specification

America Daily is a simulated national news site for PALE tasks. This v1 is a runnable slice of the approved
proposal (`proposals/environment/america-daily.md`): it runs on a real dated snapshot (Dec 6 and Dec 7 to 14,
2026) with one generated reader account per run. Everything here describes what runs now; what is not built is
listed at the end and in `FUNCTIONS.md`.

## Layers

1. **Content corpus** (`dataset/corpus.json`): read-only, shared by all runs, pinned by SHA-256 in the seed.
   Records, fronts, sitemap day summaries, plans and terms. See `dataset/README.md`.
2. **Reader account** (the seed, `schemas/seed.schema.json`): one active reader per run (`account_id`, owner in
   the run binding), preferences, history, saved articles, followed topics, subscription, billing, alerts and the
   Mail outbox. Core isolates it by `run_id` and `app_id`; `env.reset` returns to the loaded seed.

The run content overlay of the proposal (events that release or revise content during a run) is not built.

## Virtual time

All reads use the run's virtual now (`registry.json` starts it at 2026-12-15T08:00:00Z, after the last capture).

- A record is visible only from `visible_from`; before that it is `not_found` in every read, search, front and list.
- A front is the latest captured front at or before now (home: Dec 6 or Dec 14; sections: Dec 6). Before the first
  capture a front has no placements and says so.
- Article text belongs to one revision with a start time. Before the captured revision takes effect the body,
  update time, captions and correction note are withheld and the body is reported `unavailable` with the reason
  ("Version before the shown update; its text was not captured."). Earlier versions are never invented and the
  captured (later or corrected) text is never served under an earlier time. Search matches body text only when
  that body is available at now.

## Reader operations

- Reading an article never writes. `history.record` is the explicit write that adds a history entry at now, and
  only for a visible article.
- Saved articles and followed topics are sets: adding twice is refused (`already_saved`, `already_following`),
  removing a missing item is `not_found`. Topics are the section labels shown on the captured fronts.
- Preferences: `email_reminders` (Mail copies of renewal reminders), `default_section` (the page the web App
  opens on) and `text_size`.

## Subscription state machine

Plans (recorded Dec 6, 2026): Digital pay annually $89.00 per year; Digital pay monthly $14.99 every 4 weeks
with an introductory $1 for the first 4 weeks (new customers, once); Digital + Print Monday to Friday $2.30 per
week (billed weekly here; the real cadence was not recorded). Payment is simulated by the seeded payment method,
which approves or declines; no real charge is ever made.

Stored statuses: `none`, `trial`, `active`, `cancel_pending`, `ended`. Derived at read time, never stored:
`renewal_pending` (trial or active, period ended, auto-renew on, cycle not yet closed) and `expired` (period
ended with auto-renew off or a pending cancellation, or ended).

| From | Action | To | Rule |
| --- | --- | --- | --- |
| none, expired | `start_trial` (plan with an intro offer) | trial | intro price charged; intro offer marked used; refused if used before |
| none, expired | `subscribe` | active | full price charged for the first period |
| trial, active | `set_auto_renew` | same | toggles auto-renew |
| trial, active | `cancel` | cancel_pending | access continues to `period_end`; refund 0 under the recorded terms; auto-renew off |
| cancel_pending (before `period_end`) | `resume` | trial or active | auto-renew back on |
| trial, active, cancel_pending (at or after `period_end`) | event `cycle_close` | active (cycle + 1, plan price charged) or ended | ends when auto-renew is off, cancel is pending, or the payment is declined (a declined bill is recorded) |

A declined payment on `start_trial` or `subscribe` returns `payment_declined` and changes nothing.
`cancel_preview` (read) returns the effective end, refund and retention offers (none were captured).

## Events and Mail

`ad.subscription.renewal_reminder` commits an alert and, if email reminders are on, queues one Mail copy.
Delivery is a separate step: `src/publisher.cjs` publishes pending copies through Messaging to Mail and records
each outcome with `ad.notification.delivery_recorded`. A rejected or unknown delivery is recorded on the copy and
never rolls back the alert. Event handlers run at the event's time; Core deduplicates event IDs.

## Web pages

`gui/index.html` and `gui/src/app.js` on the shared Web Host (`pale.web` extension in `contribution/gui.json`).
Routes in the URL hash: `#/` home, `#/section/<id>`, `#/article/<id>`, `#/search?q=`, `#/saved`, `#/history`,
`#/topics`, `#/account`, `#/subscription`. All data comes from the Agent MCP tools; reload, back/forward and
direct visits restore the page. The real publication name is replaced by "America Daily" on screen and source
URLs are not shown; MCP data keeps the captured text and URLs. No images are included or fetched.

## Not built in this slice

Live updates, videos as media (video records are headline and URL only), puzzles, sharing, newsletters, plan
changes, retention offers, price-change, breaking, travel-story, revision and newsletter events, the run content
overlay, Mail for anything but renewal reminders, reference captures and the layout comparison, and the
2025-01-01 to 2026-12-31 archive.
