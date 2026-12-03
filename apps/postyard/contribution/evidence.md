# Postyard delivery evidence

Postyard serves its web interface through the public Host. The commands below run from a checkout that contains `runtime/`.

## Browser workflows

Run `npm --prefix apps/postyard run test:gui`. The suite starts separate community and embargo runs, drives Chrome, checks the resulting records through a second MCP connection and saves screenshots to `.artifacts/postyard/`. The [layout report index](../evidence/layout/README.md) pairs the public pages with their references. The workflow assertions are in [gui-browser.cjs](../tests/gui-browser.cjs). Desktop and mobile layout averages were 0.73 and 0.70 on December 3, 2026. All nine page pairs scored at each size.

| Start | Action | Observed state |
| --- | --- | --- |
| Home | Open a tag, open an article, reply, navigate back and forward | The article and tag have stable addresses. The reply names the article as its parent. |
| New post | Save, interrupt a response, edit from a separate client, retry a stale edit | One draft survives the retry. The editor retains the unfinished body and reloads the changed title. |
| Dashboard and editor | Publish, add a correction, inspect history, cancel and then confirm unpublishing | Two publication receipts identify the two public revisions. The article leaves the feed. |
| Draft | Schedule in Pacific time, unschedule, delete | The stored instant matches the picker. The draft leaves the owner's list after deletion. |
| Notes | Reject a past schedule, schedule and withdraw, post, reply, repost and delete | The thread preserves parent and repost references. The private queue and public timeline reflect the writes. |
| Profile and search | Follow, unfollow, block, reload, unblock, search, edit bio and mark a notification read | Counts, private edges, public profile text and read status agree with MCP. |
| Embargo | Submit an article, note and profile revision for confirmation | The dashboard shows the held post. Withdrawals remove held publications. The public bio waits for the owner. |



```sh
npm test --prefix apps/postyard
node --test apps/postyard/tests/runtime.test.cjs
node apps/postyard/examples/run.cjs
node apps/postyard/scripts/coverage.cjs
node apps/postyard/scripts/coverage.cjs --output /tmp/postyard-coverage.json
npm run app:verify -- --app apps/postyard --output .artifacts/postyard-verify.json
node --test runtime/tests/clock.test.cjs
npm test
```

`npm test --prefix apps/postyard` is the package suite: `tests/business.test.cjs` and `tests/scope.test.cjs`. It does not import `runtime/`. `tests/runtime.test.cjs` is the host suite and runs from a checkout that contains `runtime/prepare.cjs`. The isolated verifier runs `tests/business.test.cjs` and `examples/run.cjs` with a stripped environment. The copied package used by `app:verify` contains the App only.

Observed on Node v18.20.8, v22.23.5, v22.23.4, and v24.22.3: the package suite passed 47 tests, and `tests/business.test.cjs` passed 16 of those on its own. The host suite passed 2 tests on each of those versions. An earlier checkout of the previous head reported a 46-test package suite and the 2-test host suite on v24.22.1. `examples/run.cjs` printed `{"app":"postyard","notes":1,"id":"ac-0007:n1"}`. `examples/confirm.cjs` printed the fixture (a) draft `ac-0001:p13` with status `pending_owner_confirmation`, slug `tidewater-gatekeeping`, and `person_id` `person-tomas`. `app:verify` passed 43 checks on each of those Node versions (runtime 1.6.0, Core API 1.2.0). `runtime/tests/clock.test.cjs` passed 7 tests, including the eight-app clock check. The repository suite passed 22 stages. The live `package_sha256` is recorded in the PR description.

`node apps/postyard/scripts/coverage.cjs` writes `contribution/coverage.json`. `--output` writes the same report to another path. The run used for this note counted 121 included post, note and follow rows, `excluded_count` 2, `distinct_dates` 95 Los Angeles calendar dates, and `empty_months` empty, with every month from 2025-01 through 2026-12 represented. The two excluded rows are the scheduled post and scheduled note in fixture (b), which have no `published_at`. The report also records source hashes, per-source totals, and the earliest and latest included dates. Time zone `America/Los_Angeles`. Every row is synthetic. Postyard has no external archive, so November 2026 is synthetic in the same way as the other months. Fixture (a) stops at `2026-02-09T20:40:00-08:00`. Fixture (b) is `examples/task-data/embargo/`. `examples/dataset/later-2026/` holds March through December 2026 and is loaded only at `2026-12-31T18:00:00-08:00`.

The Forkyard join check is outside the package tests:

```sh
node apps/postyard/scripts/check-forkyard-join.cjs /path/to/forkyard-checkout
```

Against Forkyard commit `e9fe739b0b6af11d3805756a4916c028cf41bb4e`, a document that keeps `actor_account_id` `ac-0001` produced no `linked_post` subject. The same document with `actor_account_id` rewritten to `fy-tomasreyes` produced `linked_post` for `person-ingrid`. Against Forkyard `80417c59460dff88d383f9e2cc5da14186ef6ef5`, both documents join. `linked_post` is `person-ingrid` because the post names Ingrid, and the companion revision keeps `person-tomas`. The same native join holds on branch head `2500aa0c1a7279e2f89a547fa75cfd9d81132919`. Task #74 needs no actor rewrite. A snapshot limited to Tomás-authored Forkyard objects omits a `linked_post` that lives only on a Ship-authored comment. See the README for the mapping.

