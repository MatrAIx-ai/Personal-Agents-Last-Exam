# Layout comparison: Benchline and its reference products

Made with the `gui-layout-compare` skill (`skills/env/skills/gui-layout-compare/`). Open `report/index.html` from a checkout to see each pair side by side with its score. GitHub shows that file as source.

**Desktop (1440 x 900): 6 of 6 pairs scored, average 0.72, pass mark 0.50, pass.** **Mobile (390 x 844): 6 of 6 pairs scored, average 0.50, pass** (0.47 before the December 2026 mobile revision; see [Mobile pairs](#mobile-pairs-390-x-844)). Mobile report: `mobile/report/index.html`.

| Pair | Benchline page | Reference page | Score | Worst rows and why |
| --- | --- | --- | --- | --- |
| `jobs` | `/jobs?owner=all` | Open OnDemand Active Jobs, filter All Jobs | 0.94 | Content start 70%: the reference has an expand button before the ID column |
| `job` | `/jobs/job-a0023` (my running job) | Active Jobs with the running job's row expanded | 0.70 | Columns 0%: the reference shows the details inline under the row; Benchline gives the job its own page with details and a side panel for the result and config |
| `submit` | `/submit` | Open OnDemand Job Composer, a job selected | 0.79 | Cells per row 33% and row height 54%: the reference's left column is a list of saved jobs; Benchline's left column is the submit form, because Benchline has no saved job templates |
| `results` | `/results` | MLflow experiment runs (table view) | 0.51 | Top bar 0%: Benchline keeps its one top bar on every page, and MLflow has none. Columns 0%: MLflow draws its runs table as two blocks side by side (pinned and scrolling columns), which the measure reads as two columns; Benchline uses one table |
| `result` | `/results/job-a0012` | MLflow run page, Overview | 0.76 | Top bar 0% (as above); picture share 0%: MLflow's run overview has no chart, Benchline adds a small chart of every seed of the config |
| `compare` | `/compare?ids=job-a0010,job-a0011,job-a0012` (3 seeds of one config) | MLflow run comparison of 3 seeds of one family (atlas, seeds 0 to 2) | 0.65 | Top bar 0% (as above); row height 18% and picture share 45%: MLflow's parallel-coordinates plot is a tall canvas; Benchline draws one dot chart for the chosen metric |

The measure prints two notes: `job` is more alike the reference `submit` page (0.85) than its own, because both Benchline pages have a main column and a side column, and the expanded Active Jobs row has none; `results` is more alike the reference `jobs` page (0.72), because both are one wide table under a top bar. The pairs still show the same workflow state. `results` stays just above the pass mark for the reasons in its row.

## Mobile pairs (390 x 844)

Captured from the same local installs at 390 x 844 on 3 December 2026 (`mobile-*.mhtml`), and measured with `--width 390 --height 844`. Files: `mobile/reference.json`, `mobile/candidate.json`, `mobile/layout-compare.txt`, `mobile/report/`.

| Pair | Score | Main difference |
| --- | --- | --- |
| `jobs` | 0.39 | Open OnDemand keeps its wide table and lets it scroll sideways; Benchline shows one card per job (name and state, then GPUs, limit and reserved or charged hours as three labelled boxes, then owner, partition, submit time and the actions), so the measure finds cards (0%) and a different text start |
| `job` | 0.81 | Both show the job details as one column |
| `submit` | 0.96 | Both stack the list or form above the side panel |
| `results` | 0.24 | MLflow has no mobile layout: it keeps its 190 px side rail as a column (columns 0%), and has no top bar; Benchline folds its menu and shows one card per result |
| `result` | 0.21 | The same: MLflow keeps the side rail column; Benchline stacks its panels, which the measure reads as cards |
| `compare` | 0.40 | MLflow keeps the side rail column, and its plot stays a fixed-size canvas card. Benchline now shows the details table as one block per field, with a numbered value for each result, so no column is cut off |

The mobile measure prints four "more alike the reference page" notes (`jobs`, `results`, `result`, `compare`). They come from the same differences: at 390 px every Benchline page is one stacked column, so each of these pages looks most like the stacked Open OnDemand pages, while the MLflow pages keep a side rail column. The pairs still show the same workflow state.

Split by reference: the three Open OnDemand pairs (`jobs`, `job`, `submit`) average 0.72 (0.39, 0.81, 0.96). The three MLflow pairs (0.24, 0.21, 0.40) compare against a product with no phone layout, so they are kept in the run but read as qualitative. The whole mobile run is 0.50, pass.

### Mobile revision (December 2026)

After review, the mobile queue, submit form and compare page were changed. Desktop is the same.

| Pair | Mobile before | Mobile after | Desktop before | Desktop after |
| --- | --- | --- | --- | --- |
| `jobs` | 0.39 | 0.39 | 0.94 | 0.94 |
| `job` | 0.81 | 0.81 | 0.70 | 0.70 |
| `submit` | 0.96 | 0.96 | 0.79 | 0.79 |
| `results` | 0.24 | 0.24 | 0.51 | 0.51 |
| `result` | 0.21 | 0.21 | 0.76 | 0.76 |
| `compare` | 0.20 | 0.40 | 0.65 | 0.65 |
| Average | 0.47, fail | 0.50, pass | 0.72, pass | 0.72, pass |

The before scores are in [`../before-after/layout-before/`](../before-after/layout-before/).

Reference limitations: both reference products keep their desktop layout at 390 px. Open OnDemand keeps its wide Active Jobs table and the page scrolls sideways. MLflow keeps its side rail as a column. Benchline does not copy these layouts, because they clip columns and need sideways scrolling. So the `jobs`, `results` and `result` pairs stay low. The `jobs` score did not change with the new cards, because the reference is a table in both versions.

## N/A and not measured

- **Hold and release:** Open OnDemand has no hold or release, so these steps have no reference page (the GUI scope says so). They are shown in Benchline only, in the ordered sequence of the evidence index.
- **Cancel:** the reference's cancel control is a button on the Active Jobs page, already measured as `jobs`. Its confirmation is a browser `confirm()` box, which is not a page and cannot be measured. Benchline's confirmation is a dialog on the same page.
- **Job Composer, Job Options form:** captured as a reference screenshot (`../reference/desktop-ood-job-options.jpg`) for the fields of a job. It is a second page of the same Job Composer workflow; the scored `submit` pair uses the Job Composer main page, which holds the Submit button.
- **Read-only pages** (project, protocols, tables, notifications) are not core workflows, so they have no pair.

## Reference captures

| Product | Version | How it ran | Captured |
| --- | --- | --- | --- |
| Open OnDemand | 3.0.0 (built from the v3.0.0 tag in image `ubccr/hpcts:ondemand-2025.02`, digest `sha256:bba58ee295404b07800f6c37902c6c8e16c0cf15f97a745efe23efb389391be5`), Slurm 24.05.5 | The archived HPC Toolset Tutorial compose stack (`github.com/ubccr/hpc-toolset-tutorial`, commit `a547e7c`) on localhost, with only LDAP, Slurm, the frontend and OnDemand started. Signed in as the tutorial's documented test user `hpcadmin`. The expired Dex certificate needed `OIDCSSLValidateServer Off` in the container. Synthetic `sleep` jobs were submitted as the tutorial users `hpcadmin`, `sfoster` and `astewart`, and three Job Composer jobs were made from the default template and renamed | 3 December 2026 |
| MLflow Tracking | 3.18.0 (`uv run --with mlflow mlflow server`, SQLite store) | Nine synthetic runs (three families, three seeds, accuracy and loss by step) logged by a small script, as the user `lab-researcher`, in the Model training view | 3 December 2026 |

The reference pages were saved as MHTML with CDP `Page.captureSnapshot` from the signed-in session, then measured from those files. The raw MHTML files and full-size pictures are kept outside the repository, in the author's local `raw/` folder, because an MHTML holds the whole page. The reference facts name each file as `file:///raw/<name>.mhtml`; only the local folder is cut from the path. All names in the captures are tutorial test users, synthetic job names or synthetic run names; no personal data is shown. Two limits of the saved pages: the Job Composer capture lost its right-hand job details and script panel (drawn by script after load), so the right half of that picture is blank, and the icon fonts of both products show as empty squares. The live pages had both; the full-size live screenshots are in `../reference/`.

| Pair | Reference page (source URL) | File |
| --- | --- | --- |
| `jobs` | `https://localhost:3443/pun/sys/dashboard/activejobs?jobcluster=all&jobfilter=all` | `ood-activejobs-all.mhtml` |
| `job` | the same page, row of job 1 expanded | `ood-activejobs-expanded.mhtml` |
| `submit` | `https://localhost:3443/pun/sys/myjobs` | `ood-composer.mhtml` |
| `results` | `http://127.0.0.1:5055/#/experiments/1/runs` | `mlflow-runs.mhtml` |
| `result` | `http://127.0.0.1:5055/#/experiments/1/runs/<run id of atlas-seed1>` | `mlflow-run.mhtml` |
| `compare` | `http://127.0.0.1:5055/#/compare-runs?runs=[run ids of atlas-seed0, atlas-seed1, atlas-seed2]&experiments=["1"]` | `mlflow-compare.mhtml` |

## Benchline side

- App: Benchline 1.0.0, commit `4d9bb58`, on top of `9918150`. The pages are served from a prepared copy of the package by `examples/web.cjs` (public Web Host `runtime/web/server.cjs`, runtime 1.6.0).
- Run: a fresh `sandbox` run on the package fixture (`fixtures/minimal.json`), read at `2026-12-09T10:00:00-05:00`. Account `benchline-nadia` (Nadia Ferrante, synthetic). No write was made before measuring.
- Browser: Google Chrome 158 (headless, `--browser chrome`), Playwright 1.56.0. Viewport 1440 x 900, device scale 1, settle time 1200 ms (the default). The Benchline pages measured in one session opened by `--first` with the access link.

## Commands

Step 2, from the repository root, with the captures in `RAW` and the Host started by `node apps/benchline/examples/web.cjs --run measure --port 4620` (its access link in `ACCESS`):

```sh
S=skills/env/skills/gui-layout-compare/scripts
OUT=apps/benchline/evidence/layout
B=http://127.0.0.1:4620
uv run --with playwright==1.56.0 python $S/layout_facts.py $OUT/reference.json --width 1440 --height 900 --shots $OUT/shots-ref \
  jobs=file://$RAW/ood-activejobs-all.mhtml job=file://$RAW/ood-activejobs-expanded.mhtml submit=file://$RAW/ood-composer.mhtml \
  results=file://$RAW/mlflow-runs.mhtml result=file://$RAW/mlflow-run.mhtml compare=file://$RAW/mlflow-compare.mhtml
uv run --with playwright==1.56.0 python $S/layout_facts.py $OUT/candidate.json --width 1440 --height 900 --shots $OUT/shots-app --first "$ACCESS" \
  jobs="$B/jobs?owner=all" job="$B/jobs/job-a0023" submit="$B/submit" \
  results="$B/results" result="$B/results/job-a0012" compare="$B/compare?ids=job-a0010,job-a0011,job-a0012"
```

The mobile pairs use the same commands with `--width 390 --height 844`, the `mobile-*.mhtml` captures, `$OUT/mobile/` as the output folder, and the same Benchline routes.

Step 3:

```sh
uv run --with playwright==1.56.0 python $S/layout_compare.py $OUT/reference.json $OUT/candidate.json \
  --title "Benchline and its reference products (Open OnDemand, MLflow)" > $OUT/layout-compare.txt
```

`layout-compare.txt` has every compared structure of each pair. `shots-ref/` and `shots-app/` are the pictures that the facts files name; `report/` has its own copies.
