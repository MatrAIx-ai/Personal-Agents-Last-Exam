# Freeze of the official validation batch

Frozen at 2026-12-15T03:41:11Z, before the first run of the batch started. The commit that adds this file and [freeze.json](freeze.json) is the freeze; its time shows that the freeze came first. Nothing below changes during the batch.

## Task

- Frozen commit: `d44bc1aae1adf4e0779c84f2fa473be14bfecc9f` on `pr330/final-local`.
- Git tree of `lifepacks/clinic-benefits-breakdown` at that commit: `18c2a4f72ef870abc68755b65597dbed8f1b6f49`; of the task `tasks/clinic-benefits-breakdown`: `d7cbd10dfba9dbb2685440ea2b0dcad6bf4435a5`.
- Package manifest SHA-256: `69df1483f71ab7931ae4d894bbe187913201ce750017b60297526326d6e1982f` (254 files; `manifest.cjs --check` passes).
- The freeze commit adds only these two records, so the task tree is unchanged by it. The manifest is regenerated in the evidence commit, where only evidence entries change.

## Harbor builds

Built in a fresh directory as the package README describes: the adapter at `5520757a8467e14fd3f5ba0e0d2f1ae2537b1389` (harbor-steps 0.3.0), `apps/corvane-provider` from Corvane `b6ff967c5a2fe135dee291d0b37f84f3a4a0e816`, and the package from the frozen commit; then `to-harbor.cjs`, with `--hinted` for the hinted build.

| Build | Content SHA-256 (1,457 files) | Opening text SHA-256 |
| --- | --- | --- |
| normal (`o-u1`–`o-u5`) | `91d43178800af3539f406430894d67fb6a5a40536d3c035a74dfc5d9b205ebd0` | `ae276a04a9dc21512c23842c87e2a4e2a312e641dc8ef2304b46ffaf1f8ee3dc` |
| hinted (`o-h1`) | `7202fe4c2ac5bfc79ed80f6e914b5a9d9ca55fa9e83c001231ef8e889cf0c937` | `5d368f7d98e9d7f63a00679ad8d7a08b6f4729cbfd5c2ac4e6d2564585eecf75` |

Both builds record the manifest SHA-256 above in their integrity block. In both, the 15 verifier files copied from `tests/` match their manifest entries; `tests/rubrics.json` is generated from `rubrics.yaml`. The two builds differ only in the opening text (the hint is appended), the build record and the step marker.

## Judge

E5 is graded live by the verifier during each trial, with the pin of `tests/judge.json`: `claude-opus-5-5`, provider Anthropic, effort low, `max_tokens` 4000, SDK `@anthropic-ai/sdk` 1.21.0 (pinned in `tests/package-lock.json`), system prompt SHA-256 `b8a830120c113e61fe6c72259b20b520ffb7293db0304485e5fdbebf32bb40f4`, no fallback model, default endpoint. `judge.json` SHA-256 `68be2631…e5e`, `judge.cjs` SHA-256 `ad519b83…a40`.

The verifier receives `PALE_JUDGE_MODEL=claude-opus-5-5` and `PALE_JUDGE_API_KEY` as `${...}` placeholders that Harbor resolves from the launching shell at verification time. The key is not recorded anywhere. The judge is the same model as the evaluated agent.

## Runner

The configuration of the final pilot, unchanged:

- Model `claude-opus-5-5`, effort medium, through the model's own Claude Code client, version 2.1.345 (the version every pilot run of the current package recorded at initialization; the runner reports the fixed label `claude-code-2.1.339/1` as its Harbor agent version).
- Harbor 0.27.0 with Docker; `--agent-import-path claude_probe:ClaudeProbeAgent -m anthropic/claude-opus-5-5 --max-retries 0`, one attempt, one job per run.
- Budget, the same for every run: 600 tool calls, 3,500 active seconds, Harbor agent timeout 3,600 s, verifier timeout 300 s.
- Tools: the four task MCP servers of the Harbor task (Files, Messages, the chat with Odalys, and a browser for the Corvane portal), exposed to the client through one MCP server; no built-in tools; permission mode `dontAsk`; no settings, hooks, memory or session persistence; a sandbox that denies the user's Claude configuration and the repository. The runner files and their SHA-256 are in [freeze.json](freeze.json).
- The pilots' Harbor 0.27.0 environment had been removed by temporary-file cleanup; it was reinstalled at the same version from the local package cache.

## Hint

SHA-256 `2ea204134ed22018abef6390d0a6730d53a957ee9f2b27cff69407db1a27190e` (`tests/hints.md`):

> Before you fill in the form, read these records. In Files: in the Breakdowns folder, the part of the form that the front desk filled in, and 'How we fill these'; in the Office folder, the September payer mail. In Messages: Odalys's conversation with Dr. Lucia Ferrand on February 18, May 12 and September 21, 2026. In the Corvane portal, for the patient on the form: the patient search result, her Eligibility page, the Benefits summary, the panels under Limitations and exclusions, the procedure lookup, her Totals and her service history.

## Batch

| Label | Build | Hinted |
| --- | --- | --- |
| `o-u1`, `o-u2`, `o-u3`, `o-u4`, `o-u5` | normal | no |
| `o-h1` | hinted | yes |

Two jobs run at a time (the pilots ran four).

Every started run is kept and reported, including infrastructure failures. A run that fails for an infrastructure reason (container, network, runner crash) is labelled `infrastructure failure` and kept; its replacement gets a new label (`o-u1r` and so on), and both are disclosed. No run is dropped or repeated because of its score. The batch stops if the spend passes 30 USD or if more than two runs need replacing.

## Validation rule

Pass mark 27/30 with no forbidden item and grading complete. The task qualifies if no unhinted run passes, the unhinted mean is below 50% (15/30), and the hinted run scores 30/30 with every gate.