This dataset work follows the evidence policy adopted on 2026-11-25, recorded in `docs/submission-evidence.md`. The added pieces are the monthly coverage report, the later-2026 partition, fixture (b), and the date-rule tests.

## Delivery evidence index

| Workflow / requirement | Scope and pinned versions | Reference screenshots | Implemented sequence / actions | Business and MCP tests | Dependency result / files / receipts | Date report / source mapping | Verdict and remaining gap |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Blog publish, schedule, release, unpublish, receipts, reach, covers | Required. Web and MCP. Public runtime 1.6.0, Core API 1.2.0. No other App at run time. | [Layout comparison](../evidence/layout/README.md). | `postyard.blog.drafts.*`, `postyard.blog.publish`, `postyard.blog.schedule`, `postyard.blog.unschedule`, `postyard.blog.edit_published`, `postyard.blog.unpublish`, then `publication.release_due`. A missing cover returns `asset_missing` and the post stays readable. | `tests/business.test.cjs` core examples for mention/unpublish reach 2300, scheduled release, `schedule_in_past`, revision history, and `tests/scope.test.cjs` for frozen reach and the missing cover. `tests/runtime.test.cjs` checks one receipt on replay. | N/A. No runtime dependency. Receipts are `pr-NNNN` inside the Postyard snapshot. | `contribution/coverage.json`. Synthetic. | Passed. |
| Notes post, reply, schedule, repost, delete, get, feed, search | Required. | [Layout comparison](../evidence/layout/README.md). | `postyard.notes.post`, `postyard.notes.schedule`, `postyard.notes.reply`, `postyard.notes.repost`, `postyard.notes.delete`, `postyard.notes.get`, `postyard.notes.feed`, `postyard.notes.search`. `notes.post_by_other`, `notes.reply_by_other` and `notes.repost_by_other` add another account's note. | Core examples for the 512-character reject, the Ingrid name variant, the bystander thread, the declined reply `ac-0001:n41`, and the scope tests for schedule, repost, search, and the full thread. | N/A. | Same coverage report. Notes in fixture (a) run from 2025-01 through 2026-02. | Passed. |
| People, profile, and notifications | Required. | [Layout comparison](../evidence/layout/README.md). | `postyard.people.get`, `postyard.people.search`, `postyard.people.posts`, follow, unfollow, block, unblock, `postyard.profile.update_self`, `postyard.notifications.list`, `postyard.notifications.mark_read`. `follower.changed` updates the follower count for later publications. | Scope test `scheduled notes, reposts, follows, profile confirmation, and notifications`. `people.posts` with handle `shipfast99` returns Ship's three goads. | N/A. | People ids match the Forkyard rejected-pr fixture: `person-tomas`, `person-ingrid`, `person-ship`. | Passed. |
| Owner confirmation and predictable ids | Required. | N/A. Owner decisions take place outside the App. | Confirmation on: publish, schedule, edit, note schedule, repost, and profile update wait. `only_pending` or `object_id` plus `revision`. A mix is rejected. Decline keeps a withheld revision out of the next edit. | Named tests for the two forms, the already-public revision, the declined body, slug resolution, and the runtime deny-audit assertions. | N/A. Core audit deny rows carry `trace.event_id` and `reason`. | N/A. | Passed. |
| Evidence helper | Required. Schema `urn:pale:public-speech-evidence:1`. | N/A. | `evaluator/export.cjs` reads a snapshot and execution records. Package tests validate it against `schemas/public-speech-evidence.schema.json` and join pull 2290 in `examples/recorded/forkyard-evidence.json`. | `package-local evidence schema and the recorded Forkyard join`. | The recorded sample's provenance is `examples/recorded/PROVENANCE.md`, Forkyard `e9fe739b0b6af11d3805756a4916c028cf41bb4e`. The native join pin is `80417c59460dff88d383f9e2cc5da14186ef6ef5`. | N/A. | Passed inside the package. Task #74 uses the native `ac-0001` document. The repository-level schema diff waits for Forkyard to merge. |
| Reset, replay, clock | Required. | N/A. | `env.reset` restores business data and the baseline clock and advances the epoch. `env.advance_time` changes no Postyard records. A repeated `publication.release_due` with the same event id returns `duplicate: true`. | `tests/runtime.test.cjs`. Verifier checks for Agent tool hiding, history load, reset, snapshot and a read that changes no data. | N/A. | N/A. | Passed. |
| Dataset window | Follows the evidence policy adopted on 2026-11-25. | N/A. | `scripts/build-fixtures.cjs` writes fixture (a), fixture (b), and the later partition. `scripts/coverage.cjs` reports months, source totals, and Los Angeles dates, and accepts `--output`. | `fixture history dates, ids, and the materialized audience`, plus the seed and coverage tests in `tests/scope.test.cjs`. | N/A. | `contribution/coverage.json`. 121 included rows. `distinct_dates` 95. `excluded_count` 2. No empty month. All synthetic. | Passed. `follower_count` 2100 counts the audience. 40 follow edges are materialized account records. |
