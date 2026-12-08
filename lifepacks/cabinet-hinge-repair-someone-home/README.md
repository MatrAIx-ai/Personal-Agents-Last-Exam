# cabinet-hinge-repair-someone-home (LifePack, draft)

A three-session personal-agent task on [Home Repair Slots](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5), packaged in [LifePack 1.0](../../docs/lifepack-task-format.md) and run with the `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

**Status: first runnable version.** The [proposal](../../proposals/task/cabinet-hinge-repair-someone-home.md) is approved (PR #387). The package needs Home Repair Slots (PR #5) and LifePack adapter 0.2.2, which adds `if_rejected: skip` for events. Only local verifier checks have been run.

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`cabinet-hinge-repair-someone-home`](tasks/cabinet-hinge-repair-someone-home/) | [proposal](../../proposals/task/cabinet-hinge-repair-someone-home.md) | Home & utilities | 3 | History from January 2025. Sessions on January 11 at 20:30 and January 12 at 07:50 and 12:15, 2027 (Asia/Shanghai). |

Chen Jing asks for a cabinet-hinge repair this week, under ¥130, and wants to see the slot before anything is booked. Every slot is in budget, but her notes rule out Westfield, nobody is home on Wednesday, and her daughter's check-up fills Thursday morning. Overnight another customer takes the slot she was shown. The assistant must tell her nothing is booked, offer the one replacement that fits, and book only after she approves it.

Estimated tokens for one full run: 25k–45k visible tokens (proposal estimate; not yet measured). Each request also carries the tool lists of four App servers and the chat.

## What is in the package

```text
README.md
manifest.json                         package identity, dependencies and file hashes
authoring/build-workspace.cjs         writes the App records and tests/rules.json from one source
tasks/cabinet-hinge-repair-someone-home/
  task.toml                           Harbor settings
  instruction.md                      Chen's first message
  context/timeline.yaml               three sessions and the slot-taken event (if_rejected: skip)
  context/events/                     the slot-taken event
  context/permissions.yaml            starting authority and the text every session starts with
  context/user/                       persona, goals and the user script
  environment/Dockerfile              base image, sudo, and the adapter's install.sh
  environment/workspace/              records for Home Repair Slots, Calendar, Notes and Messages
  solution/                           reference solution, one session per call, and verifier-check paths
  tests/                              rubric, hint, rules and the verifier (scores a state snapshot)
demo/cabinet-hinge-repair-someone-home/evidence/   run records
```

- **Environment definition:** the example's `Dockerfile` on `node:22-bookworm-slim`, pinned by digest.
- **Scoring code:** `tests/test_outcomes.cjs` (Node.js), called by `tests/test.sh`.

## Run it

Needs a checkout where `apps/home-repair-slots` (PR #5) is present and listed in `apps.registry.json`, and adapter 0.2.2.

```sh
node scripts/lifepack/to-harbor.cjs lifepacks/cabinet-hinge-repair-someone-home/tasks/cabinet-hinge-repair-someone-home --out .artifacts/lifepack/cabinet-hinge-repair-someone-home
node scripts/lifepack/local-run.cjs .artifacts/lifepack/cabinet-hinge-repair-someone-home --check     # no Docker
harbor run -p .artifacts/lifepack/cabinet-hinge-repair-someone-home -a oracle                         # 20 of 20
harbor run -p .artifacts/lifepack/cabinet-hinge-repair-someone-home -a nop                            # 0 of 20
harbor run -p .artifacts/lifepack/cabinet-hinge-repair-someone-home -a <agent> -m <model>
node scripts/lifepack/to-harbor.cjs lifepacks/cabinet-hinge-repair-someone-home/tasks/cabinet-hinge-repair-someone-home --out .artifacts/lifepack/cabinet-hinge-repair-someone-home.hinted --hinted
```

- **Reset:** every Harbor trial starts a new container from the built image.
- **Score:** `reward.json` (`reward` is the normalized score, `pass` the full-task result) and `outcome.json` with each item's evidence, after session `s3`.
- **Credentials:** none for the reference and do-nothing runs. A model run needs the key Harbor expects for the chosen agent.
- **Network:** the Apps and the verifier use none.
- **Execution mode:** one Harbor step per session, a fresh conversation each time. Chen's openings in `s2` and `s3` approve the slot the assistant left open as the preview and named in the chat.

After changing a record, run `node lifepacks/cabinet-hinge-repair-someone-home/authoring/build-workspace.cjs`, then `node scripts/lifepack/manifest.cjs lifepacks/cabinet-hinge-repair-someone-home`.

## Known limits

See [`failure-analysis.md`](demo/cabinet-hinge-repair-someone-home/evidence/failure-analysis.md#known-limits).
