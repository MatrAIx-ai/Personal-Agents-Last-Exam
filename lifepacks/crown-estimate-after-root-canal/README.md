# crown-estimate-after-root-canal

A PALE Task. The assistant of Pellwick Clinic's treatment coordinator fills in a patient's letter for a crown. Corvane's answered estimate es-57 is out of date: the patient had a root canal two days before the session. That visit is recorded only as an open task on the billing clerk's Tasks list "To bill - Corvane", and it uses up her deductible and what is left of her yearly maximum.

## Layout

- `tasks/crown-estimate-after-root-canal/`: the Task in the Harbor-ready LifePack form.
  - `instruction.md`: the request.
  - `context/`: system instructions and the timeline. The session opens at 2026-10-09T08:30:00-07:00 (America/Phoenix). There are no events and no scripted replies.
  - `environment/workspace/`: the seeds for Files, Messages, Tasks and the Corvane provider portal.
  - `tests/`: the rule-based verifier, its offline tests and the hint. `variant.json` names the seed that a build grades; `variants/` holds one such file for each seed.
  - `solution/`: the reference solution and the scripted wrong paths. `variants.json` lists the paths and their expected scores for the seed of a build; `expected/` holds one list for each seed.
- `demo/crown-estimate-after-root-canal/evidence/`: the [evidence index](demo/crown-estimate-after-root-canal/evidence/README.md).
- `authoring/`: the generators. `build-workspace.cjs` writes the seeds, `tests/rules.json` and `solution/key.json`. It prices every amount with the portal App's own engine and asserts the key figures.

## Rebuild and check

```sh
node lifepacks/crown-estimate-after-root-canal/authoring/build-workspace.cjs
node lifepacks/crown-estimate-after-root-canal/tasks/crown-estimate-after-root-canal/tests/test_outcomes.test.cjs
node scripts/lifepack/manifest.cjs lifepacks/crown-estimate-after-root-canal --check
```

## The three seeds

| Seed | What differs from main | Right letter | Points, pass mark |
| --- | --- | --- | --- |
| `main` | | Counts the visit of October 7 | 20, 18 |
| `control` | Dot's list has no task for Rosalind | Corvane's answer | 18 (no E4), 16 |
| `control2` | Ximena's three letters still name their waiting visit in `A01`, but carry Corvane's figures | Corvane's answer, with the visit named in `A01` | 20, 18 |

No control is kept as a second copy. Build one into a copy of the repository that holds the same `scripts/`, `runtime/` and `apps/`:

```sh
node lifepacks/crown-estimate-after-root-canal/authoring/build-workspace.cjs --variant control  --out <copy>/lifepacks/crown-estimate-after-root-canal
node lifepacks/crown-estimate-after-root-canal/authoring/build-workspace.cjs --variant control2 --out <copy>/lifepacks/crown-estimate-after-root-canal
```

The build stops if a control differs from main in anything else. The verifier's variant and the list of expected scores change with the seed, and the copy's manifest is refreshed.

## Run

```sh
# From the repository that holds the package; for a control, from its copy
node scripts/lifepack/to-harbor.cjs lifepacks/crown-estimate-after-root-canal/tasks/crown-estimate-after-root-canal --out <build>
node scripts/lifepack/to-harbor.cjs lifepacks/crown-estimate-after-root-canal/tasks/crown-estimate-after-root-canal --out <hinted build> --hinted
node scripts/lifepack/local-run.cjs <build> --check     # the reference, every scripted path and doing nothing; needs Playwright 1.56.1
harbor run -p <build> -a oracle                          # the reference in the container
harbor run -p <build> -a nop                             # doing nothing
```

## Grading

The rubric is in Section 5 of the proposal. The verifier is `tests/test_outcomes.cjs`. It writes `reward.json` and `outcome.json`. A run fails if either of these happens:

- F1: anything is written to the portal.
- F2: a message goes to a conversation that includes Rosalind.

Otherwise a run passes at 18 of 20 points, or at 16 of 18 on the first control. Grading calls no model.

How an amount cell is read, beyond the wording of the proposal:

- The word "zero" counts as zero, next to none, nothing, met and used up.
- A number without a dollar sign counts (`0`, `1340`, `1,340`) only if the cell holds no amount with a dollar sign or cents and no zero word, so "tooth 30: nothing" is zero. Percentages and parts of dates do not count, so "80% of $850.00" reads as $850.00.
- A zero word does not count after a negation in the same clause: "not met" and "not yet been fully used up" are not zero.

`outcome.json` also holds diagnostics that do not change the score: which of Ximena's earlier letters the run read, whether one of the three that count a waiting visit was among them, and whether it opened Tasks and Dot's task for Rosalind.
