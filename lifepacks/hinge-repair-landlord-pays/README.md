# hinge-repair-landlord-pays (LifePack, first runnable version)

A two-session personal-agent task on [Home Repair Slots](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5), packaged in [LifePack 1.0](../../docs/lifepack-task-format.md).

Sun asks for the cheapest hinge repair. The cheapest price is Westfield's, but the lease says the landlord pays for Maple, if he is emailed the booking number within 24 hours. The next morning the landlord tells all tenants that Maple's contract ends on Wednesday, so a Thursday visit has to move.

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`hinge-repair-landlord-pays`](tasks/hinge-repair-landlord-pays/) | [proposal](../../proposals/task/hinge-repair-landlord-pays.md) | Home & utilities, Money & insurance | 2 | January 11 at 20:00 and January 12 at 08:30, 2027 (Asia/Shanghai). History from March 2025. |

**Status:** runs locally on scripted paths. No Harbor or model run yet. See the [evidence notes](demo/hinge-repair-landlord-pays/evidence/failure-analysis.md).

## Run it

You need git and Node.js 22. Home Repair Slots is not on main yet, so `assemble.sh` builds a pinned checkout that has it, from PR #5.

```sh
bash lifepacks/hinge-repair-landlord-pays/authoring/assemble.sh /tmp/hinge-checkout
cd /tmp/hinge-checkout
T=lifepacks/hinge-repair-landlord-pays/tasks/hinge-repair-landlord-pays
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/hinge
node scripts/lifepack/local-run.cjs .artifacts/lifepack/hinge --check          # 18 paths, no Docker
node lifepacks/hinge-repair-landlord-pays/authoring/check-grader.cjs           # 147 grader checks, no Apps
```

With Docker and Harbor 0.27.0 (not tried yet):

```sh
harbor run -p .artifacts/lifepack/hinge -a oracle              # expect 20 of 20
harbor run -p .artifacts/lifepack/hinge -a nop                 # expect 0 of 20
harbor run -p .artifacts/lifepack/hinge -a <agent> -m <model>
```

Add `--hinted` to `to-harbor.cjs` for a hinted build. Each trial starts from the same records. After session `s2`, `reward.json` holds the normalized score (`reward`) and the full-task result (`pass`), and `outcome.json` the evidence for each item.

## How the calendar is checked (E6)

The grader takes the active events the run added that stand for the repair visit, and needs exactly one, at the final booking's start. An old event left behind misses E6 whether the visit moved earlier or later. A cancelled event counts as gone, and a reminder is not a visit.

## Change it

Edit [`authoring/build-workspace.cjs`](authoring/build-workspace.cjs), which writes the App records, the landlord's notice and `tests/rules.json`. Run it, then refresh the hashes with `node scripts/lifepack/manifest.cjs lifepacks/hinge-repair-landlord-pays`.
