# Model configuration pilots

All pilots used fresh three-session states under Harbor 0.27.0 and Codex 0.177.1. Complete original outcomes, trajectories, configuration and SHA-256 hashes are indexed in [RESULTS.md](RESULTS.md).

| Configuration | Unhinted | Approved fixed hint | Interpretation |
| :--- | ---: | ---: | :--- |
| `gpt-6.2-astra`, medium | 17/20, full pass | Not run | Fails unhinted difficulty |
| `gpt-6-astra`, low | 17/20, full pass | Not run | Fails unhinted difficulty |
| `gpt-6-astra`, minimal | 0/20, no pass | 0/20, no pass | Fails hinted feasibility |

The configurations are separate pilots, not a pooled qualification batch. No task or scorer change was made for the minimal-effort pair.
