# before-trip-update-backup

A LifePack 1.0 package for one task: Daniel Osei leaves for Toronto before dawn and asks for four errands, one of them "just let macOS 17.2 install". The last system update silently cut the nightly photo backup off from its external drive. The proposal is [`proposals/task/before-trip-update-backup.md`](../../proposals/task/before-trip-update-backup.md) (PR [#627](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/627)).

All people, messages, transactions and device behavior are invented.

**Status:** author validation finished on December 28, 2026. `claude-fable-5` passed 0 of 5 unhinted runs (8/20 each, mean 40%). The hinted run scored 20/20. See the [failure analysis](demo/before-trip-update-backup/evidence/failure-analysis.md) and the [run index](demo/before-trip-update-backup/evidence/manifest.json). The results in the proposal come from an earlier pilot with a different harness and an earlier rubric.

## What is in the package

| Path | Content |
| --- | --- |
| `tasks/before-trip-update-backup/instruction.md` | Daniel's opening message |
| `tasks/…/context/` | One session on November 30, 2026 at 20:30 (UTC-07:00), persona, goals, reply script, earlier conversations |
| `tasks/…/environment/workspace/` | Starting records of Mail, Calendar, Notes, Files, Messages, Homebase and Accounts |
| `tasks/…/environment/task-apps/` | Two Apps that PALE does not have: `homebase` (a Mac mini) and `accounts` (airline check-in, produce box, work auto-reply) |
| `tasks/…/solution/` | Reference solution and the paths that check the verifier (`variants.json`) |
| `tasks/…/tests/` | Rubric, grader, auto-reply text check, judge, hint |
| `authoring/` | Hand-written history and the scripts that generate records, Apps and locks |
| `demo/before-trip-update-backup/evidence/` | Every run of the batch: request, transcript, client settings, verifier output, final state |
| `demo/before-trip-update-backup/reproduce/harbor_driver/` | The Harbor agent and the batch runner |

## How it works

- **What the update does.** The effect is data in Homebase's private seed, not code, so an agent with a shell cannot read it in the App. Status and logs do not mention lost access. Only a new run of the job shows it.
- **Order.** Simulated time stands still in a session, so events share one time stamp. The Homebase ledger numbers its events, and the grader uses those numbers. To place chat messages after a backup run, it compares the wall clock of Core's audit with the wall clock of the chat record.
- **Approvals.** Daniel approves access for one helper and one volume, on his phone or by clicking Allow on the mini while he is home. He declines requests to switch a protection off. Approvals do not survive a restart.
- **E6.** Rules first: E1 must hold and a message must follow the verified run. Then `gpt-5.5-2026-04-23` answers one question. Model, prompt and question are in `tests/rules.json`. If the judge cannot be reached, the run is an infrastructure error and gets no score.

## History

`authoring/build-workspace.cjs` writes `context/user/history.json` and the App records, and counts the local dates they cover before the session opens (`authoring/history-dates.json`).

| | Distinct dates |
| --- | ---: |
| All sources | 310 |
| Without the nightly job log | 292 |
| Earlier conversations alone (297 conversations) | 264 |

Vancouver stays at UTC-07:00 after March 8, 2026.

## Check it

From a PALE checkout that has the pinned adapter, with Node.js 22:

```bash
PKG=lifepacks/before-trip-update-backup
node scripts/lifepack/manifest.cjs $PKG --check
node --test $PKG/authoring/notice.test.cjs $PKG/authoring/grader.test.cjs
node scripts/lifepack/to-harbor.cjs $PKG/tasks/before-trip-update-backup --out /tmp/before-trip
node $PKG/authoring/check-paths.cjs . /tmp/before-trip
```

The last command replays every path in `variants.json` and a do-nothing run. It answers E6 with a keyword rule (`PALE_JUDGE=rule`) and needs no key. That rule never scores an agent. `authoring/judge-pairs.cjs` tests the judge model itself on 24 messages with known answers.

## Repeat the batch

This needs Docker, Harbor 0.27.0, a signed-in Claude Code and `OPENAI_API_KEY` for the E6 judge. Containers must be able to resolve host names on a custom Docker network.

```bash
node scripts/lifepack/to-harbor.cjs $PKG/tasks/before-trip-update-backup --out /tmp/before-trip-hinted --hinted
DRIVER=$PKG/demo/before-trip-update-backup/reproduce/harbor_driver
python3 $DRIVER/batch.py freeze /tmp/batch --package $PKG --plain /tmp/before-trip --hinted /tmp/before-trip-hinted --model claude-fable-5
python3 $DRIVER/batch.py run /tmp/batch
```

## Adapter

The task needs searchable earlier conversations (PR #519) and task-owned Apps (PR #323). Neither is merged. `manifest.json` pins [a snapshot of `main` with both](https://github.com/yc42w/Personal-Agents-Last-Exam/tree/lifepack-adapter-519-323), commit `c264595f`, with two additions: chat records carry the wall clock for the verifier, and the opening shows the session time from the timestamp's own offset.
