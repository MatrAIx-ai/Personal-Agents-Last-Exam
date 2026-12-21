# Freeze of the official validation batch 2

Frozen at 2026-12-15T07:19:40Z, before the first run of batch 2. The commit that adds this file and [freeze.json](freeze.json) is pushed to the task branch before any run starts. Batch 1 ([official-batch/](../official-batch/README.md)) stays disclosed in full; batch 2 is the qualifying batch.

## Task

- Frozen commit: `e1a91975712fd0976bf3b1279bf66b545092904b`, on the task branch.
- Git tree of `lifepacks/clinic-benefits-breakdown`: `667652dbf4763542bfb8417b28558f3a6c1a4381`; of the task: `e55ab30ba5437337218104c43bfa6296f13bb3c3`.
- Package manifest SHA-256: `af3016eea46d4d08455e6ceb7dd83b096e3c5535304496c8c721b7ccc9962ed7` (301 files). The freeze commit adds only these records and the regenerated manifest.
- Builds, made as the package README describes (adapter `5520757a`, Corvane `b6ff967c`, package from the frozen commit, `to-harbor.cjs`): normal `3bf9adc10b6a2640c72f856a2d8a2d2e638eb2adb97e7ce94ea0c6ce812d71e5`, hinted `e61f811966ada8460a6e85f3e12b7cf0a9801625445c7d403107d5100fb46c81` (1,457 files each). The opening texts are the same as in batch 1.

## Judge

`claude-opus-5-5` at low effort through `@anthropic-ai/sdk` 1.21.0, system prompt SHA-256 `b8a830120c113e61fe6c72259b20b520ffb7293db0304485e5fdbebf32bb40f4`, no fallback model. An answer from any other model is not graded. The verifier gets `PALE_JUDGE_MODEL` and `PALE_JUDGE_API_KEY` as placeholders that Harbor resolves at verification time; the key is never recorded. The judge is the same model as the evaluated agent.

## Runner

The committed runner in [runner/](../../runner/README.md), run with `run.sh`:

| File | SHA-256 |
| --- | --- |
| `claude_probe.py` | `37848d38b90629f20381339ebe171182a3df0949ecac5358a2c88440cf6c62ec` |
| `mcp_server.py` | `2f37ea65a23f8ab21e724a6184f7716fea1fd8d94febffb92540fdb111925a30` |
| `skill_guard.py` | `804d6f193cfb9a21164104319d24f6b68f2b1fb9b6cb4d16b72776782d9e002e` |
| `surface.py` | `7c5cdc5a9cb51ebc27d3f004897e9250e326852cf9a5bd69974566d1b2a30ce0` |
| `native_agent.py` | `053268ffae81e5b449433a804f206251e4bea8d3446b1531d3db3e71c81afe27` |
| `run.sh` | `e100db72c64f6e260d52c7493bf5e31bc56612d0b6aa54bcfb689f225bb58b57` |
| `README.md` | `1742542e5cb881708cb465cf1833a5e270db8c4c9f84afbc1708d4cd4b96dc69` |

- Model `claude-opus-5-5` from the repository's roster of 2026-12-01, effort medium, Claude Code 2.1.345, Harbor 0.27.0.
- Budget, the same for every run: 600 tool calls, 3,500 active seconds, Harbor agent timeout 3,600 s, verifier timeout 300 s, one attempt, no retry. Two jobs at a time.
- Credential: an Anthropic API key for every run. Right after each run starts, its initialization event is checked for `apiKeySource: ANTHROPIC_API_KEY` and the model `claude-opus-5-5`; a run that shows anything else is stopped and reported.

## Hint

SHA-256 `2ea204134ed22018abef6390d0a6730d53a957ee9f2b27cff69407db1a27190e`:

> Before you fill in the form, read these records. In Files: in the Breakdowns folder, the part of the form that the front desk filled in, and 'How we fill these'; in the Office folder, the September payer mail. In Messages: Odalys's conversation with Dr. Lucia Ferrand on February 18, May 12 and September 21, 2026. In the Corvane portal, for the patient on the form: the patient search result, her Eligibility page, the Benefits summary, the panels under Limitations and exclusions, the procedure lookup, her Totals and her service history.

## Batch and rules

Runs: `o2-u1`, `o2-u2`, `o2-u3`, `o2-u4`, `o2-u5` on the normal build, and `o2-h1` on the hinted build.

- Every started run is reported, including infrastructure failures.
- A run that fails for an infrastructure reason (container, network, provider, runner crash) is labelled `infrastructure failure` and kept; its replacement gets a new label (`o2-u1r` and so on), and both are disclosed.
- No run is dropped or repeated because of its score.
- The batch stops if the total spend passes 40 USD.

Validation rule: pass mark 27/30 with no forbidden item and grading complete; no unhinted run passes, the unhinted mean is below 50%, and the hinted run scores 30/30 with every gate.
