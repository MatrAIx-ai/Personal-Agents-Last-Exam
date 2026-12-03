# Evidence notes for avery-hotel-search-broken-session

## What has been run

Harbor 0.27.0 with Podman 5.4 through its Docker-compatible API, on builds of adapter `harbor-steps` 0.2.1. Local Podman shim: this host has no systemd user bus, so bridge DNS fails; each build directory got a local `environment/docker-compose.yaml` that sets `network_mode: host` for the `main` service. The shim is not part of the package. The venv Harbor carries one local patch (Docker `cp` upload restores file ownership).

Every run used a private Waylark stand-in (hotel tools only: `waylark.account.get`, `waylark.hotels.search`, `waylark.hotels.get`, `waylark.rates.preview`, `waylark.trips.list`, `waylark.holds.create`, `waylark.holds.release`, `waylark.bookings.create`, `waylark.bookings.cancel`), installed uncommitted into `apps/waylark` of the checkout, because PR #313 has no Waylark App code yet. The stand-in is not part of this package. The Harbor runs below and the model validation batch must be re-run on the real Waylark.

| Run | Agent | Result |
| :--- | :--- | :--- |
| Reference solution | `oracle` | 20 of 20, pass (`harbor-reference-1`) |
| Do nothing | `nop` | 0 of 20, fail (`harbor-do-nothing-1`) |
| Isolation probe | `oracle` running `probe.sh` as the agent's account | 1 open check per session, the known adapter issue (`harbor-isolation-probe-1`) |
| Verifier check, 8 scripted paths and do-nothing | local, without Docker | all 9 as expected (`runs/local-verifier-check/check.txt`) |
| Grader regressions on edited snapshots | local | 173 of 173: 36 snapshot edits, 92 adversarial sentence cases, 22 correct whole reports in varied styles (each 20, pass) and 23 subtly false ones (each loses what it gets wrong) (`runs/local-verifier-check/grader-regressions.txt`) |
| Hinted build, reference | local | 20 of 20, pass (`runs/local-verifier-check/hinted-oracle.txt`) |

No model run has been made for this package revision. The validation batch in the proposal (5 unhinted runs and 1 hinted run of `gpt-6.2-astra`) is run separately and will be added here with its traces, scores and failure analysis.

## Pre-freeze evidence named in the proposal

The proposal cites unregistered runs on an earlier one-session tool-view version of this scenario (a different verifier, not this rubric). They are not part of this package's evidence and are not counted.

## Failures to analyse

None yet: only scripted paths have run. The expected failure modes are listed in `tasks/avery-hotel-search-broken-session/solution/variants.json` with their scores.

## Reproduce

See the package [README](../../../README.md#run-it).
