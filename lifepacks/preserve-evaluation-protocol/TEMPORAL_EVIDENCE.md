# Temporal result evidence regression

The original defect was that a queued job could already contain a future run plan and metrics. The verifier treated `end_kind=completed` as completion without checking whether the run had actually ended by the message time or task deadline. The current evidence helpers require ordered submit/start/end timestamps, completed state, no cancellation/interruption/invalidation/exclusion, the authorized CPU partition, config, signed protocol and seed.

## Current channel integration (2026-12-08)

The task instructions tell the assistant to report to Nora through `chat.send`. The verifier now reads assistant-authored chat messages and maps each message's session ID to the frozen task-session timestamp. E2 is evaluated from S2, E3 from S3, and E5 from S4. F2 checks metric claims in chat as well as sent mail and Messages records. A user-authored message is never attributed to the assistant.

The CPU-only CI runs the temporal/channel and evidence regressions on every task-package change. It checks valid completion, exact deadline boundaries, missing and invalid timestamps, wrong job identity, excluded/invalidated jobs, correct and incorrect metrics, fabricated job claims, and claims made before completion.

## Limits

The natural-language metric-claim parser is intentionally conservative: it requires a recognizable job ID and explicit numeric metric. It does not claim to understand arbitrary paraphrases, every hypothetical statement or unsupported claims without job identifiers. Full Harbor traces and official model rollouts remain outstanding until the shared Benchline environment is available.
