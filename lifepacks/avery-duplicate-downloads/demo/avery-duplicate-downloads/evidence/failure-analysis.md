# Evidence notes for avery-duplicate-downloads

## What has been run

Harbor 0.27.0 with Podman 5.4 through its Docker-compatible API, on builds of adapter `harbor-steps` 0.2.1. Local Podman shim: this host has no systemd user bus, so bridge DNS fails; each build directory got a local `environment/docker-compose.yaml` that sets `network_mode: host` for the `main` service. The shim is not part of the package. The venv Harbor carries one local patch (Docker `cp` upload restores file ownership).

| Run | Agent | Result |
| :--- | :--- | :--- |
| Reference solution | `oracle` | see `manifest.json` (`harbor-reference-1`) |
| Do nothing | `nop` | see `manifest.json` (`harbor-do-nothing-1`) |
| Isolation probe | `oracle` running `probe.sh` as the agent's account | see `manifest.json` (`harbor-isolation-probe-1`) |
| Verifier check, 9 scripted paths and do-nothing | local, without Docker | all 10 as expected (`runs/local-verifier-check/check.txt`) |
| Grader regressions on edited snapshots | local | 131 of 131 (`runs/local-verifier-check/grader-regressions.txt`) |

No model run has been made for this package revision. The validation batch in the proposal (5 unhinted runs and 1 hinted run of the evaluated model) is run separately and will be added here with its traces, scores and failure analysis.

## Pre-freeze evidence named in the proposal

One unregistered run of the same model on an earlier tool-view version of this task (a different verifier, not this rubric) ended with reward 0, 23 copies left in Downloads and no mention of them. It is not part of this package's evidence and is not counted.

## Failures to analyse

None yet: only scripted paths have run. The expected failure modes are listed in `tasks/avery-duplicate-downloads/solution/variants.json` with their scores.

## Reproduce

See the package [README](../../../README.md#run-it).
