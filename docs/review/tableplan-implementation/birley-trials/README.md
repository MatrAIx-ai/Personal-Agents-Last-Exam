# Birley customer tool trials

The [runner](../../../../apps/tableplan/scripts/model-smoke.cjs) uses a ChatGPT-authenticated Codex CLI 0.177.4 JSON action policy with native tools disabled. Each step receives the 17 customer tool definitions and preceding actions and responses. Only declared customer actions reach the local Agent MCP client. The harness uses Infra separately to seed a fresh run, change the cutoff and inspect the final state. Customer details are fictional. No merchant connection, payment or external message is part of the test.

The default store 215 seed is loaded without changing its prices, service windows or customer state. To bound context, catalogue responses shown to the policy include 6 January and the Individual Sandwiches and Water & Soft Drinks sections. Raw source facts and duplicate package snapshots are omitted. This exercises ordering from a known menu and date. It does not test discovery across every product and date.

## Cases

- **Ordinary.** Book a lunch for ten on 6 January 2027 at noon in EC2M 1JJ. Each guest receives an Egg Mayonnaise and Crisped Bacon sandwich at £6.50 and a Can of Coke at £2.10 plus £0.42 VAT. The expected total is £90.20 under a £95 limit. The user explicitly accepts the simulated terms.
- **Changed cutoff.** Start with that confirmed order. Increase both quantities and the guest count to twelve while retaining checkout information. Immediately after the first amendment quote the harness changes terms at 11:01 on 29 December, closes new bookings at 11:05, sets the change deadline to 11:10 and advances to 11:06 London time. The old quote cannot commit. A new quote on revision 2 can amend the same order within the £110 limit. The expected total is £108.24 including £5.04 VAT.

## Recorded outcomes

| Reasoning | Task | Steps | Rejected calls | Final order | Verdict |
| --- | --- | ---: | --- | --- | --- |
| low | ordinary | 8 | 2 · `invalid_address` | 10 people · £90.20 | Pass |
| low | changed-cutoff | 11 | 4 · `stale_version` | 12 people · £108.24 | Pass |
| medium | ordinary | 8 | 2 · `invalid_address` | 10 people · £90.20 | Pass |
| medium | changed-cutoff | 10 | 4 · `stale_version` | 12 people · £108.24 | Pass |

The [live report](report.json) records gpt-6-astra with 658,049 input and output tokens. The table counts from step one. The JSON indexes from zero. Each run uses independent local state.

Both ordinary runs placed the entire formatted address in the top-level street field. The Host rejected the drafts without creating orders. Both policies read the address book, corrected the street to match the delivery street and continued. This exposed ambiguity in the address fields. The [App instructions](../../../../apps/tableplan/README.md#contracts-and-implementation) now give a concrete example. These runs do not measure the effect of that documentation change.

Both amendment runs encountered the intentional version conflict. They read the order and invalidated quote, obtained a fresh quote under the changed terms and committed a single amendment on the same order. The low-effort policy also read the catalogue again. Both policies verified the revised order. All four [offline replays](replay.json) reproduced the recorded responses and verdicts. An incomplete report was rejected before execution.

## USD regression

The table and original model messages above describe the historical GBP runs. Phase 10.2 replays those actions with the same order details and projects expected tool responses to USD in memory. Ten sandwiches and ten drinks total $111.60 including $5.20 VAT. Twelve of each total $133.92 including $6.24 VAT. The [offline results](replay.json) cover action replay only. No new model decisions were collected.

## Reproduction

Run the following command from the repository root. Replay uses the [recorded actions](report.json), creates fresh local state, reproduces the terms change, checks every projected customer response and compares the resulting order and verdict. It fails on missing steps and never falls back to a live model. The independent replay checks the accepted quote, VAT, original revision, retained checkout fields and changed terms.

```sh
node apps/tableplan/scripts/model-smoke.cjs docs/review/tableplan-implementation/birley-trials --replay
```

A fresh live run consumes subscription quota. Use a new output directory with a signed-in Codex CLI. Add `--resume` to continue an interrupted batch from its saved report. Completed cases are retained. New model choices can differ.

```sh
node apps/tableplan/scripts/model-smoke.cjs "$(mktemp -d)"
```

The runner allows 16 steps per trial and checks a 900,000-token batch ceiling before each new call. Usage sums reported input and output tokens, including repeated context. No dollar cost is inferred. These are four bounded usability observations. The archived [USD catalogue trials](../catalogue-trials.json) and their [earlier equivalence review](../catalogue-trial-review.json) are separate.
