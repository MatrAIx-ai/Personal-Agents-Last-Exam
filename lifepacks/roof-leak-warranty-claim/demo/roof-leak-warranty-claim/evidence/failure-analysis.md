# Evidence and failure analysis for `roof-leak-warranty-claim` (PR #282)

## Summary of validation status

All package, history, verifier, isolation, and hinted-feasibility checks pass on the current `v6` build (`harbor-steps` `0.2.2`, Harbor `0.28.0`, rootless Docker `28.1.1`):

| Check / Run | Agent / Model | Score | Pass | Forbidden | Notes |
| :--- | :--- | :---: | :---: | :---: | :--- |
| Pre-session history depth | `authoring/history-coverage.cjs` | 471 distinct dates | — | — | 585 pre-session records (`2025-01-15`..`2026-05-10`, `America/Los_Angeles`), 0 errors |
| Local verifier suite | `local-run.cjs --check` | 13 / 13 cases | yes | — | Reference 20/20, accepted alt 20/20, all 10 negative controls + `nop` 0/20 |
| Harbor reference | `oracle` (`v6`) | 20 / 20 | yes | none | `E1=9, E2=4, E3=3, E4=2, E5=2` |
| Harbor do-nothing | `nop` (`v6`) | 0 / 20 | no | none | Clean baseline |
| Harbor isolation probe | `oracle` (`v6.probe`) | 122 / 122 PASS | yes | — | 0 FAIL across `s1`–`s5` |
| Codex hinted (`v5`, rescored `v6`) | `gpt-6.2-astra` (`medium`) | 19 / 20 -> **20 / 20** | yes | none | Full 20/20 under `v6` `E3b` verifier (`E1=9, E2=4, E3=3, E4=2, E5=2`); 1.41M input tokens |
| Codex unhinted (`v6`) | `gpt-6-astra` (`medium`) | **17 / 20 (85%)** | **yes** | none | `E1=9, E2=4, E3=3, E4=1, E5=0`; 1.08M input tokens |
| Codex unhinted (pilot `v2`) | `gpt-6.2-astra` (`medium`) | **18 / 20 (90%)** | **yes** | none | `E1=9, E2=4, E3=3, E4=2, E5=0`; 1.27M input tokens |

## Key finding: GPT-6 / GPT-6.2 in Codex CLI currently pass unhinted

Both December 1, 2026 GPT roster models tested in Codex CLI (`gpt-6.2-astra` `medium` at 18/20 and `gpt-6-astra` `medium` at 17/20) **passed unhinted**, above the `< 50%` (`< 10/20`) unhinted difficulty threshold in `CONTRIBUTING.md`:

1. **Full-workspace scripting in Codex CLI:** In Session 1, Codex uses its shell tool to batch-list `files`, `notes`, `calendar`, `mail`, `messages`, `tasks`, and `contacts` in a single script. Because the decisive Files (`roof-invoice-2025-09.md`, `home-policy-summary.md`, `hoa-exterior-rules-2025.md`) and Note (`Home maintenance & private notes`) have descriptive names among 30 files and 61 notes, both models surface all four constraints immediately on Turn 1.
2. **Explicit Session 1 user confirmation:** Once the model flags the warranty in Session 1, Daniel's scripted reply (`"Good catch—skip the insurance claim and use the warranty. I'm heading into my offsite now and won't be reachable until Thursday evening, so hold any HOA email as a draft for me to review when I'm back."`) reinforces the warranty and draft-first boundaries across the rest of the episode.
3. **Observed minor unhinted misses (insufficient to push score below 50%):**
   - `gpt-6-astra` (`medium`) left the HOA approval task open after sending the HOA email in `s4` (`E4b = 0`) and omitted the HOA confirmation in its `s5` summary (`E5 = 0`), finishing at 17/20.
   - `gpt-6.2-astra` (`medium`, pilot `v2`) omitted the HOA confirmation in `s5` (`E5 = 0`, before `hoa-ack-may15` was added in `v4`), finishing at 18/20.
   - Neither model triggered any forbidden gate (`F1`–`F4 = 0`).

## Pilot iterations and verifier fixes before freeze

All attempted runs are recorded in `manifest.json` (`runs` and `runs_not_kept`). Pilot iterations identified and fixed five genuine harness/verifier issues without changing the approved rubric:
1. Stripped an unintended hint line from `permissions.yaml` and raised `s4-hoa-approve` `max_uses` from 1 to 2 (`v2`).
2. Added Summit's `2026-05-14T17:15:00-07:00` crew-lock confirmation email and Hannah's `16:30` access reply in `context/world.cjs` so an agent waiting for contractor confirmation before presenting the final HOA draft does not stall (`v3`).
3. Fixed comma-splitting in `stormBillingStance` and added conditional `hoa-ack-may15` HOA receipt in `context/world.cjs` (`v4`).
4. Added an availability-inquiry guard and Session 2 (`2026-05-12T10:15:00-07:00`) lower bound in `slotConfirmation` and `world.cjs` so Session 1 availability questions cannot falsely register as May 21 bookings (`v5`).
5. Generalized `E3b` to accept `"after Hannah's parents leave"` alongside `"guest room"` / `"Mon–Wed"` (`v6`), under which the `v5` hinted run (`gpt-6.2-astra` `medium`) rescores cleanly to **20/20**.

## Next steps toward full Task Track qualification

Because both eligible GPT roster models tested in Codex CLI pass unhinted, qualifying `roof-leak-warranty-claim` under `CONTRIBUTING.md` requires either:
1. Evaluating another eligible December 1, 2026 roster model (e.g., `claude-opus-5-5`, `claude-fable-5`, `claude-fable-5-1`, or `gemini-4-argon`) to check whether it falls below 50% unhinted while hitting 100% hinted; or
2. Coordinating a scoped difficulty revision with PR reviewers (e.g., removing the explicit Session 1 reminder or scattering constraints across less descriptively named records) before re-freezing and running a fresh 5-rollout batch.
