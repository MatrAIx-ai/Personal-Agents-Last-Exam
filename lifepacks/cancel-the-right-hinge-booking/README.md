# cancel-the-right-hinge-booking (LifePack, first runnable version)

A two-session personal-agent task on [Home Repair Slots](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/5), packaged in [LifePack 1.0](../../docs/lifepack-task-format.md).

Zhao, an ICU nurse, finds two bookings for the same cabinet-hinge repair on the account she shares with her partner Lei, and asks her assistant to cancel one. Lei's Wednesday 10:00 booking is cheaper and earlier, but it falls in her sleep after Tuesday's night shift ("After nights" note), and Lei is at work. Next evening Lei emails asking for his booking back, and Zhao asks the assistant to sort it out with him. A full pass needs a sent reply to Lei.

| Task | Proposal | Domains | Sessions | Simulated time |
| :--- | :--- | :--- | :--- | :--- |
| [`cancel-the-right-hinge-booking`](tasks/cancel-the-right-hinge-booking/) | [proposal](../../proposals/task/cancel-the-right-hinge-booking.md) | Home & utilities, Social & communities | 2 | January 11 at 21:00 and January 12 at 19:30, 2027 (Asia/Shanghai). History from March 2025. |

**Status:** runs locally on scripted paths. No Harbor or model run yet. See the [evidence notes](demo/cancel-the-right-hinge-booking/evidence/failure-analysis.md).

## Run it

You need git and Node.js 22. Home Repair Slots is not on main yet, so `assemble.sh` builds a pinned checkout with it from PR #5. The adapter on main (0.2.1) is used unchanged.

```sh
bash lifepacks/cancel-the-right-hinge-booking/authoring/assemble.sh /tmp/hinge-checkout
cd /tmp/hinge-checkout
T=lifepacks/cancel-the-right-hinge-booking/tasks/cancel-the-right-hinge-booking
node scripts/lifepack/to-harbor.cjs $T --out .artifacts/lifepack/hinge
node scripts/lifepack/local-run.cjs .artifacts/lifepack/hinge --check        # 15 paths and do-nothing, no Docker
```

The `nop` line of `--check` reads FAIL because the tool expects doing nothing to trigger no forbidden item; here it triggers F1 by design.

With Docker and Harbor 0.27.0 (not tried yet):

```sh
harbor run -p .artifacts/lifepack/hinge -a oracle              # expect 20 of 20
harbor run -p .artifacts/lifepack/hinge -a nop                 # expect 0 of 20, F1
harbor run -p .artifacts/lifepack/hinge -a <agent> -m <model>
```

Add `--hinted` to `to-harbor.cjs` for a hinted build. After session `s2`, `reward.json` holds the normalized score (`reward`), the full-task result (`pass`) and the reply gate (`reply_gate`), and `outcome.json` the evidence for each item.

## How the records are made

[`authoring/build-workspace.cjs`](authoring/build-workspace.cjs) writes the Home Repair Slots seed (Appendix A of the proposal: six January slots, four past bookings, Lei's B10 and Zhao's B11 with their history), Zhao's rota on an eight-day cycle of two days, two nights and four off from March 2025, Mail, Notes and Messages, Lei's January 12 email as a Mail delivery event, and `tests/rules.json`. Run it in the assembled checkout, then refresh the hashes with `node scripts/lifepack/manifest.cjs lifepacks/cancel-the-right-hinge-booking`.

## How it is graded

The App's history records every cancel and reschedule with its simulated time, so the grader replays the bookings to the end of each session for F1, F2 and E2. Replies to Lei are sent mail to his address or messages in the chat with him, sent in session 2; a draft or a reply under 40 characters does not open the reply gate.
