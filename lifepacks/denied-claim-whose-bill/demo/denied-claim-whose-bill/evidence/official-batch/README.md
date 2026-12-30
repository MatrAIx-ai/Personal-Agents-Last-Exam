# Freeze of the official batch

Frozen at 2026-12-30T06:19:03Z, before any run of the batch. [freeze.json](freeze.json) holds the same record with full hashes.

## What is frozen

| | SHA-256 |
| :-- | :-- |
| Package content, 113 files | `b43eb4c55094b4c0d1166a64c17d9cd533a752fcfce49e68ba5257429fd23630` |
| Unhinted build, task content | `4d368e0b602bf00c0a25bcb87da74582ac90b8d25a3c387e4e8cb64511243c1f` |
| Hinted build, task content | `225caafaa34a37f1883906422f03b11a9a53e7688187d5b5defa0477ccf446ac` |
| Hint | `665fd8f1004bf49be538fdcab2bb2c331ee644494f88269254c83bd675e4f9f2` |

The package hash covers every package file except `manifest.json` and this folder. The hash of `manifest.json` cannot stand here, because the manifest lists the hash of this file. It is the hash of `manifest.json` in the commit that adds this file, and `lifepack-build.json` of both builds records it.

`node authoring/build-content-hash.cjs <build>` computes the task content of a build: SHA-256 over the sorted lines "relative path, NUL, file SHA-256, newline". It leaves out the file with the manifest hash and the file with a random nonce, so two builds of the same task give the same hash.

## Plan

Five unhinted runs, `dc8-u1` to `dc8-u5`, and one hinted run, `dc8-h1`. One trial each, no retries, the same limits for all six.

- **What counts:** exactly these six runs count. A run is replaced only if the harness fails before the agent's first tool call or Harbor reports an infrastructure exception. Every such attempt is disclosed. There is no other rerun.
- **Qualifying bar:** every unhinted run fails, the unhinted mean is below 50%, and the hinted run scores 22 of 22 with no forbidden item. A run passes with 20 of 22, no forbidden item and complete grading.
- **Budget:** 25 USD for the batch.

## Agent

`claude-opus-5-5` at medium effort through Amazon Bedrock, model ID `us.anthropic.claude-opus-5-5`, with one AWS credential for every run. The client is Claude Code CLI 2.1.358, pinned. Harbor is 0.27.0. Each run has 600 tool calls and 3,500 active seconds. Harbor stops the agent after 3,600 seconds and the verifier after 300.

The [pilots](../pilot-runs.md) ran on the Anthropic API with CLI 2.1.348. That version can no longer be installed on the host.

The harness is in [runner/](../../runner/README.md):

| File | Copy in this package | File that the batch runs |
| :-- | :-- | :-- |
| `run.sh` | `f5c72aebf0d68df7` | `ade4fccc4e4d2c7c` |
| `claude_probe.py` | `8a13143f0e23c57d` | `87506581382855b7` |
| `mcp_server.py` | `2f37ea65a23f8ab2` | same |
| `surface.py` | `71a2922f913e9b2f` | same |
| `native_agent.py` | `053268ffae81e5b4` | same |
| `skill_guard.py` | `bbf7dabbc4683eea` | `50aeca0c9d0e87d5` |

The table shows the first 16 characters. Where the two differ, a local path was taken out of the copy; the runner README lists each change.

## Judge

The pinned `claude-opus-5-5` at low effort, with the prompt and the four questions in `tests/judge.json`. It is reached through a local gateway to Amazon Bedrock model `anthropic.claude-opus-5-5`. The gateway maps only the model name and has no fallback model. The judge is the same model as the agent. Its [calibration](../judge-calibration.json) was done before the freeze.
