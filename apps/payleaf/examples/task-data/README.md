# Task data

`seed.json`, `binding.json` and `policies.json` are input examples: a small history of one account, the people and accounts of the run, and the tools that the Agent may call. A task replaces all three through `env.load_seed`, with its own `virtual_now`. Loading is an Infra operation, so the Agent cannot do it. Edit the three files together, because the account and the owner in the seed must exist in the binding.

This seed is built for a clock of `2026-11-19T12:00:00-05:00`, so that the seven example events of the approved plan apply to it in time order. It holds 5 pay calendar entries (2 of them paid), 2 pay statements, 3 setting changes, 2 pay inquiries, 7 leave requests, 1 enrollment window with its election set, and 3 notifications. The open inquiry `inq-0006` and the pending vacation request `lv-0044` are the objects that the examples `ev-pl-420` and `ev-pl-430` name. The run of `ev-pl-401` writes the deposit `dep-0191` that `ev-pl-410` returns.

A seed may hold any part of the history, for example only the newest notifications, as long as it passes `validateSeed`. To check an edited seed, run `node dev/check-fixture.cjs examples/task-data/seed.json 2026-11-19T12:00:00-05:00` from the package folder.

## Set up one employee at a chosen time

Loading is an Infra step through `env.load_seed`, with the three files of a task folder and a `virtual_now`. To open the employee's page on such a run, from the repository root:

```sh
node apps/payleaf/examples/web.cjs --data task                                        # this folder at 2026-11-19T12:00:00-05:00
node apps/payleaf/examples/web.cjs --data task --task my-task --virtual-now 2026-12-01T09:00:00-05:00
```

`--task DIR` is a copy of this folder with your edits. The command prints the access link of the page.

`examples/employee-setup.cjs` shows the whole path and checks it in the GUI (9 checks). It copies this folder and gives the employee another name, job title, department and deposit account label (fictional, as all data here). It loads the copy at `2026-11-20T05:00:00-05:00` (or `--virtual-now TIME`) and opens the page. There it checks the employee's own name and job, the chosen day, the latest pay stub from the seed and the new account label. Then it applies one later dated event and checks the page again. Its pictures are in [`evidence/setup/`](../../evidence/setup/).

```sh
PAYLEAF_BROWSER_CHANNEL=chrome node apps/payleaf/examples/employee-setup.cjs
```

**What you can edit in `seed.json`:**

- **Profile:** `employment` (name, employee number, job title, department, start date, pay type, salary and the manager), `employer` (name, rules and holidays) and `preferences`. If you change the employee's name, change it in `binding.json` too, so that both files name the same person.
- **Pay settings:** `settings` (deposit accounts, tax withholding and retirement percent). Each pay statement keeps a copy of the settings it used, so the settings must equal the copy in the last posted statement. Change both together.
- **Starting history:** `calendar`, `statements`, `changes`, `inquiries`, `leave_entries`, `leave_requests`, `plans`, `windows`, `election_sets` and `notifications`. You can drop or add records, as long as `validateSeed` accepts the seed.

**Starting seed and later changes.** The seed holds every record that exists at `virtual_now`. No record may be dated after it: a statement posted after `virtual_now` is refused, so the start time must come after the newest record of the seed. A change after the start comes as a supported dated event through `env.apply_event`, at its own time, after `env.advance_time` has moved the clock there. The 7 event kinds are `payroll.run_posted`, `calendar.changed`, `deposit.updated`, `inquiry.answered`, `leave.decided`, `leave.adjusted` and `enrollment.opened`. For example, at the start time of the example, the latest pay stub is the one of 6 November. The pay of 20 November is not in the seed. It arrives with the event `ev-pl-401`, and after a reload the page shows it. The employee's own changes (leave requests, deposit changes and pay questions) are Agent tool calls on the page or through MCP, not seed edits.

To check an edited seed before you load it, run `node dev/check-fixture.cjs <your seed.json> <virtual_now>` from the package folder.
