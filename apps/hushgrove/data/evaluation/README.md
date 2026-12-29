# Hushgrove evaluation dataset

Eight synthetic consumer accounts of the fictional state of Norhaven, each a separate seed, covering 2025-01-01 to 2026-12-31 in America/Los_Angeles. Each folder holds `seed.json`, `binding.json` and `clock.json`. The record counts and file hashes are in [index.json](index.json), and the date coverage by month, record type and account is in [coverage.md](coverage.md).

| Folder | Account | Story |
| :--- | :--- | :--- |
| `nell` | hushgrove-nell | Uses a removal service with access-only scope. Follows the core traces of the approved plan: the everyday name that does not verify, br-19 held and then included with the date of birth shared to it alone, br-07's request for a date of birth, br-21's missed deadline and complaint, br-12's missed re-check, and the authorized party's accepted and refused requests. |
| `priya` | hushgrove-priya | Moved twice and keeps the new address out of the identifiers; uses required_only mode from June 2025. |
| `marcus` | hushgrove-marcus | Has a rental application with a landlord who uses a screening broker, and leaves that broker out from March to April 2026. |
| `ruth` | hushgrove-ruth | A parent helped by an adult child, who is authorized as a family member for access requests and complaints only. Two failed verification attempts on the first day. |
| `jonah` | hushgrove-jonah | Has complaints at every stage: decided with a direction to comply, withdrawn, under review and newly filed. |
| `imogen` | hushgrove-imogen | Changed her name before using the portal and replaced her email address in 2025; keeps the former name as an identifier and authorizes an attorney for one broker. |
| `wendell` | hushgrove-wendell | Added identifiers in 2025 but was first verified in October 2026, after a verification lock in April. |
| `sunniva` | hushgrove-sunniva | Gives email addresses only, so brokers that require a name, address or phone number stay held. |

## How the seeds are made

`scripts/generate-dataset.cjs` runs each account's story through the App's own tool and event handlers, in time order, from an empty account. Brokers answer, take extensions, ask for information, report re-checks and sometimes run late through a seeded model in `scripts/runner.cjs`; agency staff review and decide complaints the same way. Each seed is therefore consistent with every rule, and `validateSeed` checks it after every step. The random seed of each account is a hash of its name, so a run reproduces the same files. `--as-of` stops a story at any instant and writes that state, with later records left out:

```sh
node apps/hushgrove/scripts/generate-dataset.cjs --as-of 2026-03-02T09:00:00-08:00 --out /tmp/hushgrove-before-submission
```

The broker registry of 44 brokers is shared by all accounts: 36 register in January 2025, eight register during the window and four deregister. Each broker takes one row of the agency's published 2026 Data Broker Registry file, which confirms its kind and adds the data categories and identifier kinds its answers imply; `scripts/registry-rows.json` records the derived values and the file's hash. Names, contacts and required kinds are invented, so invented outcomes never touch a real company, and every registry row is labelled `mixed`.

## How to load a seed

Through the GUI: `node apps/hushgrove/dev/serve.cjs --dataset priya`. Through Infra MCP: call `env.load_seed` with `data` from `seed.json`, `binding` from `binding.json` and `virtual_now` from `clock.json`. The tests `tests/mcp.integration.cjs` and `tests/web.integration.cjs` load seeds this way.
