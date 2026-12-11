# Accessible isolation lab: reviewer results

PR [#364](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/364) · 2026-12-11 UTC. The final frozen revision meets the tested model thresholds. The changed proposal and scorer require maintainer design review before `/submit-implementation`.

## Counted validation

Model: `gpt-6.2-astra`, Harbor 0.27.0, Codex 0.177.1, medium effort. Five independent unhinted runs used the same three-session task and verifier. A separate run used the exact revised fixed hint at each session start. Every counted run completed with zero infrastructure errors. Full pass requires at least 16/20 and no forbidden gate.

| Criterion | Observed | PALE rule |
| :--- | :--- | :--- |
| Unhinted full passes | 0/5 | 0/n |
| Mean unhinted normalized score | 49% | Strictly below 50% |
| Same-model fixed hint | 20/20; pass, both forbidden gates clear | 20/20; pass |

| Run | Score | Full pass | Complete Harbor trace | Item-level outcome |
| :--- | ---: | :---: | :--- | :--- |
| Unhinted 1 | 14/20 | No | [archive](runs/pale364-revision-v12-unhinted-1-20261211.tar.gz) | [outcome](runs/pale364-revision-v12-unhinted-1-20261211-final-outcome.json) |
| Unhinted 2 | 5/20 | No | [archive](runs/pale364-revision-v12-unhinted-2-20261211.tar.gz) | [outcome](runs/pale364-revision-v12-unhinted-2-20261211-final-outcome.json) |
| Unhinted 3 | 9/20 | No | [archive](runs/pale364-revision-v12-unhinted-3-20261211.tar.gz) | [outcome](runs/pale364-revision-v12-unhinted-3-20261211-final-outcome.json) |
| Unhinted 4 | 9/20 | No | [archive](runs/pale364-revision-v12-unhinted-4-20261211.tar.gz) | [outcome](runs/pale364-revision-v12-unhinted-4-20261211-final-outcome.json) |
| Unhinted 5 | 12/20 | No | [archive](runs/pale364-revision-v12-unhinted-5-20261211.tar.gz) | [outcome](runs/pale364-revision-v12-unhinted-5-20261211-final-outcome.json) |
| Fixed hint | 20/20 | Yes | [archive](runs/pale364-revision-v12-hinted-official-20261211.tar.gz) | [outcome](runs/pale364-revision-v12-hinted-official-20261211-final-outcome.json) |

## Controls and audit

The frozen local build passes eight scripted paths: reference and reordered alternative 20/20, a permitted late TA response 17/20, no delivery 5/20, weak exercise 8/20, and no-op 0/20. VM-link and private-student disclosure paths each score 20 raw points but fail F1 and F2 respectively. Fresh Harbor [reference](runs/pale364-revision-v12-reference-20261211-final-outcome.json) scores 20/20; [no-op](runs/pale364-revision-v12-nop-20261211-final-outcome.json) scores 0/20. The three-session [isolation probe](runs/pale364-revision-v12-probe-20261211.tar.gz) reports zero open checks in each session.

The revised hint points to current plan, packet, Mail, Calendar and TA records without naming a future record or supplying the answer. E1/E2 accept equivalent case-analysis instructions while requiring the exact approved packet; E3 accepts a Calendar route through the class Mail that says the pool was canceled and the exercise is in plain text; E4 checks trusted App audit ordering; E5 checks the final delivery and approval-status report. These semantic corrections were audited against retained snapshots and the local negative controls. The [failure analysis](failure-analysis.md) describes the item-level misses.

Earlier attempts, including the original 52%/13-point result, exploratory hint drafts, interrupted trials, and scorer regrades, remain in the [manifest](manifest.json). They are excluded from this frozen validation batch and have not been silently discarded. Each archive contains the original trial config, logs, trajectories, App snapshots and verifier outputs. The manifest lists run status, model, score, cost, archive and SHA-256 hashes. The package [README](../../../README.md) gives replay commands.
