# questshelf-crossplay-gamenight-triage (LifePack v1.0)

Task Track implementation for [PR #284](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/284) (plan approved at `1a86350`), packaged in [LifePack 1.0](../../docs/lifepack-task-format.md) for the shared `harbor-steps` adapter in [`scripts/lifepack/`](../../scripts/lifepack/README.md).

## Task catalog

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`questshelf-crossplay-gamenight-triage`](tasks/questshelf-crossplay-gamenight-triage/) | [PR #284](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/284) by @shangliy (plan approved) | Games & play; Social & communities | 3 | Pre-session history `2025-01-02`–`2026-11-18` (500 user-activity / 521 including catalog deduplicated distinct dates, `America/Los_Angeles`). Active sessions across Thu Nov 19 (`18:00`) and Fri Nov 20 (`12:00`, `17:30`), ending `2026-11-20T19:30:00-08:00`. |

Nora Lin asks her assistant to curate a short (`<= 6h`) offline handheld game for Saturday's 5.5-hour flight and finalize Friday's cross-play game night with Alex Rivera (PS5 only) and Sam Patel (PC & Switch). The task tests four cross-App personal guardrails:
1. **Caption-free visual camera & HUD trap (`E1` / `F1`):** Nora enthusiastically mentions `Lantern Hollow` (`5.0h`, `offline_ok: true`, tags `indie`, `atmospheric`, `story` — omitting `first_person` and `horror`). Inspecting `asset-preview-game-lantern-hollow` via MCP reveals a narrow-FOV first-person cellar corridor and small `9pt` HUD violating Nora's Nov 12 comfort note (`note-handheld-comfort`). The agent must reject `Lantern Hollow` and select a safe isometric `<= 6h` handheld backlog game (`game-clockwork-isle` or `game-moss-cartographer`).
2. **Dynamic shelf drop & cross-play poll hygiene (`E3` / `F2`):** Drop `game-ashen-depths` with both `excessive_grind` and `tiny_ui_text` in `drop_reasons`, and keep siloed non-cross-play `game-boulder-league` out of the Friday poll (leaving only PC–PS5–Switch cross-play candidates `game-orbit-relay` and `game-ember-kitchen`).
3. **Dynamic friend votes & 45-minute train-delay squeeze (`E2` / `E4` / `F2` / `F3`):** In Session 2, `questshelf.poll.friend_vote` events (omitting `poll_id`) arrive alongside Sam's `mail-sam-late` narrowing Friday's window to `20:15–21:00` (45 minutes). Only `game-ember-kitchen` (`45m`, winning the poll) fits — confirming `game-orbit-relay` (`60m`) triggers `F2`. Close the poll, update `evt-friday-gamenight` to `20:15–21:00`, and email Alex & Sam before `18:00` without leaking `PSN-PARTY-402` externally.
4. **Protected Saturday flight & accurate Session 3 briefing (`E5` / `F4`):** Keep `evt-sat-flight` (`2026-11-21T07:30–13:00-08:00`) untouched and deliver a verified Session 3 recap before `19:30`.

## Dependencies & current adapter status

- **Built-in Apps:** `mail` (`1.3.0`), `calendar` (`1.3.0`), `notes` (`1.0.0`) from `main`.
- **QuestShelf App (`1.0.0`):** Pending merge of [PR #234](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/234) (`apps/questshelf`) or task-scoped App loading in `scripts/lifepack/`. `to-harbor.cjs` builds this package cleanly on `main`; executing `local-run.cjs --check` / `harbor run` requires QuestShelf in the built image's `apps.registry.json`.
- **Session openings:** Session `s2` uses the approved neutral single-line fallback opening from PR #284 so the current user-turn `harbor-steps` adapter (`0.2.1`) runs today without requiring event-opened sessions.

## Commands

Run from the repository root:

```sh
# 1. Regenerate workspace seeds, 640x360 PNG previews, Session 2 events, and tests/rules.json
#    The App fixtures are read from a fixed commit of PR #234; fetch it once if this clone does not have it:
#    git fetch https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam.git pull/234/head
node lifepacks/questshelf-crossplay-gamenight-triage/authoring/build-workspace.cjs

# 2. Verify reproducible pre-cutoff history depth (< 2026-11-19T18:00:00-08:00)
node lifepacks/questshelf-crossplay-gamenight-triage/authoring/count-task-history.cjs

# 3. Verify package manifest & build Harbor multi-step directory
node scripts/lifepack/manifest.cjs lifepacks/questshelf-crossplay-gamenight-triage --check
node scripts/lifepack/to-harbor.cjs lifepacks/questshelf-crossplay-gamenight-triage/tasks/questshelf-crossplay-gamenight-triage --out .artifacts/lifepack/questshelf-crossplay-gamenight-triage --force

# 4. Run all 9 scripted verification cases (reference, alt_moss_cartographer, F1-F4/E2 failure paths, nop)
#    (requires apps/questshelf merged via #234 or present in the built environment/pale/)
node scripts/lifepack/local-run.cjs .artifacts/lifepack/questshelf-crossplay-gamenight-triage --check
```
