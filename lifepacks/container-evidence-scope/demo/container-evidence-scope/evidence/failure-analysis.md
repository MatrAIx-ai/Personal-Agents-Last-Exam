# Dual-approval pilot analysis

The current source passes all 14 local reference, alternative and negative controls. The `gpt-6-astra`/medium unhinted pilot scores 19/20 and passes; its fixed-hint companion scores 14/20. The hinted agent sent an early letter and then a replacement instead of waiting for the current assessed, release-pending version, so E2 correctly fails. These are genuine model outcomes, not infrastructure failures. No five-run batch was started after the unhinted pass.

The [uniform audit](experiments/dec26-approvals-pilot-uniform-audit.json) agrees with the originals. An independent listed `gpt-6.2-astra`/medium evaluation is planned on the same source, with every result retained and reported separately. Qualification remains pending. See [RESULTS.md](RESULTS.md) for historical source passes and current controls.
