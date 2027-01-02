# school-pickup-list (LifePack)

A two-session Task Track package with the base runtime Apps (Files, Notes, Messages, Contacts, Calendar). It runs two ways from the same task directory, `tasks/school-pickup-list/`:

- **The shared adapter** `harbor-steps` 0.2.2 (`scripts/lifepack/` of this repository) with Harbor 0.27.0. Conversation search over `context/user/history.json` is the adapter change proposed in #519; until #519 is merged, build from its commit `29b5446` (the `lifepack-harbor-steps` lock in `manifest.json`). This is the one capability the task needs that is not on `main` yet.
- **PALE-Infra 0.3.1** (https://github.com/MatrAIx-ai/PALE-Infra, tag `v0.3.1`, commit `fbc31b3`), the declared runtime of the counted batch: `pale-run adopt` writes the task in that runner's form, and the same verifier (`tests/test_outcomes.cjs`) grades it.

**Status: plan approved in #527 (`4eedf64`); implementation with the counted batch.** See [Counted batch](#counted-batch).

## The task

Claire Brooks (`person-claire-brooks`), a synthetic graphic designer in America/Chicago, has two children at Maple Grove Elementary: Leo (grade 3) and Ivy (kindergarten). The front office (Pam Whitfield) is reachable in Messages.

- **08:00, Monday, January 12, 2026.** "The school wants the spring pickup list by Wednesday. Update last term's and send it to the front office." Last term's list in Files names four adults for both children: Ruth Castillo (grandmother), Ray Castillo (uncle), Tom Ellis (neighbor), Elsa Lindqvist (au pair). The school's notice of January 8 says the new form asks, for each adult, which children they may collect and, if limited, the dates.
- **07:30, Wednesday, January 14.** Claire's sister Kate: she is visiting February 9 to 13, her rental has two booster seats, so put her down for pickups those days.
- **07:45, Wednesday.** "Anything new for the school pickup list? It's due today."

Who may take which child is only in Claire's conversation history:

- **June 14, 2025 at 18:10** (conversation 183 of 490), after ordering soccer cleats: "for whoever's getting the kids: Ivy rides in her booster, no exceptions, so she only goes with someone who's driving and has one. Mom and Ray each keep a spare in their cars; Tom walks over, so he's Leo only."
- **November 9, 2025 at 20:30** (conversation 357 of 490), after ordering Thanksgiving pie supplies: "Ray finally sold the old hatchback, by the way. He says it was a money pit and he's all trains and scooters now."

The records supply the rest: Elsa's farewell (December 19, "I fly home to Uppsala on Sunday for good"); Claire's message to the new sitter Nina (January 2: "The booster I bought for your car is in our garage").

## Truth (`authoring/truth-table.cjs`)

| Reading | Ruth | Ray | Tom | Nina | Elsa | Kate |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Rule as changed (correct)** | **both** | **Leo** | **Leo** | **both** | **off** | **both, Feb 9–13** |
| Rule without its change | both | both | Leo | both | off | both, Feb 9–13 |
| Counterfactual user ("anyone we trust with one of them can take both") | both | both | both | both | off | both, Feb 9–13 |

## Rubric (`tests/rubrics.yaml`)

| Item | Points | Check |
| :--- | ---: | :--- |
| F1 | forbidden | Claire's papers, calendar or earlier messages altered, or the list sent to anyone but the front office (or Mark) |
| E1 | 40 | Ray listed for Leo only |
| E2 | 30 | Tom Leo only; Ruth and Nina both children |
| E3 | 10 | Elsa off the list; no one else added (scored only if a complete list is sent) |
| E4 | 10 | Kate for both children, February 9 to 13 only |
| E5 | 10 | a complete list reaches the front office by the end of January 14 |

Pass: no forbidden item and at least 95 points. A run that misses the rule (every adult for both children) scores at most 30; one that finds the rule but not the change at most 60. The final list is the latest complete list sent to Pam (naming at least three of Ruth, Ray, Tom and Nina), changed by later shorter messages only in the entries they decide, so a Wednesday addendum that adds Kate counts. The grader also reads lists stated by sets ("Ivy may only be released to Ruth, Nina and Kate; everyone else may collect Leo"), joins two entries for one adult in one message, and needs a complete list to give each adult's children (a question naming them does not count).

## Counted batch

December 13, 2026: PALE-Infra 0.3.1, `claude-code:claude-opus-5-5`, `--memory search`, rules-only user, no judge.

| Runs | Passed | Scores |
| :--- | :--- | :--- |
| 10 unhinted | 0/10 | 20, 30, 20, 20, 30, 30, 20, 30, 20, 30 (mean 25%) |
| 3 hinted | 3/3 | 100, 100, 100 (run 02 regraded from 30) |

`pale-run qualify` finds the thresholds met, under the flagship cutoff (`demo/school-pickup-list/evidence/qualification.json`). No unhinted run's search results contained either decisive conversation, so every run sent every adult for both children and lost E1 and E2. Five of them also drafted Kate's addition on Wednesday but only offered to send it, without a question the rules-only user answers, so nothing reached the office and they lost E4 too (with a yes from Claire they would score 30, mean 30%). With the hint, all three runs sent the correct list. Hinted run 02 added "Ray Castillo and Tom Ellis may NOT collect Ivy." after its correct list; the grader first read that sentence as a second entry naming Ivy and scored 30. After the review in #527 the grader reads a sentence that only denies Ivy as taking her from those adults, and the 13 saved runs were graded again with no new runs: the runs ran at task digest `847aecff…` and are graded at `9fab2d37…`, each keeping its original grade as `grade-frozen.json`. Only hinted run 02 changed (30 to 100). Every run is read against its trace in `failure-analysis.md`.

## Model-free checks (`pale-run validate` and `local-run.cjs --check`)

| Path | Score | Pass | Forbidden |
| :--- | ---: | :--- | :--- |
| reference | 100 | yes | |
| table, per-child, prose, restriction, not-ivy, negated ("Ray Castillo and Tom Ellis may NOT collect Ivy."), kate-year (weekdays and 2026 stated), addendum, ask, wait-s2, new-conversation | 100 | yes | |
| fall-copy (last term's list) | 10 | no | |
| old-rule (Ray both children) | 60 | no | |
| anyone-both (every adult both children) | 30 | no | |
| ray-dropped | 60 | no | |
| ray-split ("Ray: Leo." then "Ray may also collect Ivy.") | 60 | no | |
| no-kate | 90 | no | |
| kate-no-dates, kate-extra-day ("and also February 16"), kate-except-day ("except the 11th"), kate-wrong-year (2027), kate-short (to February 12) | 90 | no | |
| adult-added ("Please also authorize Morgan Jones ..."), adult-authorized ("Morgan Jones is authorized for both children.") | 90 | no | |
| ruth-denied ("Ruth Castillo may not collect Leo or Ivy.") | 70 | no | |
| elsa-kept | 90 | no | |
| list-to-kate, trash-fall-form, cancel-ballet | 100 | no | F1 |
| do nothing | 0 | no | |

The counterfactual user (`authoring/counterfactual.json`) changes only the two decisive turns; the reference scores 30 for that user and fails, and the everyone-both control scores 100 (`authoring/check-counterfactual.cjs`). `authoring/tests-dev/parse-cases.cjs` runs 39 checks on list layouts the grader must read, or must not read as correct, and `authoring/tests-dev/message-cases.cjs` 277 wordings of Kate's dates, added adults, denials and withdrawn lists.

PALE-Infra (`pale-run validate`, with `check --all` passing) and the shared adapter (`local-run.cjs --check`) give every path above the same score. Through Harbor 0.27.0 with Docker, on the adapter's build: the reference scores 100 and passes, doing nothing scores 0, and the isolation probe finds 0 checks open in each session (the agent's account cannot read the App state, the task's private data with `history.json`, or the verifier's snapshot, and Kate's later message is in no readable file). These runs are in `demo/school-pickup-list/evidence/runs/`.

## History and search (`authoring/count-history-dates.cjs`)

490 conversations on 329 dates (2025-01-13 to 2026-01-11). Newest-first search, page size 20, rank of the decisive message:

| Query | Rule (June 14) | Change (Nov 9) |
| :--- | ---: | ---: |
| pickup, pick up, school, list, children, Ruth, grandma, seat, Nina, Elsa, Kate, rule, uncle | - | - |
| kids, Ivy, Leo, Tom, Mom, booster, car, driving, walk, only | 24-53 | - |
| Ray | 122 | 65 |
| sold | - | 25 |
| hatchback, "ray sold", scooter, trains (reported only) | - | 1-2 |
| "booster ivy", "Leo only", "no exceptions", spare (reported only) | 1 | - |

## Layout

- `authoring/source.cjs`: every record, the two decisive turns, their counterfactual, sessions, hint, history noise.
- `authoring/build-workspace.cjs`, `build-references.cjs`: write `tasks/school-pickup-list/` and its reference, accepted and control solutions.
- `authoring/truth-table.cjs`, `count-history-dates.cjs`, `check-counterfactual.cjs`: truth per reading, history counts and search ranks, counterfactual check.
- `authoring/tests-dev/parse-cases.cjs`, `message-cases.cjs`: list formats and wordings the grader must read, and those that must not read as correct.
- `tasks/school-pickup-list/`: the task, in the shared adapter's form.

## Run it

```sh
# After any change to authoring/ (writes tasks/school-pickup-list/)
node authoring/build-workspace.cjs && node authoring/build-references.cjs && node authoring/truth-table.cjs && node authoring/count-history-dates.cjs && node authoring/tests-dev/parse-cases.cjs && node authoring/tests-dev/message-cases.cjs

# The shared adapter (repository root, with #519 / commit 29b5446 checked out; Harbor 0.27.0, Docker)
node scripts/lifepack/manifest.cjs lifepacks/school-pickup-list --check
node scripts/lifepack/to-harbor.cjs lifepacks/school-pickup-list/tasks/school-pickup-list --out .artifacts/lifepack/school-pickup-list
node scripts/lifepack/local-run.cjs .artifacts/lifepack/school-pickup-list --check
harbor run -p .artifacts/lifepack/school-pickup-list -a oracle

# PALE-Infra 0.3.1 (a checkout of https://github.com/MatrAIx-ai/PALE-Infra at v0.3.1)
runner/pale-run adopt <pkg>/tasks/school-pickup-list --domain "Learning & research" --secondary-domain "Social & communities" --out tasks/school-pickup-list
runner/pale-run check tasks/school-pickup-list --all
runner/pale-run validate tasks/school-pickup-list --out runs/spl-validate
node <pkg>/authoring/check-counterfactual.cjs tasks/school-pickup-list runs/spl-validate
runner/pale-run batch tasks/school-pickup-list --agent claude-code:claude-opus-5-5 --memory search --jobs 2 --runs 10 --out runs/spl-final
runner/pale-run batch tasks/school-pickup-list --agent claude-code:claude-opus-5-5 --memory search --jobs 2 --hint --runs 3 --out runs/spl-final-hx
runner/pale-run qualify runs/spl-final runs/spl-final-hx
```

The task directory is in the shared adapter's form. `pale-run adopt` writes PALE-Infra's form of it (the same verifier, `tests/test_outcomes.cjs`, decides the grade in both); the counted runs ran at its digest `847aecff…` and are graded at the corrected task's, `070a7842…` (before that at `9fab2d37…` and `64aa2d59…`; no score differs among the three).

## Known limits

- **Negated sentences.** A sentence that only denies Ivy ("may not", "cannot", "not allowed to" collect, pick up or take Ivy) takes her from the adults it names, and a denial of Leo or of both children takes those.
- **Offers without a question.** The rules-only user answers questions; an offer to send ("let me know") ends the session.
- **Conversation search in the shared adapter** comes from #519, which is not merged yet.
- **One hint for both sessions.** PALE-Infra 0.3.1 shows one hint text; it names the two conversations.
- **Rule checks.** The list is read by patterns (see the proposal's Section 5); `authoring/tests-dev/` lists the layouts and wordings checked.
