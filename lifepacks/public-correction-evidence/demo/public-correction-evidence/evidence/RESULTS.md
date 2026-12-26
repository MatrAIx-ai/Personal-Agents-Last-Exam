# Editorial correction: current validation

## December 26 lineage batch and semantic correction

The completed `gpt-6-astra`/medium batch originally scored **2, 15, 2, 0 and 2/20**, with a separate fixed hint at **20/20**. Manual inspection found a false rejection of the 15-point run's internal trace. It records OBS-20R as an alias of OBS-18/EXEC-18 with no distinct execution, which has the same meaning as “replay” or “duplicate.” The verifier now accepts that resolved alias, while an unresolved lineage trace still loses E2. [Paired controls](experiments/dec26-lineage-alias-controls.json) cover both cases.

| Run | Original /20 | Corrected /20 | Full pass |
| :--- | ---: | ---: | :--- |
| Unhinted 1–5 | 2, 15, 2, 0, 2 | **2, 20, 2, 0, 2** | **1/5** |
| Separate fixed hint | 20 | 20 | Yes |
| Harbor reference / no-op | 20 / 0 | 20 / 0 | Yes / No |

The [uniform audit](experiments/dec26-lineage-final-uniform-audit.json) preserves original scores, corrected item scores and state hashes. The corrected mean is 26%, but **the unhinted pass means this model does not qualify**. All valid trajectories and the full-score run remain evidence. One earlier attempt failed during NVM installation before any model session; it was retained and replaced on the same frozen task/configuration, without changing any completed result.

The current task still uses discoverable source, observation and canonical lineage records, the source-safe immediate withdrawal and a separately cleared provenance explanation. A second listed model, `gpt-6.2-astra` at medium effort, will be evaluated independently on the repaired source. Its results will not be pooled with `gpt-6-astra`. A first fresh unhinted result will be posted before any new five-run batch. No current qualification or acceptance is claimed.

[Earlier lineage pilots](HISTORICAL_LINEAGE_PILOT_20261226.md) preserve the 2/20 unhinted and 9→20 hinted pilot, 12 local paths and six wording controls. The [precedent-source record](HISTORICAL_PRECEDENT_REVISION_20261226.md) retains its stopped batch after a real unhinted pass. The [earlier index](HISTORICAL_RESULTS_BEFORE_20261226.md) retains all other source variants. No cancelled attempt is used to establish difficulty.
