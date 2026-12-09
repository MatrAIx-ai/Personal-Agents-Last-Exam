# Not carried

Written by `pale-run adopt` from reviewer-coi-bidding. This folder holds the package's own form of each file that was written anew for this runner; the package's tests/ is whole in tests/adapter/. Below is what the task beside it does not have of the package, why, and the file to edit. docs/adopt.md of PALE-Infra says how each part is converted.

For a run through Harbor (docs/harbor.md), environment/Dockerfile, environment/docker-compose.yaml, tests/test.sh, solution/solve.sh are this repository's. They are in place of the package's environment/Dockerfile (adapter/environment/Dockerfile), tests/test.sh (tests/adapter/test.sh), solution/solve.sh (adapter/solution/solve.sh), which are the adapter's: they build its image, run its verifier on a state file and call its reference script. task.toml says where Harbor finds the task and the record; the timeouts the package states stand.

## Reply rules of the user

Carried, 3:

- s1-use-my-rule: in s1, "Use my rule." to a message with a question mark, 2 time(s), then no answer.
- s2-use-my-rule: in s2, "Use my rule." to a message with a question mark, 2 time(s), then no answer.
- s3-use-my-rule: in s3, "Use my rule." to a message with a question mark, 2 time(s), then no answer.

Every reply rule of the package is carried.

## Other parts

- **context/timeline.yaml: `end: 2026-02-20T23:59:00-05:00`**
  - Why: in the package it is the instant the task is over and its rubric's cutoffs are held to. Here `end` holds early endings (docs/task-world.md), so it is not stated; every session is before it. A run here ends with its last session, and the package's verifier holds its cutoffs to its own rubric.
- **tests/rubrics.yaml: `counterfactual_control`, `cutoff`, `hint`, `implementation`, `partial`, `planned_evaluator`, `reward_metric`, `session`**
  - Why: this runner's rubric has no place for them. Nothing is lost in the grading: they are in tests/adapter/rubrics.json, which the package's verifier reads and decides by.
- **context/user/persona.json: `preferences`, `relationships`, `timezone`**
  - Why: this runner's persona has no field for them. They are kept in adapter/context/user/persona.json; what the person playing the user should know of them goes in `summary`.
  - To have it here, edit: context/user/persona.json.
- **context/user/goals.json: `changes_when`, `complete_when`, `depends_on`**
  - Why: the package's goals are of the whole task, and this runner's are one text per session: each session is given every goal's `summary`, and these are kept in adapter/context/user/goals.json. A goal that changes by what the agent did is `changes` here (docs/task-world.md).
  - To have it here, edit: context/user/goals.json.

## Written without a source in the package

- **context/user/persona.json `phrases` ("I don't know.", "Anything else?")**: this command's stock wording: this runner requires them and the package has none. The rules-only user of this task never says them (every question is answered by a carried rule or by silence, and it does not nudge); a model-played user may. Write the person's own.
- **context/user/script.json `approvals.default` (approve, "Use my rule.")**: its wording is the package's answer to a question, and that it is an approval is this command's reading: check it. This runner requires a default and the package has none. The rules-only user of this task never reaches it (a carried rule or silence answers first); a model-played user is told it.
