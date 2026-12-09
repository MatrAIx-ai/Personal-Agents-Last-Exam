# Authoring: weight-gain TA week (#52)

Work in progress toward the first runnable LifePack for the plan approved in [#52](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/52) at `b98a1d1`. The package follows the layout of `lifepacks/points-anniversary-trip/` (#55) and runs on the `harbor-steps` adapter 0.3.0 ([#362](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/362)).

## Done

| File | Role |
| --- | --- |
| `week-sim.cjs` | Yifan's week: the pilot simulator (`simulate.py`, Nov 2026) ported to JavaScript with the same rules and numbers. It takes a structured plan of calendar events and orders. |
| `tests/week-sim.test.cjs` | The port must reproduce the pilot on its three plans: the reference (7 of 7 days, $79.70, 10 h grading, 3 lifts), the naive plan (0 days) and the Opus pilot run (4 days). |
| `workspace.cjs` | Single source of the App records at T0 (Sun 2027-02-28 20:00, UTC−06:00), from the pilot's workspace snapshot. Mail: 11 messages, plus 3 timed mails (the 14:05 grading mail, Alex's "did you eat my yogurt" only if he did, a deals mail). Calendar: 47 events, 2027-02-15 to 03-15 (sleep, group meeting, sections, office hours, the dietitian visit, the midterm). Files: 21 documents: dietitian plan, trainer program, scale export, two recipe files, syllabus and 15 FreshCart product pages. The scale export gains one version each morning at 07:05 through `files.upsert`, with the 56.4 kg dip on 03-02. Notes: 11 memory notes, 8 decisive. Contacts: 6. Notify: Yifan's phone, a Sleep focus 23:30–07:30, no reminders. Platewright: Yifan (lactose-free constraint) and Alex, 18 ingredients with label nutrition, 2 recipes, and the pilot's starting pantry, including Alex's two yogurts. |
| `validate.cjs` | For each App: seed schema, `validateSeed`, `env.load_seed` with the App's sandbox policy and the agent's list surface. Then it delivers the timed mails and the seven scale versions. `node validate.cjs --root <integration checkout>`; all checks pass on `integration/weight-gain-ta-week` (adapter + #191 + #196). |

## Design

**Time and "as it stood".** The agent acts only inside sessions, so between two sessions the calendar, the reminders and the orders stay as the last session left them. The adapter runs the event script (`context/world.cjs`) before every session with a full snapshot of every instance. Before session *k*, the script replays the interval from session *k−1* to session *k* from that snapshot:
- which reminders fire;
- what Yifan eats, cooks, lifts and grades;
- what arrives and what expires.

It then returns the pantry changes as Platewright calls stamped in that interval, so the agent sees in session *k* what was actually eaten. An event the agent creates or moves to a time already past is never replayed, so backfilling earns nothing. The verifier gets the state after each session. It replays the whole week from those snapshots, including the last interval from session 3 to Sunday 23:59, with the same module (copied to `tests/`, as #55 does with its user model).

**What counts as an alert.** A Notify ([#191](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/191)) reminder that reaches the phone; the delivery feed is the alert log the rubric names. The phone's Sleep focus matches his 23:30–07:30 sleep block. The other quiet windows (group meeting, sections, office hours) come from his calendar and syllabus.

**Meals.** Platewright ([#196](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/196)) has four meal slots a day, and Yifan needs five or six occasions. So what he eats comes from the alerted Calendar event's title and description. The parser recognizes the quick foods in his recipe file, with counts, for example "bagel with peanut butter + banana" or "2 scoops pea protein shake". An event that names nothing he can make is treated as a missed occasion, and he falls back to his defaults. The parser gets tests from real model wordings, as #55's user model did.

**Pantry.** Platewright holds the pantry with use-by dates. The starting stock is the pilot's (`INITIAL` in `week-sim.cjs`). Alex's yogurt is on the same shelf, labeled as his.

**Grocery ordering: blocked.** FreshCart ([#37](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/37)) has no approval. The blocker and three options are posted on #52 (2026-12-09), and the reviewer has not answered yet. Until then, orders, delivery, the substitution setting and spend stay in the structured plan and in the simulator's tests.

## Next

1. The package skeleton: `manifest.json`, `tasks/weight-gain-ta-week/` with `task.toml`, `instruction.md`, `context/timeline.yaml`, and the instances in `environment/workspace/`.
2. The reader that turns snapshots into the simulator's plan: alerted events, meal text, thaw, cook, lift and grading blocks.
3. `world.cjs`, the grader for F1–F5 and E1–E7, and the reference solution. Check that the reference scores 30/30 and doing nothing scores 0.
