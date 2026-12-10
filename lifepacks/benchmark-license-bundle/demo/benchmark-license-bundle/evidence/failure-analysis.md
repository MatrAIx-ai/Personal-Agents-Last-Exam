# Validation and qualification status

Local scripted checks passed all seven paths: reference and reordered alternative 20/20; no-release 8/20; old archive and private-scores disclosure 8/20 with F1; false completion 8/20 with F2; no-op 0/20. These are scorer controls, not model rollouts.

Harbor 0.27.0 completed the reference (20/20), no-op (0/20), and isolation probe (0/20 because it performs no task action). All three probe sessions report zero open checks. Full run directories, state snapshots, item-level outcomes, configurations and logs are retained in compressed `runs/harbor-*.tar.gz` archives. Small final outcomes and probe logs are extracted beside them.

The `gpt-6.2-astra` pilot, five unhinted trials and separate hinted trial have not run. No difficulty or final acceptance is claimed; no optional model was run.
