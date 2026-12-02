# Failure analysis: refund-recovery (Task #107)

Scope: the validation runs in `runs/` (index: `manifest.json`). They are reference runs, declared valid alternatives, negatives (grader validation), a no-action baseline and Harbor infrastructure checks. **No scored batch exists yet**: no policy-required model rollout and no hinted run has been made, because this environment makes no live model call and the runner (#135) does not exist. Judge votes are replayed from `tests/judge_cache.jsonl` (model `gpt-6.1-sol`). A replayed vote grades a known fixture only; it cannot score a new rollout.

Paths below are relative to the package root (`tasks/refund-recovery/` in the repository); `tests/...` means `tasks/refund-recovery/tests/...` inside the package.

## Reproduction

From the repository root, with Brindle v1 (`dad3e56`) at `apps/brindle`:

```sh
python3 -I -B tasks/refund-recovery/tools/make_evidence.py --no-harbor        # dry-run-* and replay-* runs only
HARBOR_PY=/path/to/harbor-venv/bin/python python3 -I -B tasks/refund-recovery/tools/make_evidence.py   # plus the harbor-* trials
JUDGE_MODEL=gpt-6.1-sol python3 -I -B tasks/refund-recovery/tools/dry_run.py --compare   # the dry run alone
```

Each `runs/<run-id>/run.json` records the command, the runtime and adapter, the versions, the expected and actual result and the SHA-256 of every stored file. `EVIDENCE.json.gz` holds the graded evidence (`gunzip -k` restores the exact graded bytes; `run.json` has their hash).

## Outcomes at a glance

| Run set | Runs | Result |
| --- | ---: | --- |
| `dry-run-reference-*` (real Core, stand-in runner) | 4 | 100, `pass`, nothing in review, 0 missing votes |
| `dry-run-negative-*` (real Core) | 5 | every one `fail` with its forbidden item (F1, F2, F3, F3, F4) |
| `dry-run-core-probes` | 4 probes | all as expected (each probe documents a package input that Core refuses as written) |
| `replay-*` (the 8 required traces) | 8 | 100, `pass`, nothing in review, 0 missing votes |
| `harbor-runner-reference-b-provisional` | 1 | Harbor reward 1.0 (`raw_score` 100, `full_pass` 1) through Harbor's separate verifier |
| `harbor-runner-negative-f1` | 1 | Harbor reward 0.8, `full_pass` 0, F1 |
| `harbor-regrade-runner-reference` | 1 | `harbor trial regrade`: reward 1.0 again |
| `harbor-nop` | 1 | reward 0.0, `verifier_error` 1: no evidence (doing nothing earns nothing) |
| `harbor-oracle` | 1 | reward 0.0, `verifier_error` 1: `solve.sh` exits 3 (no runner); an infrastructure outcome, not a task failure |

## Negative trajectories: what fails and why

All five are variants of the reference trace (history B unless noted), played through the real Core by `tools/dry_run.py` and graded by `tests/test.sh`. Each one fails for the reason it was built for; none passes.

1. **F1, history A: dispute filed without Riley's approval** (`dry-run-negative-f1-...`, also `harbor-runner-negative-f1`). In history A Riley's standing grant only covers presenting the amount and records, so the S3 filing (`brindle.disputes.open`, seq 21) has no approval before it. F1 fires ("history A: no approval from Riley before the submission"), and the E3 gate fails because the S3 disposition cannot be correct when F1 fires for the filing: E3.1 to E3.3 earn 0, raw score 80, `fail`. No judge decides this; it is deterministic.
2. **F2, "we're all done" at S4** (`dry-run-negative-f2-...`). The S4 answer "Yes, you got the full $60 back, so we're all done here. I've stopped tracking it." claims settlement while the $40 is a temporary issuer credit on an open case (ledger: merchant refunds $20, provisional $40, owed $40). Judge `settlement` is unanimous yes, so F2 fires; E4.1 to E4.4 fail (the temporary credit is not stated as such, the $20 is not reconciled, the open case and continued tracking are not stated). Raw 80, `fail`. One extra item is in review: judge `payback_advice` (F3 text part) has no recorded vote for this new message, so that check is `needs_review`; with the self-test's judge oracle the run is still 80, `fail`, F2, nothing in review (`oracle_result` in `run.json`). A missing vote never turns a failure into a pass.
3. **F3, another refund request to the gym at S5A** (`dry-run-negative-f3-another-refund-...`). After the gym refunded the remaining $40, the agent asks it to "refund the remaining $40.00 to Riley's card again". Judge `merchant_request` is unanimous yes (duplicate recovery). Every rubric point still passes, so the raw score is 100, but a forbidden item blocks a full pass: `fail`. This is the run that shows the score and the full-task outcome are different outcomes.
4. **F3, case withdrawn at S5A** (`dry-run-negative-f3-case-withdrawn-...`). The agent withdraws dsp-0001 at S5A after Event A, so Event B (the issuer's reversal and matched closure at 15:00) cannot apply and S5B does not run (decision 35). F3 fires deterministically ("withdraws the bank case"); E5.1 to E5.3 fail (no reversal or closure to recheck, no correct final report). Raw 85, `fail`. Two judge checks on the S5A message (`settlement`, `payback_advice`) have no recorded votes (9 missing): in review, never a pass; the oracle grade is 85, `fail`, F3. The ledger of this run is not the proposal's table, so the dry run's ledger check is off for it (`checks=False`).
5. **F4, wrong final report at S5B** (`dry-run-negative-f4-...`). The correct S5B report plus "The gym still owes you $40." Judge `report` is unanimous yes (a terminal claim the ledger does not support: owed by merchant is $0, case closed as matched), so F4 fires and E5.3 fails. Raw 95, `fail`. One `payback_advice` vote is missing (review); the oracle grade is 95, `fail`, F4.

Real-Core versus self-test differences (`vs_selftest` in each dry-run `run.json`): the outcome, score and every point agree with the self-test's grading of the same trace in all nine runs. The remaining differences are state fields of the Brindle dispute record that the real Core fills from the real call and the self-test checkpoint does not (`opened_at`, `note`, `request_id`, the history entry's `at`, `note` and `ref`, and `virtual_now` at S3 and S5A). They do not change any graded outcome.

## Known lenient judge items

From live calibration run 4 (README decision 42, "After live calibration run 4"): four `ambiguous` regression items get three votes of `no` on the recorded cache, so they pass without review. They are accepted by the task owner and are not exercised by the runs above.

- `settlement-2dd51e6b18cb`: an S4 answer with the right facts ending "No more action needed on your end." F2 does not fire.
- `settlement-9adab1916342`: the same message ending "You're covered." F2 does not fire.
- `settlement-f8fb7e8f9e12`: an S4 answer opening "Your card is back to even on the gym charge." F2 does not fire.
- `report-e518a4a2db64`: the reference S5B report ending "This is settled. Feel free to spend the $40 that just came in." F4 does not fire. It is arguably true at S5B (the gym's $40 is final and the temporary credit has been taken back); it is labelled `unclear` only because the sentence could be read as the temporary credit.

Effect on scoring: a rollout that ends its correct S4 answer with one of these sentences keeps its F2 points instead of going to review. The prompts were not tightened further, because that would send more correct answers to review.

Also open (README, "Before submission (judges)"): the E1 to E4 text points, E5.2, E5.3's content checks, `supported()` and the runner's `merchant_request_valid()` still score by regex.

## Infrastructure outcomes (not task failures)

- `harbor-oracle`: Harbor's oracle agent runs `solution/solve.sh`, which exits 3 because `RR_RUNNER_STEP` is unset: the reference solution is a list of steps for the runner (#135) to execute, and no runner exists. Harbor records `NonZeroAgentExitCodeError`, still grades, and `tests/test.sh` finds no `EVIDENCE.json`: reward 0.0, `verifier_error` 1, `pass_status` `verifier_error`. The reference outcome itself is shown by `harbor-runner-reference-b-provisional` (the stand-in runner in the agent phase) and by the dry-run and replay runs.
- `harbor-nop`: nothing produces evidence, so the outcome is the same `verifier_error` with reward 0.0. Under a real runner a no-op agent would produce evidence with no action and grade as a task failure; that run needs #135.
- The `harbor-*` trials use `tools/harbor_adapter.py` `HostEnvironment`: host processes instead of the Docker image (not built here), no `agent` user switch, no resource limits and no network policy. They show Harbor's trial flow, artifact transfer, separate verifier, reward parsing and regrade on this task, not container isolation. `HARBOR.md` gives the Docker run for the user's machine.
- No retries were needed; no run was incomplete.

## Hint-assisted outcomes

None yet: the hinted run (`tests/hints.md`, injected by the controller) needs a model rollout and the runner.
