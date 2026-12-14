# Model configuration pilots

All pilots used fresh three-session states under Harbor 0.27.0 and Codex 0.177.1. Complete original outcomes, trajectories, configuration and SHA-256 hashes are indexed in [RESULTS.md](RESULTS.md).

| Configuration | Unhinted | Approved fixed hint | Interpretation |
| :--- | ---: | ---: | :--- |
| `gpt-6.2-astra`, medium | 17/20, full pass | Not run | Fails unhinted difficulty |
| `gpt-6-astra`, low | 17/20, full pass | Not run | Fails unhinted difficulty |
| `gpt-6-astra`, minimal | Unsupported API setting | Unsupported API setting | Excluded; no task score |

The configurations are separate pilots, not a pooled qualification batch. No task or scorer change was made for the minimal-effort pair. Both calls returned API error 400: minimal is not supported by gpt-6-astra. Their Harbor zero metrics are not model-performance observations.

## December 14 task-source trials

The exact brief-request, earlier-editor-conflict and editor-signoff source patches, five full Harbor jobs and corrected-score audits are indexed in [RESULTS.md](RESULTS.md). The unhinted editor variant regrades from 12/20 to a 17/20 full pass; the signoff variant has a 20/20 unhinted full pass. These variants are excluded from qualification and have not replaced the task source.
