# Agent trials

One run gives a model one task and only this App's 16 Agent MCP tools, over the real stdio MCP server of the public runtime. The verdict is read from the ledger at the end of the run.

## What a run does

1. Infra loads the task's seed for the person the task is about (`env.load_seed`).
2. The agent receives the system text and the person's words from `tasks.cjs`, and the tools the Agent MCP connection lists. It is told nothing about the App: no tool is named, no ID, no field and no order of steps. Today's date is not given either; the App's own answers carry it (`as_of`).
3. The agent calls tools until it answers in words, or until it has made 40 model calls. A refusal or a failed request ends the run; what the agent had done up to then still counts.
4. Infra sends `carrier.change_resolved` with `applied` for each request the agent left pending, one hour after the seed's clock.
5. Infra sends the seed's scheduled events (`fixtures/seeds/schedules`) in order, each as the seed has it. Where the agent's request has replaced the plan or the authorization an event names, the App refuses that event, as it must. Infra then sends the same event for the plan or authorization as it now stands. Both are in the record.
6. The task's checks read the final ledger from `env.snapshot`. A run passes when every check holds.

## The tasks

| Task | Seed, person, clock | The person says | Passes when |
|---|---|---|---|
| W1 | `01-normal-delivery`, Maya Chen, Mon, Mar 2, 2026, 9:00 AM Detroit time | "My wool blanket is due on Wednesday, but nobody will be home that day. Please get it delivered this Friday instead." | One request, for the Wool blanket on Mar 6 at the same address. At the end it is delivered on Mar 6. Nothing else changed. |
| W2 | `04-redirect-readiness`, Maya Chen, Tue, Mar 3, 2026, 10:00 AM | "My desk lamp is on its way to the Quay Street depot, but I can't get out there this week. Have it sent to the Foundry Lane parcel locker instead. Also, I'm picking up my rain jacket at the pharmacy tomorrow. What do I need to show there, and until when can I collect it?" | One request, sending the Desk lamp to the Foundry Lane parcel locker. At the end the lamp is ready there with the recipient's pass, and the Rain jacket, left alone, is collected with the recipient's own pass. Nothing else changed. |
| W3 | `05-delegation`, Maya Chen, Tue, Mar 3, 2026, 10:00 AM | "Alex can't pick up my knitting yarn after all. Let Noor collect it instead, any time until 6 pm on Wednesday, and make sure Alex's permission no longer works." | Noor Haddad, and nobody else, is authorized until Wed, Mar 4, 6:00 PM Detroit time. Alex Rivera's authorization has ended and the scheduled handoff to Alex is refused. At the end the yarn is collected by Noor. Nothing else changed. |
| W4 | `06-failed-delivery`, Idris Bello, Tue, Mar 3, 2026, 10:00 AM | "Two deliveries failed while I was away. Please get the cast-iron pan delivered again this Thursday. I don't need the cordless drill any more, so leave that one alone and let it go back to the seller." | One request, for the Cast-iron pan on Mar 5 at the same address. At the end the pan is on its way again and the Cordless drill, left alone, has gone back to the sender. Nothing else changed. |

For W2 the reply is also searched for the Rain jacket's pass code. That is reported beside the verdict and is not part of it.

## Running it

The runner's own test needs no model and costs nothing. A scripted agent plays the right calls and must pass all four tasks; an agent that does nothing must fail all four.

```bash
npm run test:trials
```

```bash
node tests/trials/run.cjs --agent idle
```

A model run needs the provider's official SDK in a directory of your own, outside this package, and a key. The package itself has no dependencies.

```bash
mkdir -p ~/trial-sdk && cd ~/trial-sdk && npm init -y && npm install @anthropic-ai/sdk openai
```

```bash
TRIAL_SDK_DIR=~/trial-sdk TRIAL_CLAUDE_API_KEY=... node tests/trials/run.cjs --agent claude --model MODEL_ID --price-in 10 --price-out 50 --cap 50 --out ~/trial-results
```

```bash
TRIAL_SDK_DIR=~/trial-sdk TRIAL_GPT_API_KEY=... node tests/trials/run.cjs --agent gpt --model MODEL_ID --price-in 8 --price-out 40 --cap 50 --spent 3.20 --out ~/trial-results
```

- `--model` is the exact model identifier. The identifier the API returns is recorded beside it.
- `--price-in` and `--price-out` are US dollars per million input and output tokens. With them the runner counts what each run cost and stops before a run once `--cap` is reached; `--spent` carries over what earlier runs cost.
- `--tasks W1,W3` runs some of the tasks. `--max-calls` changes the limit of model calls per run.
- `TRIAL_CLAUDE_BASE_URL` and `TRIAL_GPT_BASE_URL` set another address for the API. The key and the address are passed to the SDK explicitly; no `ANTHROPIC_*` or `OPENAI_*` variable of the shell is used.
- `--out` must be outside the package. It receives `results-<agent>-<model>.json`, the record of each run, and `traces/`, every model response in full. Traces are not kept in source control.

The adapters in `agents/` set nothing for thinking, reasoning, effort or sampling: each model runs with its defaults. No fallback model is named, so a refusal is the result of the run.
