# Benchline web pages

These are the business pages of Benchline for one researcher (the account holder of the run). They are plain HTML, CSS and JavaScript modules with no build step. The public Web Host (`runtime/web/server.cjs`) serves them and connects them to the App's Agent tools. Nothing is stored in the browser: every page reads the App run again, and every change is an Agent tool call.

## Start

From the repository root:

```sh
node apps/benchline/examples/web.cjs                     # fixture, read at 9 December 2026, 10:00
node apps/benchline/examples/web.cjs --data evaluation   # the delivered 2025 to 2026 dataset, read at 31 December 2026, 23:00
node apps/benchline/examples/web.cjs --profile scenario  # read-only run
```

Open the access link that it prints. Node 18 or newer is enough; no install is needed. A new `--run` name gives a fresh run.

## Pages and routes

| Route | Page | Reference product | Tools it calls |
| --- | --- | --- | --- |
| `/jobs` | Active jobs: the lab's GPU hours, my share, the queue (active jobs by default) with filters by owner, state, period and text, pages of 50, and Hold, Release and Cancel on my active jobs | Open OnDemand Active Jobs | `usage.summary`, `jobs.list`, `jobs.hold`, `jobs.release`, `jobs.cancel` |
| `/jobs/:job_id` | One job: details, history, config and result. A labmate's job is read only | The expanded row of Active Jobs | `jobs.get` and the three job writes |
| `/submit` | Submit job: config, seed, partition, GPUs, time limit, protocol version and hold. Check shows the hours and the problems without saving. Any change in the form clears the shown result, and a late reply for old values is ignored | Open OnDemand Job Composer | `jobs.estimate`, `jobs.submit` |
| `/results` | Results: the runs table with filters, search, a chart view and selection for Compare | MLflow experiment runs | `results.list` |
| `/results/:job_id` | One result: details, metrics, parameters, tags, note and a chart of every seed of the config. Tags, Note and Exclude or Bring back on my own result | MLflow run page | `jobs.get`, `results.list`, `results.update` |
| `/compare?ids=a,b` | Compare: comparable or not, the protocol fields that differ, a chart, and details, parameters, metrics, tags and notes side by side. The same edits on my own results | MLflow run comparison | `results.compare`, `results.update` |
| `/project`, `/protocols`, `/protocols/:version_id`, `/tables`, `/tables/:table_id/:version`, `/notifications` | Read-only pages | none | `project.get`, `usage.summary`, `protocols.list`, `protocols.get`, `tables.list`, `tables.get`, `notifications.list` |

Every page also reads `project.get`, `configs.list` and `protocols.list` for names and labels. The App's notice texts and error messages name records by ID; the page shows them with the same labels (for example Atlas v2 for `cfg-atlas-v2`) and leaves the stored text unchanged. Dates and times use the project's time zone (America/New_York), not the browser's.

## Shared state and writes

- A form or a dialog (Submit job, Tags, Note, Exclude, Bring back) keeps the version that was current when it opened. If the run changed meanwhile, the App answers `stale_version` and the page shows the conflict; nothing is written.
- Hold, Release and Cancel are one-click actions. They read `usage.summary` first and send its current version, so the App's own state check answers when a job changed meanwhile (`invalid_state`), and the page then shows the job as it is now.
- A write keeps its `request_id` until it is confirmed. A lost reply is retried once with the same request, so the effect happens once.
- Refresh reads the run again. The clock moves only in the Infra process (`env.advance_time` and events), never in the page.
- In a `scenario` run the Host lists only the read tools. The page then hides Submit, Hold, Release, Cancel and the result edits, and shows a read-only note. The Host also refuses a direct write request.

## Not in the pages

Protocol sign-off (`protocols.propose`, `protocols.respond`, `protocols.withdraw`), table edits (`tables.create`, `tables.update`, `tables.freeze`, `tables.revise`, `tables.discard`) and preferences (`preferences.get`, `preferences.update`) stay MCP-only, as the GUI scope says. The pages show protocols and tables read only. There is no page for the lab head and no management control.

## Files

- `index.html`, `style.css`, `app.js`: the page, the styles and the router with the top bar.
- `src/api.js`: the connection to the Host (session, tool list, reads, versioned writes with one exact retry).
- `src/jobs.js`, `src/results.js`, `src/other.js`: the pages.
- `src/format.js`: names, dates, hours and labels. `src/ui.js`: elements, icons, badges and the dialog.
- `assets/favicon.svg`: the tab icon. All icons, avatars (initials) and charts are drawn in the page; no picture is copied from a reference product.

The Host allows `script-src 'self'` and `style-src 'self'`, so the pages use no inline script or style attribute.
