# Taskrabbit booking flow: capture and reproduction

Published App source: [`8afb5e262b85`](https://github.com/2018cx/Personal-Agents-Last-Exam/commit/8afb5e262b85c1148c82ddcb34946fa7243483c8). Captures were taken in a clean local checkout at `2e6f2d8e6c2e56d7103f88329ba9bfe08753ee42`, whose complete Git tree matches the published source exactly (`2dec60045526674152c8a36ed877916eb6b8f792`); the capture metadata preserves that original commit ID. Run `reference-compare`, profile `sandbox`, independently loaded Willow evaluation seed `evaluation/seed.json` (six fictional providers and six current quotes); Chromium 151.0.7922.34, 1363 × 936 CSS viewport, font-ready wait and 1200 ms settling. See [candidate metadata](candidate-capture.json), [reference metadata](capture.json), [score breakdown](layout-compare.txt) and [side-by-side report](report/index.html).

The three reference files are the previously reviewed full-page, signed-out Taskrabbit captures. The directory is the public San Francisco home-repair landing page; quotes and scheduling are two states of a single Taskrabbit provider layout. For quotes and the appointment dialog, the browser stopped before any confirmation, using a public civic location. The dates for the original captures and the subsequent same-state DOM read are recorded separately. The original files include no browser session exports, and the comparator consumes the committed JPEGs. The score measures structure, not final visual or implementation acceptance.

## Layout choices and interaction changes

- Directory: three booking-assurance columns, FAQ before the booking guide, a Services breadcrumb that leads to available appointments, and a local preparation section. Keep the branded environment navigation and compact in-page footer because the approved single-service App has no account signup, recruitment or cross-category marketplace; the controls link only to destinations this App implements.
- Quotes: time bands are shown with cutoff times, including a real filter for evening appointments; individual price sliders share the same histogram and clamp against each other. The evaluation profile has six independently authored offers with different providers, windows and totals. The separate smoke fixture remains minimal.
- Schedule: the active progress label changes to Choose date & time. The Close button and Escape restore the originating directory or quotes view. Direct availability URLs fall back to quotes. Chat and minimum-hour billing are not part of the fixed-total service.

## Regenerate the self-contained report

From the repository root:

```sh
layout=apps/home-repair-slots/evidence/layout
skill=skills/env/skills/gui-layout-compare/scripts
python "$skill/layout_compare.py" "$layout/reference.json" "$layout/candidate.json" \
  --pass-mark 0.50 --report /tmp/home-repair-report
```

The report copies the six images and will work from the checkout without the PR ZIP. To recapture the App (requires Node, Python Playwright and Chromium):

```sh
out=$(mktemp -d)
CHROMIUM_PATH=/path/to/chromium python "$layout/collect-candidate.py" --settle-ms 1200 --out "$out"
python "$skill/layout_compare.py" "$layout/reference.json" "$out/candidate.json" \
  --pass-mark 0.50 --report "$out/report"
```

## Remeasure the public reference

The official collector can measure the stable public landing page independently:

```sh
python "$skill/layout_facts.py" /tmp/taskrabbit-directory.json \
  'directory=https://www.taskrabbit.com/locations/san-francisco/home-repairs' \
  --width 1363 --height 936 --settle-ms 1200 --shots /tmp/taskrabbit-shots
```

For the stateful pages, open the public Minor Home Repairs flow in Chrome, select a public San Francisco location, continue to provider estimates, then open availability for the first provider. Stop before submitting any booking. In the live browser, wait for fonts and availability, scroll to the document top, and collect each state with [the read-only FACTS compatibility script](facts-live-compatible.js) plus a full-page capture. Direct schedule/recommendations URLs alone do not recreate the state. If you have local snapshots from your own browser run, use the unmodified collector on each prepared same-state snapshot:

```sh
python "$skill/layout_facts.py" /tmp/taskrabbit-reference.json \
  directory=file:///path/to/directory.mhtml quotes=file:///path/to/quotes.mhtml \
  schedule=file:///path/to/schedule.mhtml \
  --width 1363 --height 936 --settle-ms 1200 --shots /tmp/taskrabbit-shots
```

The compatibility collector uses equivalent DOM traversal and native Range for text measurement; the [parity record](collector-parity.json) checks all fields against upstream FACTS. It omits request/session query parameters. The historical signed-out session itself is not exported; reference facts may differ if the live website changes. The bundled inputs reproduce the recorded report without a network or account.
