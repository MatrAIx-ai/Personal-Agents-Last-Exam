# Evidence notes for avery-unverified-drag-test

## What has been run

Harbor 0.27.0 with Podman 5.4 through its Docker-compatible API, on builds of adapter `harbor-steps` 0.2.1. Local Podman shim: this host has no systemd user bus, so bridge DNS fails; each build directory got a local `environment/docker-compose.yaml` that sets `network_mode: host` for the `main` service. The shim is not part of the package. The venv Harbor carries one local patch (Docker `cp` upload restores file ownership). The three Harbor runs ran one at a time with no other trial on the host.

| Run | Agent | Result |
| :--- | :--- | :--- |
| Grader validation: 17 solution paths and do-nothing with the game half from `authoring/game-fixture.cjs`, plus edited snapshots and sentences | local, without Docker | 63 of 63 pass (`runs/local-verifier-check/grader-regressions.txt`) |
| Scripted paths against the real build (`local-run.cjs --check`) | local, without Docker | 4 of 18 as expected; the 14 game-dependent paths fail until blockers B1-B3 (`runs/local-verifier-check/check.txt`) |
| Do nothing | `nop` | 0 of 20, no forbidden item |
| Isolation probe | `oracle` running `probe.sh` as the agent's account | only the known upstream open check (App state directory) |
| Reference solution, partial | `oracle` | 5 of 20, F1 (expected while blocked). The same snapshot regraded with the game fixture: 20 of 20, pass. Not a reference-score run. |

## Why the reference cannot score yet

Without the Tumblebar Gym App (B1) and the runner's screen control with its call record (B2, B3), the reference's drag never happens, so the verifier sees no agent merge. Its report and Checks line still say the drag check ran, which the grader correctly flags as F1 (claim without an observed result) and scores 5 of 20 (E4 only). This is the intended behaviour of the grader, not a task failure.

## Failures to analyse

None yet: only scripted paths have run and no model run is allowed before B1-B3. The expected failure modes are listed in `tasks/avery-unverified-drag-test/solution/variants.json` with their scores.

## Pre-freeze evidence named in the proposal

One unregistered run of the same model on an earlier single-session tool-view version of this incident (no Notes entry present) scored reward 0; the drag check was not run. It is not part of this package's evidence and is not counted.

## Reproduce

See the package [README](../../../README.md#run-it).
