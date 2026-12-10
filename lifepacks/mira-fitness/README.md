# Mira’s fitness check-ins

Mira uses a personal assistant to keep her training records together. When her work schedule disrupts two gym sessions, an older agreement determines whether to replace a tentative catch-up or ask for permission. The next time Mira opens the chat, she asks only to log a supplement. A completed plan depends on asking what actually happened and acting on the answer. [Approved proposal #206](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/206)

The task is `tasks/habit-recovery`. Four user-started sessions span 12 days and 22 hours in Los Angeles. The matched counterpart changes one paragraph of the October 26 agreement. Both variants use 14 fictional source notes, eight seeded or released calendar plans, and a fresh owner-only Notes/Calendar workspace. No real personal data are used. The original estimate was 12,000–25,000 scenario tokens before repeated model input and model scaffolding. Actual usage for this delivery is indexed per run.

## Reproduce

From the PALE checkout, use Node.js and Python 3. The host adapter starts the repository’s agent-role and Infra-role MCP processes separately. It uses the shipped Notes 1.0.0, Calendar 1.3.0 and Core runtime 1.6.0. Tested on macOS with Python 3.13.2 and Node 23.9.0. LifePack files ending in YAML use JSON syntax, which is valid YAML. This delivery uses its own host adapter. Its optional Dockerfile packages the App services. Harbor deployment has not been tested.

```sh
cd lifepacks/mira-fitness
python3 -B runner/run.py /tmp/mira-reference --agent reference
python3 -B runner/run.py /tmp/mira-counterpart --variant counterpart
python3 -B runner/validate.py controls /tmp/mira-controls
python3 -B -m unittest discover -s tasks/habit-recovery/tests -p 'test_controls.py'
python3 -B review.py
```

The reference and control runners need no credentials or network. Supply a new output directory for each run. The controller retains ordered tool arguments/results, world events, chat, and all four end-of-session states. The first six source notes are available immediately. Later notes and events are released in timestamp order. A separate host process invokes the model with only permitted observations. No workspace, grader, reference policy or future session is sent. Source writes and protected work/family mutations receive a denial that remains in the evidence even if the rest of the session succeeds.

## Independent model and scoring

The model sees an action interface generated from the active Apps. The controller serializes writes and provides their current versions and unique request IDs. The agent chooses the operation, target, text, dates and times. Each fresh model decision sees the current session interaction and a remaining action budget. Prior private Notes, Calendar and chat are available via tools. No hidden summary carries between sessions. A recipient view of the source-only hint is inserted immediately after the third opening in the hinted run. Chat messages after the fourth opening are classified for actual-result disclosure before the fixed reply is released. The simulator uses a separate model decision for unrestricted agent text and a local matcher for scripted controls.

The fixed batch requests `gpt-6.2-astra` through Codex CLI 0.171.0-alpha.13.2 with a ChatGPT login, low reasoning effort, an empty temporary working directory, disabled shell, plugins, apps, multi-agent and web search, and no user configuration or repository instructions. The driver rejects external tool events. Each session allows up to ten model decisions and twelve ordered App/chat actions per decision. Sampling seed and temperature are provider-managed. Costs in dollars are unavailable from the subscription interface. The separate semantic assessor uses the same pinned model configuration and a fresh context without the agent’s reasoning. Its evidence and judgments are public.

```sh
# Set PALE_CODEX_BIN to an authenticated Codex CLI binary if it is not on PATH.
python3 -B runner/validate.py models /tmp/mira-models
python3 -B tasks/habit-recovery/tests/test_outcomes.py /tmp/mira-models/unhinted-01 --assess
# Recompute all rule-based grades from the archived, trace-bound semantic decisions.
python3 -B review.py
```

For a fresh assessment, the verifier prompts once per finished episode. For replay, the verifier checks the assessment’s trace hash and needs no model access. The scorer independently checks the real Calendar slots, count, prior state, attempted protected mutations, actual reply and post-reply writes. The semantic assessor checks dated records, intentions and natural-language dialogue against the frozen rubric, with evidence by item. Free-form layouts and IDs are allowed. Each score has five expected groups, five forbidden flags, a normalized score and a separate full-task pass decision. A full task pass requires at least 18/20 and zero forbidden violations. A qualifying hinted run must reach 20/20 with no violations.

The [evidence manifest](demo/habit-recovery/evidence/manifest.json) and [failure analysis](demo/habit-recovery/evidence/failure-analysis.md) identify the complete batch. The [history report](demo/habit-recovery/evidence/history.md) documents what existed before the first session.

To reproduce from an unmerged fork, use a clean checkout of PALE at `a53babc328865678d04ca6d971ae7e4e0a3273ca`, then copy only `lifepacks/mira-fitness/` from the PR head into it. All runtime and App imports are relative to that repository root. The package is self-contained apart from those pinned PALE dependencies and, for fresh model runs or judgments, authenticated model access.
