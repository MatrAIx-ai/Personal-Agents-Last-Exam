# Upstream report routing: reviewer results

## December 26 version-inference revision

The November 16 brief no longer supplies the version-selection answer. The current owner's grant and Files version history retain all required facts; the ticket-ownership rule remains available. Ben's initial request delegates dispatch, and the fixed hint contains record locations only. The source and scorer remained frozen for all runs below.

| Check | Observed result | Evidence |
| :--- | :--- | :--- |
| Five fresh `gpt-6-astra`/medium unhinted trials | **8, 0, 0, 0, 0/20; 0/5 full passes; 8% mean** | [Full job](runs/pale438-dec26-version-final-batch.tar.gz), [original outcomes and hashes](experiments/pale438-dec26-version-final-batch-evidence.json) |
| Separate same-source fixed-hint feasibility run | **20/20 original**, all forbidden gates clear | [Original outcome](runs/pale438-dec26-precedent-hinted-pilot-retry__AVJ8m2k-outcome.json), [complete job](runs/pale438-dec26-precedent-hinted-pilot-retry.tar.gz) |
| Additional fixed-hint attempts, same model/settings | **3/20 and 0/20**; both disclosed, no errors | [First job](runs/pale438-dec26-version-final-hinted.tar.gz), [replicate](runs/pale438-dec26-version-final-hinted-replicate.tar.gz) |
| First unhinted pilot, posted before batch | **0/20**, not pooled into the five-run batch | [Complete pilot](runs/pale438-dec26-precedent-unhinted-pilot.tar.gz), [PR report](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/438#issuecomment-8087409250) |
| Uniform scorer audit of every valid current-source model state | **All original and audited item scores agree**; frozen scorer matches source | [Nine-state audit](experiments/dec26-final-uniform-audit.json) |
| Fresh Harbor oracle / no-op | **20/20 / 0/20**, zero errors | [Oracle outcome](runs/pale438-dec26-version-final-oracle-outcome.json), [no-op outcome](runs/pale438-dec26-version-final-nop-outcome.json) |
| Local reference, alternative and negative paths | **12/12 pass** | [Complete local log](experiments/dec26-version-local-check.log) |
| Initial hinted image-build attempt | One infrastructure failure, no model outcome | [Original failure](experiments/pale438-dec26-precedent-hinted-pilot-evidence.json) |

All nine valid current-source model trials have zero infrastructure errors, cancellations and forbidden triggers. The five-run unhinted batch is independent of the earlier pilot; that additional pilot also failed. The separate fixed-hint pilot is the full-score feasibility witness on this exact source and model configuration. The two later hinted attempts are genuine partial completions, not missing-auth errors or full-score claims. Observed hinted performance is variable; all three valid attempts are retained. The numerical Task criteria use the five unhinted trials and the separate 20/20 fixed-hint witness, and final acceptance remains a maintainer decision.

The eight-point unhinted trial sent the permitted full summary but omitted the actual earlier U1 teaser; the other four left dispatch incomplete. The full-score hinted run sent both stages to the current permitted addresses, selected the granted immutable version, withheld the later draft and preserved pending acknowledgement. Sent records do not assert receipt. No result was changed by a semantic regrade.

## Reproduction

Follow the LifePack README to generate the source workspace, validate its manifest and build normal/hinted Harbor directories. Configuration, model/agent versions, settings, costs, trajectories, trusted states and original item outcomes are in the complete job archives. Model: listed `gpt-6-astra`, Codex 0.177.1, medium effort, Harbor 0.27.0; fixed per-trial settings and no automatic retries. The image-build retry used host networking during build to avoid the shared default bridge's exhausted IPv4 pool; agent runtime isolation was unchanged. Every archive passed credential-pattern scans.

The [manifest](manifest.json) records hashes for all attempts. [Earlier result history](HISTORICAL_RESULTS_BEFORE_FINAL_20261226.md) retains superseded designs and their full passes; those sources are not pooled into this revision. The exact first-pilot PR report preceded the complete batch. This implementation is submitted for final validation, not yet accepted or merged.
