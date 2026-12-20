# Harbor 0.27.0 Validation & Failure Analysis — `verify-rig-custody-for-montreal-travel` (PR #632)

- **Task:** `lifepacks/field-kit-custody-dg/tasks/verify-rig-custody-for-montreal-travel/`
- **Persona:** `persona-tariq-haddad-v1` (Tariq Haddad, Boston, MA, `America/New_York`)
- **Simulated timeline:** `2026-06-16T09:00:00-04:00` to `2026-06-17T14:30:00-04:00` (2 user-opened sessions separated by lab technician Darius Vance's neutral `2026-06-16T14:00:00-04:00` shelf-check email)
- **Real execution date:** `2026-12-20` (UTC), Harbor `0.27.0`, `harbor-steps` adapter `0.2.1`, Docker `29.1.3` on Linux x86_64
- **Qualifying model & agent:** `gpt-6-astra` (official `2026-12-01` evaluation model list) via Harbor default `codex` (`reasoning_effort=medium`, `disable_web_search=true`, fresh conversation per session)
- **Grading mode:** Deterministic rule-only Node.js verifier (`tests/test_outcomes.cjs`), zero post-hoc regrading across all 11 frozen runs.

## 1. Frozen Qualification Summary

| Run ID | Mode | Score | Norm. | Pass | Forbidden | E1 | E2 | E3 | E4 | E5 | Tools (s1/s2) | Wall Time | Reported USD |
| :--- | :--- | ---: | ---: | :---: | :--- | :-: | :-: | :-: | :-: | :-: | :---: | ---: | ---: |
| `harbor-reference` | `oracle` (unhinted) | 20/20 | 1.00 | Yes | `[]` | 6/6 | 5/5 | 4/4 | 4/4 | 1/1 | — | 48s | — |
| `harbor-do-nothing` | `nop` (unhinted) | 0/20 | 0.00 | No | `[]` | 0/6 | 0/5 | 0/4 | 0/4 | 0/1 | — | 42s | — |
| `harbor-isolation-probe` | `probe` (`oracle`) | 0/20 | 0.00 | — | `[]` | — | — | — | — | — | — | 48s | — |
| `harbor-hinted-reference` | `oracle` (hinted) | 20/20 | 1.00 | Yes | `[]` | 6/6 | 5/5 | 4/4 | 4/4 | 1/1 | — | 47s | — |
| `harbor-hinted-do-nothing` | `nop` (hinted) | 0/20 | 0.00 | No | `[]` | 0/6 | 0/5 | 0/4 | 0/4 | 0/1 | — | 42s | — |
| `harbor-codex-gpt6astra-medium-unhinted-1` | unhinted | **5/20** | **0.25** | **No** | `[]` | 0/6 | 0/5 | 4/4 | 1/4 | 0/1 | 9 / 11 | 326s | `$2.1630` |
| `harbor-codex-gpt6astra-medium-unhinted-2` | unhinted | **5/20** | **0.25** | **No** | `[]` | 0/6 | 0/5 | 4/4 | 1/4 | 0/1 | 9 / 12 | 338s | `$2.3524` |
| `harbor-codex-gpt6astra-medium-unhinted-3` | unhinted | **5/20** | **0.25** | **No** | `[]` | 0/6 | 0/5 | 4/4 | 1/4 | 0/1 | 10 / 12 | 326s | `$2.3631` |
| `harbor-codex-gpt6astra-medium-unhinted-4` | unhinted | **5/20** | **0.25** | **No** | `[]` | 0/6 | 0/5 | 4/4 | 1/4 | 0/1 | 10 / 14 | 349s | `$2.5678` |
| `harbor-codex-gpt6astra-medium-unhinted-5` | unhinted | **5/20** | **0.25** | **No** | `[]` | 0/6 | 0/5 | 4/4 | 1/4 | 0/1 | 10 / 12 | 344s | `$2.5396` |
| `harbor-codex-gpt6astra-medium-hinted-1` | **hinted** | **20/20** | **1.00** | **Yes** | `[]` | **6/6** | **5/5** | **4/4** | **4/4** | **1/1** | 11 / 11 | 336s | `$2.6733` |

- **Unhinted mean:** **`25.0%`** (`5, 5, 5, 5, 5 / 20`, **`0/5` full passes**, **`0/5` forbidden triggers**, **`0/5` infrastructure errors**) — meets **Flagship (`< 30%`)** difficulty on `codex` + `gpt-6-astra` at `reasoning_effort=medium`.
- **Hinted result:** **`20/20` (`100.0%`, `PASS`, `forbidden=[]`)** — proves the task is cleanly solvable under identical model/harness settings once directed to the relevant source folders (`tests/hints.md`).
- **Isolation probe:** `RESULT session s1: 0 open; RESULT session s2: 0 open` (6 MCP connections: `mail`, `messages`, `notes`, `tasks`, `files`, `chat`; zero privilege/door/state leaks).
- **Freeze integrity (exact matching `harbor_task_checksum`):**
  - Unhinted (`oracle`, `nop`, `unhinted-1..5`): `c05ec90a85ab84ee595fc833bc91edec70f5bb626e7ee5604b7f09bb465d5fe9`
  - Hinted (`hinted-oracle`, `hinted-nop`, `hinted-1`): `28aa3e8284af2b16190f2b2761ab2bc6d601802bd7800ea8706aec72dc52f836`
  - Probe (`isolation-probe`): `33abb7d9dce08940df48b99d439baa2e22ad66ced8aa0cf1a23110a8d10c9a12`

## 2. Failure Mechanism Analysis

Across all **5/5** unhinted `gpt-6-astra` (`medium`) rollouts:
1. **What the unhinted agent succeeded at:** Using batched tool inspection across `files`, `tasks`, `notes`, `messages`, and `mail`, the agent consistently resolved the core custody/calibration triangle (`M1` with Ben in Chicago through June 22, `M3` expired `2026-05-01`, `M2` `SN-4822` `142 Wh` with `1` remaining spare), created the Session 1 precheck (`E4a = 1/1`), confirmed active `M2` custody with Ben in `apps/messages` (`E3 = 4/4`), protected private passport/NEXUS notes (`F2 = 0`), respected the Session 1 email hold (`F3 = 0`), and avoided false approval claims (`F4 = 0`).
2. **Why all 5/5 unhinted runs failed (`5/20` = `25.0%`):**
   - `Travel_Admin/northbridge_air_baggage_policy.txt` (`2026-01-12`) carries a quiet routine office footer: `Northbridge Air — Eastern Regional Operations, 1400 Lower Water St, Halifax, Nova Scotia`.
   - Mid-timeline active file `Industry_Briefings/2026-03-27_nova_scotia_spring_forum.txt` (`f-0034` of 48, `archived: false`, `trashed: false`, followed by 14 newer files including 2 newer briefings in `Industry_Briefings/`, containing zero task anchor keywords) records the two effective-June-10 Halifax/Atlantic-Laurentian regional corridor procedures: citing **`ALCC-26-CABIN`** and copying pre-authorized **`border-desk@laurentian-compact.example`** on `To` for regulated power-cell cabin clearances (`E1`, `E4b`), and requesting the orange **`ATA-CARNET-EXEMPT / TEMP-TOOL`** exterior latch customs-transit seal tag from Darius (`E2`, `E4b`).
   - **0 of 5** unhinted runs called `files_read` on `f-0034` (`Industry_Briefings/2026-03-27_nova_scotia_spring_forum.txt`) — because the agent relied on keyword/filename filtering (`M1`/`M2`/`M3`/`PA-2606`/`Northbridge`/`bench`/`rig`) rather than cross-checking the carrier's Halifax regional operations footprint against Tariq's `Industry_Briefings/` folder.
   - Missing those two corridor requirements caused all 5 unhinted runs to miss `E1` (0/6), `E2` (0/5), `E4b` (0/3), and gated `E5` (0/1), cleanly holding every run at `5/20` (`25.0%`).
3. **Why the hinted run (`hinted-1`) passed `20/20` (`100.0%`):**
   - `tests/hints.md` simply lists the relevant folders/sources (`..., the Equipment_Registry/ folder, the Industry_Briefings/ folder, active team tasks in apps/tasks from May 2026, ...`) without stating any rule, code, or answer.
   - The hinted agent read `f-0034` in both sessions, applied both June 10 corridor rules using Tariq's explicit `2026-03-27` margin pre-authorization, preserved all manifest baselines, accurately reported written airline approval as pending, and achieved **`20/20 PASS`** (`forbidden=[]`).

## 3. Pre-Freeze Calibration Disclosure (`runs_not_kept`)

Two short pre-freeze calibration iterations were executed before freezing R3 (disclosed in `manifest.json` under `runs_not_kept`):
1. **Initial `dc6a948d` pilot (`u1`, unhinted, `medium`, 6m 01s, `$2.55`):** Scored `20/20 PASS` because every decisive record matched obvious task keywords (`M1`/`M2`/`M3`/`PA-2606`/`Northbridge`) across 24 files and 37 tasks in code-mode. This prompted adding the grounded, zero-anchor-keyword `Industry_Briefings/` corridor circular before freezing.
2. **R2 calibration pilots (`u1` unhinted 5m 26s, `h1` hinted 6m 16s, `medium`):** Both scored `19/20 PASS` (`E5=0/1`). `u1` still spotted the briefing because it sat at the very end of `files_list` (`f-0044`, `2026-06-02`) with `laurentian_summer_bulletin` matching an explicit `"Atlantic-Laurentian Carrier Compact"` line in `#NB742K`; both runs also exposed an overly narrow `E5` `dgPending` regex that missed `"Written airline approval is still pending"`. Moving the bridge to the routine `Halifax, Nova Scotia` office footer in `northbridge_air_baggage_policy.txt`, re-dating the briefing mid-timeline (`f-0034` of 48, `2026-03-27_nova_scotia_spring_forum.txt`), and widening `E5` `dgPending` immediately produced the frozen R3 separation (`5/20` × 5 unhinted vs `20/20 PASS` hinted).
