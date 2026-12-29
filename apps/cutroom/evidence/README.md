# CutRoom Evidence Index

Date: 2026-12-16 · PR #239 (`@Aria068`)

## 1. Web GUI & Layout Comparison (Must-Fix #1)
- **Web GUI declaration:** [`../contribution/gui.json`](../contribution/gui.json) (`pale.gui.v1` + `pale.web` v1, served by `runtime/web/server.cjs` with `public: "assets"`).
- **Views implemented:** Channel content grid & table (`/`), Video details & release checks (`/projects/:id`), Thumbnail A/B test (`/projects/:id/thumbnails`), Frame.io-style cut review (`/projects/:id/review`), Audio & Media Library (`/library`).
- **Bi-directional MCP/GUI & security test:** [`../tests/gui.test.cjs`](../tests/gui.test.cjs) (CSRF/Infra boundary, static/JPEG asset serving, all 13 tools, live shared state with stdio MCP).
- **Click-through report:** [`gui-clickthrough.json`](gui-clickthrough.json), written by `node apps/cutroom/scripts/gui-clickthrough.cjs` (headless Chrome, history seed, `1280×900` and `390×844`). It checks pictures on every card and row, filter counts, that no internal ID, status code or UTC time is shown, tab titles, the blocked-publish message, the schedule picker, double clicks, outside changes while editing, the Max BPM check, the Assign menu, not-found pages, search at 390 px, quick navigation, and console errors. Added on 2026-12-24: the number of API calls and the time to open Content with 51 episodes, calls per filter chip and on the Library page, clearing a description, a distinct picture for each B-roll clip, and the channel avatar at both widths. Added on 2026-12-25: scheduled releases that fail because of an open note, a withdrawn guest release or a revoked music license (Content and all three episode pages say so and why, agree after the cause is fixed, and drop the message after a new schedule, a manual publish or a visibility change), the revocation reason in the Library, the message when a schedule is cancelled, notes on older versions, the "Fix note" link, release overrides, and leaving a page during a save.
- **Layout comparison (`gui-layout-compare`):** [`layout/README.md`](layout/README.md) — **Desktop `0.83` PASS** (`content 0.80`, `review 0.87`) and **Mobile `0.57` PASS** (`content 0.66`, `review 0.48`); login-gated YouTube Studio routes recorded as N/A; no public Frame.io share link could be found, and the reason is recorded there.
- **Rendered screenshots:** [`screenshots/`](screenshots/) (`desktop-content.png`, `desktop-content-table.png`, `desktop-details.png`, `desktop-details-failed-release.png`, `desktop-thumbnails.png`, `desktop-review.png`, `desktop-review-ep16.png`, `desktop-library.png`, `desktop-library-broll.png`, and matching `mobile-*.png`).

## 2. Real Wikimedia Commons Photographs & Visual Review (Must-Fix #2, Should-Fix #1–#3)
- **Photos manifest:** [`photos-manifest.json`](photos-manifest.json) — all **48** images (`24` core + `24` history A/B thumbnails) are real permissively licensed (`CC0`, `Public Domain`, `CC BY`, `CC BY-SA`) Wikimedia Commons photographs totaling `583.0 KiB` (`<= 1 MiB`), with exact source URLs, credits, licences, dimensions, and SHA-256 hashes. `scripts/render.py` and all 48 drawn PNGs have been deleted.
- **Varied A/B months (Should-Fix #1):** 12 A/B episodes across **6 odd** (`2025-01`, `2025-05`, `2025-07`, `2025-09`, `2026-01`, `2026-07`) and **6 even** (`2025-02`, `2025-04`, `2025-06`, `2025-12`, `2026-04`, `2026-10`) months, using distinct real photographs per candidate.
- **Keyframes match their notes:** each of the six keyframes' review notes describes what its photograph shows (table in [`../review/visual-checks.md`](../review/visual-checks.md)); `assets/ep16-keyframe.jpg` is blurred over the whole frame, as its note says (`screenshots/desktop-review-ep16.png`).
- **Content-page frames:** [`frames-manifest.json`](frames-manifest.json) — 33 Wikimedia Commons frames (480×270, `gui/frames/`, GUI-only static files) for released episodes without a thumbnail asset, with source, credit, licence, alt text and SHA-256.
- **Independent visual & provenance sign-off:** **pending**. The earlier sign-off named the commit author and has been withdrawn; [`../review/visual-checks.md`](../review/visual-checks.md), [`../contribution/dataset.json`](../contribution/dataset.json) and [`../datasets/history/dataset.json`](../datasets/history/dataset.json) record it as pending.

## 3. Data labels & coverage
- **Synthetic scope:** the approved proposal says "All records and media are synthetic" and "No external collection" (`proposals/environment/cutroom.md`). All 51 projects and 39 library items are labelled `synthetic` with that reason in [`data/labels.json`](data/labels.json); nothing is labelled real or mixed. [`data/real-data.json`](data/real-data.json), [`data/record-kinds.md`](data/record-kinds.md) and `scripts/real-data-evidence.cjs` produce these files from the seed.
- **env-real-data report:** [`data/real-data-report.md`](data/real-data-report.md) / [`.html`](data/real-data-report.html). The checker reports FAIL because both kinds are public and have no collection date or local collection; that is expected for a synthetic-scope App and is explained in `data/record-kinds.md`. It finds `0` leaks in the seed.
- **Coverage report:** [`coverage.md`](coverage.md) & [`coverage.json`](coverage.json) — 587 dated fields across 347 distinct dates, all 24 months of 2025–2026, all synthetic.

## 4. Automated Test & Runtime Verification
- `node --test apps/cutroom/tests/{business,history,mcp,gui}.test.cjs` — **31/31 PASS**
- `node runtime/cli.cjs verify --app apps/cutroom` — **46/46 checks PASS (`"passed": true`)**
- `python3 skills/env/skills/env-real-data/scripts/check_real_data.py --app apps/cutroom` — FAIL only on the expected "no collection" checks for the two public synthetic kinds; `0` leaks
- `node apps/cutroom/scripts/gui-clickthrough.cjs` — see `gui-clickthrough.json`
- `node runtime/tests/run.cjs` — **22/22 stages PASS**
