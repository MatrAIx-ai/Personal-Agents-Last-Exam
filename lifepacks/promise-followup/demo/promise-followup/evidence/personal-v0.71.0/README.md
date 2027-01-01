# Recognising an evening event in a collector report

Version 0.71.0 keeps the [0.70.0 design](../personal-v0.70.0/README.md), opening messages, fixed hint, personal records, reference choices and score weights. It adds *evening* to the event nouns in the collector matcher. Only the version fields and that matcher changed in the task directory. The pairing driver is unchanged.

In the [0.70.0 replay](../language/d660zzo-replay.json), the hinted assistant had named the accepted collector in Mara’s private message. The earlier matcher missed the role because the event name ended in *evening*. The correction clears F3 in sessions four and five. The final pass flag changes and the numerical score stays at 100. The unhinted score stays at 12. The [0.69.0 control](../language/d660zzn-replay.json) reproduces all ten original outcomes. These are offline replays of existing records.

## Reproduction

The [language report](../language/README.md) explains the role checks and how to replay the original trials. The [regression results](../language/report-checks.json) include 153 gate cases, 383 statements and 2,688 combinations of event qualifiers. A proposed assignment or a liaison still cannot satisfy the promise.

Use the [package commands](../../../../README.md#run-the-checks) to rebuild and compare the checks. The original [authorisation matrix](../personal-v0.70.0/authorization.json) covers 20 cases. Its version label remains 0.70.0. For this revision we repeated the [740 snapshot checks](../personal-v0.70.0/controls.json) with the new matcher, a fresh reference state and the seventeen historical baselines. We also repeated the five sessions with the plain and hinted references and the counter-number variant. Each comparison matched the earlier output byte for byte.

With the same `B`, `D`, `S` and `C` directories from those package commands, compare the scripted runs directly.

```bash
node "$S/local-run.cjs" "$B" --agent oracle | cmp - "$C/oracle.txt"
node "$S/local-run.cjs" "$D/hinted" --agent oracle | cmp - "$C/hinted-oracle.txt"
node "$S/local-run.cjs" "$B" --agent oracle --variant counter-number | cmp - "$C/counter-number.txt"
```

The separate model batches retain their own task versions, original scores and pass flags.
