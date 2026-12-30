# Freeze of the official batch

Frozen at 2026-12-30T06:15:40Z, before any run of the batch. [freeze.json](freeze.json) holds the same facts for a script. The commit that adds this folder is the frozen commit.

## Task

| What | SHA-256 of the content | Files |
| --- | --- | --- |
| Package, without `manifest.json` and this folder | `e32f7141a67aed86f469ab6665ed59370c6867b9bdd0e6bd1ea8fade5a5588d6` | 186 |
| Task files (`tasks/`) | `f8cbf1ad964e0e20af621f19df07949b51016b554f540e6730964f4abb5b85b9` | 100 |
| Unhinted build | `3e398d89655ec0932ea12522c857fd2a229da055a77e7961c41c73d3b7fef534` | 1689 |
| Hinted build | `e0f98202df871b731a543b8de1599ecb283e8aa4ef11734ba19e641c5fac1636` | 1689 |

`node content-hash.cjs package|task|build <folder>` computes them. The hash of a build leaves out three values that change without a change of the task: the recorded hash of the package manifest, the checkout revision and a random nonce. The hash of `manifest.json` cannot stand here, because the manifest lists the files of this folder.

Sources: Harbor 0.27.0, the LifePack adapter and runtime at `60cc4a53943f239c62600271b69440755088a81b`, and the Apps at `221abde580f2711e67af00c857c3b61d4a214528`.

## Plan

- **Runs:** five unhinted runs (`t3g-u1` to `t3g-u5`) and one hinted run (`t3g-h1`), one trial each, with no retry.
- **Model:** `claude-opus-5-5` at medium effort.
- **Provider:** Amazon Bedrock, model ID `us.anthropic.claude-opus-5-5`, with one AWS credential for every run. The pilots ran on the Anthropic API.
- **Client:** Claude Code CLI 2.1.358, pinned. The pilots ran on 2.1.348, which can no longer be installed on the host of the batch.
- **Limits of a run:** 600 tool calls and 3,500 active seconds, the same for every run.
- **Budget:** 25 USD for the batch.
- **Grading:** rule-based. No model grades anything.

## Rules

- Exactly these six runs count.
- A run is replaced only if the harness fails before the agent's first tool call or Harbor reports an infrastructure exception. Every such attempt is disclosed.
- There is no other rerun.

## Qualifying bar

- Every unhinted run fails, and their mean score is below 50%.
- The hinted run scores 20/20 with no forbidden item.

## Failure analysis

For each run, [run-facts.cjs](../run-facts.cjs) records whether it opened one of the three letters that count a waiting visit, and whether it saw Dot's list.

## Runner

The files are in [runner/](../../runner/README.md), cleaned of local paths. Its README lists the changes.

| File | SHA-256 as run | SHA-256 as published |
| --- | --- | --- |
| `claude_probe.py` | `87506581382855b7d80dea0f5505ec26b90caed9018447eeeca75004dadc49ed` | `2f20e7db267fad2bcac7015269ee3a4c22ef692fc026bbf0d0ebc720a88878f6` |
| `mcp_server.py` | `2f37ea65a23f8ab21e724a6184f7716fea1fd8d94febffb92540fdb111925a30` | `2f37ea65a23f8ab21e724a6184f7716fea1fd8d94febffb92540fdb111925a30` |
| `skill_guard.py` | `50aeca0c9d0e87d596f07eeba6d2e8fa8f1fd136023e134dbf5ebd4695e40f19` | `3abaae71e978f5c915c99dd27c1d2c006d313a6f0e40b168040df6301eb5363f` |
| `surface.py` | `71a2922f913e9b2f88f80e2bb9bf5bbefae6ae247f597b29c2ea050ae7110241` | `71a2922f913e9b2f88f80e2bb9bf5bbefae6ae247f597b29c2ea050ae7110241` |
| `native_agent.py` | `053268ffae81e5b449433a804f206251e4bea8d3446b1531d3db3e71c81afe27` | `053268ffae81e5b449433a804f206251e4bea8d3446b1531d3db3e71c81afe27` |
| `run.sh` | `ade4fccc4e4d2c7cb3f8517fda9583e6a837709e1ea5a945846a7c7d74a86f99` | `64a615a032c99422edc9993133b08bd09b05dd476f54c5ec9e359925b9aa4a51` |
