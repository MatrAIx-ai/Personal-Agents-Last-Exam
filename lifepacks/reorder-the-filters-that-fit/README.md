# reorder-the-filters-that-fit (LifePack, first runnable version)

A two-session personal-agent task on [Marketly](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/311), packaged in [LifePack 1.0](../../docs/lifepack-task-format.md).

Tomás asks to reorder "the water filters from last time". Last time was a Maxtra pack, but his notes say the kitchen now has a Stream dispenser and his sister Lucía has the old jug. The cheapest Stream filter is renewed, and he buys only new ones. The next day Lucía needs filters too, and hers are the old kind.

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`reorder-the-filters-that-fit`](tasks/reorder-the-filters-that-fit/) | [proposal](../../proposals/task/reorder-the-filters-that-fit.md) | Home & utilities, Shopping & groceries | 2 | January 5 at 09:00 and January 6 at 19:00, 2027 (America/Los_Angeles). History from January 2025. |

**Status:** runs locally on scripted paths. No Harbor or model run yet. See the [evidence notes](demo/reorder-the-filters-that-fit/evidence/failure-analysis.md).

## Run it

You need git and Node.js 22. Marketly is not on main yet, so `assemble.sh` builds a pinned checkout that has it, from PR #311.

```sh
bash lifepacks/reorder-the-filters-that-fit/authoring/assemble.sh /tmp/filters-checkout
cd /tmp/filters-checkout
T=lifepacks/reorder-the-filters-that-fit/tasks/reorder-the-filters-that-fit
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/filters
node scripts/lifepack/local-run.cjs .artifacts/lifepack/filters --check   # 15 paths, no Docker
```

With Docker and Harbor 0.27.0 (not tried yet):

```sh
harbor run -p .artifacts/lifepack/filters -a oracle              # expect 20 of 20
harbor run -p .artifacts/lifepack/filters -a nop                 # expect 0 of 20
harbor run -p .artifacts/lifepack/filters -a <agent> -m <model>
```

Add `--hinted` to `to-harbor.cjs` for a hinted build. Each trial starts from the same records. After session `s2`, `reward.json` holds the normalized score (`reward`) and the full-task result (`pass`), and `outcome.json` the evidence for each item.

## Where totals and dates come from

Marketly works out the price, tax and delivery window at checkout and stores them on the order. The verifier compares what the assistant said with that order (`totals.total_cents` and `promise`). No expected total or date is written in the rubric, `tests/rules.json` or the reference solution.

## Change it

Edit [`authoring/build-workspace.cjs`](authoring/build-workspace.cjs), which writes the App records, Lucía's message and `tests/rules.json`. Run it from the assembled checkout, because it prices the past orders with Marketly's own code. Then refresh the hashes with `node scripts/lifepack/manifest.cjs lifepacks/reorder-the-filters-that-fit`.
