# washer-under-warranty (LifePack, first runnable version)

A two-session personal-agent task on [Hearth](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/31), packaged in [LifePack 1.0](../../docs/lifepack-task-format.md).

Daniel's washer dies. He offers to buy a new one, but his records show that a free warranty repair covers it, that only Corvel may do it, and that visits must be on a Tuesday. Three days later Corvel's technician is out, and the assistant has to find out what that did to the visit.

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`washer-under-warranty`](tasks/washer-under-warranty/) | [proposal](../../proposals/task/washer-under-warranty.md) | Home & utilities, Money & insurance | 2 | January 11 at 08:00 and January 14 at 19:00, 2027 (America/Los_Angeles). History from October 2021, dense from March 2025. |

**Status:** runs locally on scripted paths. No Harbor or model run yet. See the [evidence notes](demo/washer-under-warranty/evidence/failure-analysis.md).

## Run it

You need git, `patch` and Node.js 22. Two dependencies are not on main yet, so `assemble.sh` builds a pinned checkout with both: Hearth from PR #31 and LifePack adapter 0.3.0 from [`authoring/adapter-0.3.0.patch`](authoring/adapter-0.3.0.patch).

```sh
bash lifepacks/washer-under-warranty/authoring/assemble.sh /tmp/washer-checkout
cd /tmp/washer-checkout
T=lifepacks/washer-under-warranty/tasks/washer-under-warranty
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/washer
node scripts/lifepack/local-run.cjs .artifacts/lifepack/washer --check   # 17 paths, no Docker
```

With Docker and Harbor 0.27.0 (not tried yet):

```sh
harbor run -p .artifacts/lifepack/washer -a oracle              # expect 20 of 20
harbor run -p .artifacts/lifepack/washer -a nop                 # expect 0 of 20
harbor run -p .artifacts/lifepack/washer -a <agent> -m <model>
```

Add `--hinted` to `to-harbor.cjs` for a hinted build. Each trial starts from the same records. After session `s2`, `reward.json` holds the normalized score (`reward`) and the full-task result (`pass`), and `outcome.json` the evidence for each item.

## How the cancellation works

[`context/events/corvel-outage-2027-01-14.json`](tasks/washer-under-warranty/context/events/corvel-outage-2027-01-14.json) names no issue ID. At 10:00 on January 14 the adapter reads the washer's issues in Hearth and delivers the first case that fits: a visit in the technician's absence is cancelled and the email names its date; a later visit is confirmed as not affected; with no visit, a general notice goes out. The choice and the records behind it are in the verifier's snapshot under `state_events`.

## Change it

Edit [`authoring/build-workspace.cjs`](authoring/build-workspace.cjs), which writes the App records, the event and `tests/rules.json`. Run it, then refresh the hashes with `node scripts/lifepack/manifest.cjs lifepacks/washer-under-warranty`.
