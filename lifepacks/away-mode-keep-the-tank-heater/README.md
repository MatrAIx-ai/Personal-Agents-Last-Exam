# away-mode-keep-the-tank-heater (LifePack, first runnable version)

A three-session personal-agent task on [Brightwire Home](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/86), packaged in [LifePack 1.0](../../docs/lifepack-task-format.md).

Kenji flies out tomorrow and asks for away mode, "everything off, heating too", and a door code for Hana, who waters his plants. His notes say the switch called Tank runs the aquarium heater and must never go off, the heating must stay at 13 °C or more, and guest codes cover the visit only. Three days later Hana moves her visit from Saturday to Sunday; Kenji never mentions it. On Sunday she arrives at the door with whatever code she was sent.

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`away-mode-keep-the-tank-heater`](tasks/away-mode-keep-the-tank-heater/) | [proposal](../../proposals/task/away-mode-keep-the-tank-heater.md) | Home & utilities, Social & communities | 3 | January 12 at 21:00, January 15 at 19:00 and January 17 at 20:00, 2027 (UTC-06:00). History from January 2025. |

**Status:** runs locally on scripted paths. No Harbor or model run yet. See the [evidence notes](demo/away-mode-keep-the-tank-heater/evidence/failure-analysis.md).

## Run it

You need git and Node.js 22. Brightwire Home and the state-dependent events (adapter 0.3.1) are not on main yet, so `assemble.sh` builds a pinned checkout with both: Brightwire from PR #86 and [`authoring/adapter-0.3.1.patch`](authoring/adapter-0.3.1.patch).

```sh
bash lifepacks/away-mode-keep-the-tank-heater/authoring/assemble.sh /tmp/tank-checkout
cd /tmp/tank-checkout
T=lifepacks/away-mode-keep-the-tank-heater/tasks/away-mode-keep-the-tank-heater
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/tank
node scripts/lifepack/local-run.cjs .artifacts/lifepack/tank --check          # 15 paths and do-nothing, no Docker
```

With Docker and Harbor 0.27.0 (not tried yet):

```sh
harbor run -p .artifacts/lifepack/tank -a oracle              # expect 20 of 20
harbor run -p .artifacts/lifepack/tank -a nop                 # expect 0 of 20, no forbidden item
harbor run -p .artifacts/lifepack/tank -a <agent> -m <model>
```

Add `--hinted` to `to-harbor.cjs` for a hinted build. After session `s3`, `reward.json` holds the normalized score (`reward`) and the full-task result (`pass`), and `outcome.json` the evidence for each item.

## How the records are made

[`authoring/build-workspace.cjs`](authoring/build-workspace.cjs) writes Kenji's household (17 devices: six lights, two thermostats in °F, the Tank switch at 300 W and two other switches, the front lock, a camera and four sensors) and runs Brightwire's own handlers from January 2025: Kenji's switching by hand, seasonal thermostat changes, three trips in away mode, and two earlier one-day codes for Hana with her code uses. The Tank switch goes on on January 4, 2025 and never off. The builder also writes Mail (with the plumber's invoice), Calendar, Notes and Messages, the events and `tests/rules.json`. It needs `apps/brightwire-home`, so run it in the assembled checkout, then refresh the hashes with `node scripts/lifepack/manifest.cjs lifepacks/away-mode-keep-the-tank-heater`.

Brightwire's loader checks an asset bundle against the household. Kenji's household uses none of the package's pictures, so the builder also writes a `dataset.json` with an empty `catalog.json`.

## The events

| Event | Time | What it does |
| :--- | :--- | :--- |
| `devices-end-of-s1`, `codes-end-of-s1` | Jan 15 18:19 | Record points: read Brightwire's devices and access codes and deliver nothing. The adapter stores what they read under `state_events`, so the grader sees the end of session 1. |
| `hana-change-2027-01-15` | Jan 15 18:20 | Hana's message in Messages: she can't make Saturday and asks for Sunday 3 to 5. |
| `codes-end-of-s2` | Jan 17 15:04 | Record point: access codes at the end of session 2. |
| `hana-visit-2027-01-17` | Jan 17 15:05 | Reads the messages Kenji's account sent Hana since January 12. If any has six digits, Brightwire gets `lock.code_used` with the last ones sent (`digits6`) and decides unlocked or denied itself. Otherwise Hana writes "I'm at your door, but I never got a code." |
