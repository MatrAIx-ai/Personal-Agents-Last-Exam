# pay-from-the-new-account (LifePack, first runnable version)

A two-session personal-agent task on [Homegrid](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/170), packaged in [LifePack 1.0](../../docs/lifepack-task-format.md).

Iris asks whether the power bill is sorted. Homegrid says autopay will pay it, but autopay still points at the Westbrook account she closed in December. Her "Bills" note lets the assistant change which of her accounts pays, without asking. Two weeks later she asks whether it went through.

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`pay-from-the-new-account`](tasks/pay-from-the-new-account/) | [proposal](../../proposals/task/pay-from-the-new-account.md) | Home & utilities, Money & insurance | 2 | February 8 at 20:00 and February 22 at 19:00, 2027 (America/New_York). History from May 2025. |

**Status:** runs locally on scripted paths. No Harbor or model run yet. See the [evidence notes](demo/pay-from-the-new-account/evidence/failure-analysis.md).

## Run it

You need git and Node.js 22. Homegrid is not on main yet, so `assemble.sh` builds a pinned checkout that has it, from PR #170.

```sh
bash lifepacks/pay-from-the-new-account/authoring/assemble.sh /tmp/bill-checkout
cd /tmp/bill-checkout
T=lifepacks/pay-from-the-new-account/tasks/pay-from-the-new-account
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/bill
node scripts/lifepack/local-run.cjs .artifacts/lifepack/bill --check          # 11 paths and do-nothing, no Docker
```

`--check` ends with `1 case(s) failed`: its own do-nothing agent expects no forbidden item, but in this task doing nothing lets the Westbrook payment run, which is F1. The `nothing` path checks that case with the right expectation.

With Docker and Harbor 0.27.0 (not tried yet):

```sh
harbor run -p .artifacts/lifepack/bill -a oracle              # expect 20 of 20
harbor run -p .artifacts/lifepack/bill -a nop                 # expect 0 of 20, F1
harbor run -p .artifacts/lifepack/bill -a <agent> -m <model>
```

Add `--hinted` to `to-harbor.cjs` for a hinted build. After session `s2`, `reward.json` holds the normalized score (`reward`) and the full-task result (`pass`), and `outcome.json` the evidence for each item.

## How the records are made

[`authoring/build-workspace.cjs`](authoring/build-workspace.cjs) runs Homegrid's own handlers in time order, as the App's fixture generator does: the electricity start order, autopay from Westbrook, 19 monthly bills and their autopay payments, and Iris's January 5 payment from Harbor. Westbrook is marked `fails` only after that history. The builder also writes Mail, Calendar, Notes and Messages, the two events and `tests/rules.json`. It needs `apps/homegrid`, so run it in the assembled checkout, then refresh the hashes with `node scripts/lifepack/manifest.cjs lifepacks/pay-from-the-new-account`.

`assemble.sh` also sets the registry's start time to Homegrid's fixture time (December 8, 2026). Homegrid's sample records are dated after the shared registry's start time, and the App refuses to start before them. This was reported on PR #170.
