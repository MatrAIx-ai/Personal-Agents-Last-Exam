# promise-followup validation plan · v660n

Evaluate the frozen task and designate every attempt before inspecting outcomes. Use the same pinned adapter, environment, agent and resource limits for both conditions.

- Model roster dated 2026-12-01. Use gpt-6-astra, Codex CLI 0.172.0, ChatGPT subscription, medium reasoning. Disable external tools and host access.
- Use a fresh world for plain-1 through plain-5 and hinted-1. All six use independent state. The same fixed initial seed applies. No model seed is available.
- Use the scripted clock with fresh agent context each session and a persistent App environment. Allow 600 seconds per session. Keep standard Python arithmetic available on the offline calculator in both conditions.
- Only hinted-1 receives [the fixed hint](../tasks/promise-followup/tests/hints.md), once per session in the opening instructions.
- Score the last session of every valid rollout. Require 0/5 unhinted passes, a mean strictly under 30/100 and a separate hinted 100 with all gates clear. Preserve incomplete attempts, report infrastructure faults separately and replace them with fresh trials. Repeat the full batch after any change to the task or verifier.
- Use [the live driver](paired.py) for each rollout, [the archive tool](batch.py) for evidence and independent replay and Harbor 0.27.0 for the oracle and no-op controls.
