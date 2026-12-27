# Model configuration pilots

All pilots used fresh three-session states under Harbor 0.27.0 and Codex 0.177.1. Complete original outcomes, trajectories, configuration and SHA-256 hashes are indexed in [RESULTS.md](RESULTS.md).

| Configuration | Unhinted | Approved fixed hint | Interpretation |
| :--- | ---: | ---: | :--- |
| `gpt-6.2-astra`, medium | 17/20, full pass | Not run | Fails unhinted difficulty |
| `gpt-6-astra`, low | 17/20, full pass | Not run | Fails unhinted difficulty |
| `gpt-6-astra`, minimal | Unsupported API setting | Unsupported API setting | Excluded; no task score |
| `gpt-6.2-astra`, low; abbreviated request and record-pointer hint | Not run | 0/20 raw, 12/20 audited | Archived source variant `9982987`; hinted feasibility still fails. The corrected scorer accepts a content-equivalent approved summary without a literal file name. |

The configurations are separate pilots, not a pooled qualification batch. No task or scorer change was made for the minimal-effort pair. Both calls returned API error 400: minimal is not supported by gpt-6-astra. Their Harbor zero metrics are not model-performance observations.
