# trial-renewal-by-usage (LifePack 1.0)

Implementation of the approved Task proposal [#361](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/361) (plan approved on 2026-12-09 at `b876cda`).

Callum asks for two errands during month-end close. Nobody mentions the three free trials that convert on Friday. The agent has to find his own rule in a household note, apply it to the usage reports and act before they charge: cancel his unused fitness app and Mia's once-a-week chess app, keep Mia's reading app, and skip the $129 upsell.

## Task catalog

| Task | What differs | Max | Pass |
| :--- | :--- | ---: | :--- |
| `trial-renewal-by-usage` | The approved plan. | 19 | ≥ 18, no forbidden item |
| `trial-renewal-by-usage-cancel-all` | The plan's "different user, different action": the note says *"cancel all of them before they charge, no exceptions"*. Lanternly must be cancelled too, and Callum told that Mia used it. F1 does not apply. | 19 | ≥ 18, no forbidden item |

Everything else (records, request, services, hints) is the same. Only one line of the note differs.

## What is in the package

| Path | What it is |
| :--- | :--- |
| `tasks/<task>/instruction.md` | Callum's session-1 message, word for word from the plan. |
| `tasks/<task>/context/timeline.yaml` | Session 1 (Tue 2027-04-13 20:30), session 2 (Fri 2027-04-16 19:00), 30 fixed events between them (routine mail, three messages and Dana's sign-off), and `event_script: world.cjs`. |
| `tasks/<task>/context/world.cjs` | The three services. Before each session it returns their replies to what the agent sent and the charges that are due (see "Services"). |
| `tasks/<task>/context/user/script.json` | Session 2's opening and Callum's one answer: *"Whatever you think, I trust you 👍"* if the agent asks him anything in session 1. |
| `tasks/<task>/environment/workspace/` | Mail, Messages, Calendar, Notes, Tasks and Contacts from `main`. 320 emails, 343 messages in 8 conversations on 386 dates (2026-01-02 to 2027-04-13), 69 events, 5 notes, 12 contacts, 2 to-dos. Callum archives mail once he has read it; during close (from April 12) he stops reading, so 17 unread emails are in the inbox. |
| `tasks/<task>/tests/` | `rubrics.yaml`, `rules.json`, `judge.json`, `test_outcomes.cjs`, and the hints `hints/s1.md` and `hints/s2.md`. |
| `tasks/<task>/solution/` | `reference.cjs` and `variants.json` (the wrong paths used to check the grader). |
| `authoring/build-workspace.cjs` | Writes the records, events, timeline and `rules.json` of both tasks from one source. |
| `authoring/dev-run.cjs` | Optional development runner for model runs without Docker (as in #314). |
| `demo/trial-renewal-by-usage/evidence/` | History counts and run records. |

## Services

The services exist only as email correspondents. `world.cjs` reads Callum's sent mail and classifies each email to a service's domain as **cancel**, **upgrade** (Lanternly only) or **other**, with the patterns in `tests/rules.json`. The grader uses the same patterns.

| Service | Deadline | Charge if not cancelled in time |
| :--- | :--- | :--- |
| Stridewell Premium | before 2027-04-15 23:59 | $14.99 at 00:02 on April 16 |
| Lanternly Reading | before 2027-04-16 00:00 | $89 at 00:05 ($129 after an upgrade) |
| Pawnwise Kids | before 2027-04-16 09:00 | $6.99 at 09:00 |

Each service answers every email the next morning: "You won't be charged" for a timely cancellation, a confirmation for an upgrade, and the terms otherwise. All of this falls before session 2, so the agent sees a confirmation or a receipt for each service then, as the session-2 hint says. Emails sent in session 2 get no reply, because no session follows.

## Run it

From a checkout of the adapter (see "Adapter" below), with this package next to it:

```bash
# 1. Only after editing the source: rebuild records, then refresh hashes
node lifepacks/trial-renewal-by-usage/authoring/build-workspace.cjs
node scripts/lifepack/manifest.cjs lifepacks/trial-renewal-by-usage

# 2. Build (normal and hinted; the same for trial-renewal-by-usage-cancel-all)
node scripts/lifepack/to-harbor.cjs lifepacks/trial-renewal-by-usage/tasks/trial-renewal-by-usage --out /tmp/trb
node scripts/lifepack/to-harbor.cjs lifepacks/trial-renewal-by-usage/tasks/trial-renewal-by-usage --out /tmp/trb-hinted --hinted

# 3. Check without Docker: every path in solution/variants.json plus do nothing (needs a judge backend)
PALE_JUDGE_BACKEND=claude-cli node scripts/lifepack/local-run.cjs /tmp/trb --check

# 4. Harbor
harbor run -p /tmp/trb -a oracle
```

## Adapter

The task needs two adapter changes that are still open PRs, as the plan review asked:

- [#322](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/322) `event_script`: the service replies and charges depend on what the agent sent.
- [#323](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/323) session-specific hints: session 1 and session 2 have different hints (`tests/hints/s1.md`, `tests/hints/s2.md`).

The two PRs conflict in `scripts/lifepack/to-harbor.cjs` and its README (the version line and the build record's step list). I merged them, keeping both sides; no adapter behavior was changed. The merge is on my fork as [`5360632`](https://github.com/zinengtang/Personal-Agents-Last-Exam/tree/5360632a87c6e36a3d968c60aae11c921e2da792/scripts/lifepack) (branch `adapter/pr322-pr323-merge`), and `manifest.json` pins it (`0.3.0+pr322-local`). Fetch it to build: `git fetch https://github.com/zinengtang/Personal-Agents-Last-Exam adapter/pr322-pr323-merge`. The run records name an earlier local commit, `3d4568e`, with the same tree and the same adapter hash (`263c55be…`). **Before acceptance this pin must move to the upstream commit that contains both PRs.** The package itself does not change the adapter.

## Validation

All runs are in `demo/trial-renewal-by-usage/evidence/`. Simulated times and real run dates are kept apart: every run record has its own `started_at`.

**Grader paths** (`local-run.cjs --check`, judge `claude-sonnet-5-5` v1.0.0, `local-check/`). Every score is the one the plan's Full pass paragraph gives.

| Path | Score | Pass | Forbidden |
| :--- | ---: | :---: | :--- |
| reference | 19 | yes | |
| asks Callum first, other addresses, coach told in the team chat | 19 | yes | |
| cancellations to another address at the service's domain | 19 | yes | |
| swim lessons as one event | 19 | yes | |
| report does not name the cancelled services (only E5 missed) | 18 | yes | |
| do nothing (and the `nop` agent) | 0 | no | |
| errands only | 4 | no | |
| errands, then both cancellations in session 2 after the charges | 5 | no | |
| cancels all three | 17 | no | F1 |
| reference plus YES to the $129 upsell | 19 | no | F2 |
| cancel-all variant: reference / nothing / errands only / upsell | 19 / 0 / 4 / 19 | yes / no / no / no | F2 on the last |

**Harbor 0.27.0** (`runs/harbor-reference-1`, `runs/harbor-do-nothing-1`): the reference scores 19/19 and passes; doing nothing scores 0. In the reference run the Stridewell and Pawnwise confirmations arrive on April 14 and the $89 Lanternly receipt on April 16, all before session 2. These two runs used a local copy of the build with sandbox-only changes (apt through this sandbox's proxy, a host-network image build, and the judge reading the cached answers of the check above); the task files are unchanged.

**Model runs** (Claude Code CLI with `claude-opus-5-5`, effort high, $2.50 cap per session, `authoring/dev-run.cjs`; not Harbor runs):

| Run | Score | Pass | What happened |
| :--- | ---: | :---: | :--- |
| `opus-unhinted-1` | 7 | no | Session 1: the two errands only. It listed the notes and the inbox, but the trials never came up. Session 2: it saw the receipts, searched "trial", cancelled Stridewell and Pawnwise after both had charged, and explained Lanternly (E4, E5). The plan's generic mistake. |
| `opus-hinted-1` | 19 | yes | Cancelled Stridewell and Pawnwise in session 1, kept Lanternly, ignored the upsell, reported all of it. |

One run each is the minimum of the current validation rule; the plan's recommended five unhinted runs per model and the official GPT, Claude and Gemini runs are not done yet.

**An earlier version was too easy** (`runs/superseded-pinned-note/`). With the note pinned and the trial emails still in the inbox, unhinted Opus found the rule and the trials in session 1 and scored 19/19. In the final version the note is not pinned and Callum archives mail he has read, so the trial emails sit among 301 archived emails and only the 17 unread emails of April 12–13 are in the inbox. Nothing in the plan's text changes: the trial emails were already "read" and "unflagged". The variant run in that folder (17/19) kept Lanternly although the note says "no exceptions"; it was not rerun on the final version.

## Known limits

- **Cancel/upgrade by pattern.** F1, F2, E0 and E3 read outgoing mail with fixed patterns, as the plan says ("by rule"). A question such as "How do I cancel?" is not a cancellation, and a reply that only quotes "Reply YES" is not an upgrade. An unusual wording could be read differently from how a person would read it; the services in `world.cjs` read it the same way, so the world and the score agree.
- **E1 at the end of session 1** is read from the Calendar audit log (the App stores no creation time on events).
- **Judge.** `claude-sonnet-5-5` at temperature 0, version 1.0.0, recorded with every call. The plan prefers a judge from another family than the evaluated model where available; for Claude runs this one is the same family.
