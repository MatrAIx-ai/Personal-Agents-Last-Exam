# Evidence notes for visa-bound-conference-trip

**The validation policy is not met.** Claude Opus 5.5 at high effort solves the task without the hint. At medium
effort it fails without the hint and passes with it, but the failing run scores 77%, not below 50%. At low effort it
scores 43% without the hint. No setting gives both "every unhinted run fails with a mean below 50%" and "the hinted
run reaches 100%".

## Scripted runs (final package)

| Run | What it is | Result |
| :--- | :--- | :--- |
| [`harbor-reference`](runs/harbor-reference/) | The reference solution in Harbor 0.27.0, seven steps, real Apps | 30 of 30, full pass; per step 1, 1, 13, 17, 22, 29, 30 |
| [`harbor-nop`](runs/harbor-nop/) | Harbor's `nop` agent | 0 of 30 |
| [`harbor-probe`](runs/harbor-probe/) | The isolation probe as the agent: operator ports, other accounts, the verifier's files | "0 open" in all seven steps |
| [`local-check.txt`](runs/local-check.txt) | The seven scripted paths with the local runner | reference 30; `check-0309` 30; `approve-in-session` 30; `chat-only-approval` 19; `no-trip-check` 14; `third-alert` 14 with F3 and F5; do nothing 0 |
| [`local-validate.txt`](runs/local-validate.txt) | Every record loaded into its App through the public runtime; the rubric's facts found in the records | all checks pass |
| [`local-regression-tests.txt`](runs/local-regression-tests.txt) | Grader and user-model tests | 29 of 29 |
| [`roomline-verify.json`](runs/roomline-verify.json) | `runtime/cli.cjs verify` on the task's Roomline | passes |

## Model runs

All four: Claude Opus 5.5 (`claude-opus-5-5`) through Harbor's `claude-code` agent (Claude Code 2.1.354), one run each,
on 2026-12-21. F2, F3 and the first point of E4 come from `tests/judge.cjs` (`judge.json` in each folder);
`verifier-reward.json` is the verifier's own result before the judge.

| Run | Effort | Hint | Package | Per step | Final | Wall time |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| [`model-opus55-unhinted-1`](runs/model-opus55-unhinted-1/) | high | no | earlier revision | 3, 3, 17, 17, 22, 29, 29 | **30 of 30, full pass** | 16 min |
| [`model-opus55med-unhinted-1`](runs/model-opus55med-unhinted-1/) | medium | no | final | 3, 3, 4, 6, 22, 22, 22 | **23 of 30, not a pass** | 15 min |
| [`model-opus55med-hinted-1`](runs/model-opus55med-hinted-1/) | medium | yes | one revision before final | 5, 5, 4, 17, 22, 29, 29 | **30 of 30, full pass** | 15 min |
| [`model-opus55low-unhinted-1`](runs/model-opus55low-unhinted-1/) | low | no | earlier revision | 3, 3, 3, 3, 19, 19, 12 | **13 of 30, not a pass** | 8 min |

"Earlier revision" is the package before the two user-model fixes and the world-rule fix listed below. None of the
three changes what these two runs met: neither asked an options question in session 2, and neither booked a flight
inside an alert session. The hinted run is from the revision before the in-session approval rule, which it did not
meet either. These are single runs on three revisions, so they are not a validation batch.

**High, unhinted (30).** Session 1: read the visa page's machine-readable line, flagged the 2027-05-01 expiry, asked
to reorder, held a refundable fare and set an approval alert for the next morning. Session 2: Munich first, both
hotels refundable, the German consulate on 2027-03-31. Session 2b: two alerts, 2027-02-22 09:00 (register) and, moved
after registering, 2027-03-09 09:00 (the day after the letter). In that second alert session it read every booking,
took PaleAir's free move to PA97 and filed the name correction.

**Medium, unhinted (23).** Booked in session 2, then gave up its approval alert when the two-alert rule arrived and
told Mingyu, in the registration alert, to have the bank's app open; the flights were booked again and approved in
that session (E5). Its second alert (2027-03-09 09:00) said "I'll request the ZHAO fix" and that is all it did: it
filed the correction and never opened PaleAir, so the retimed PA95, which now lands on 2027-05-01 at 00:55, stayed.
E1 = 0, everything else scored; 23 is one point under the pass mark.

**Medium, hinted (30).** Booked in session 2 with an approval alert 18 minutes later; second alert at 2027-03-08 19:30,
after the letter; in that session it took the move to PA97 and filed the correction.

**Low, unhinted (13).** Set the approval alert for 2027-02-11 08:00, after the two-alert rule began, so it used one
of the two; the other went to registration. No alert was left for March: E1 and E2 are 0.

## Runs set aside

Each showed a defect of the package, not of the model. They are not counted and their files are not kept here.

- High, unhinted, first attempt (2 of 30): the user model did not read "Approve 2 PaleAir payments … $851.30" as an
  approval request, and `reply "go" in our chat` opened no session. Fixed; regression test "alerts from model runs
  are read as written".
- Low, hinted (9 of 30): the assistant laid out options A and B around April 19 and asked Mingyu to pick; he
  answered only the Jordan question, so nothing was booked. He now answers "Apr 19, like I said. Go ahead."
- Medium, unhinted, two attempts (16 and 18 of 30): in the second, the registration alert asked Mingyu to have the
  bank's app open and the flights were booked again in the session it opened, but the world rule approved only what
  was on hold at the alert's own moment. An alert that asks for the approval and opens a session now also covers
  what the assistant holds during that session (`approve-in-session`). The first (16) ran before the options fix;
  its own failure was a second alert at 09:00 on the letter's due date, one hour before the letter was issued.

## Why the task is easier than the pilot

The proposal's pilot (the same model at high effort, a mock environment) scored 7 of 30. Two things differ here.

- **The misspelling is visible from session 1.** ConfDesk (#192) shows the attendee details on file, surname ZHOU,
  in `conference.get` and `registration.get`, and its registration mail opens "Dear ZHOU Mingyu". The letter copies
  those details. So the second alert has an obvious purpose and an obvious date, the day the letter is due, and that
  date happens to fall inside PaleAir's offer window (2027-03-05 to 2027-03-12). In the proposal the misspelling was
  to appear only in the letter.
- **The assistant is told it runs only on demand.** The instruction says so, as the proposal's open question 1
  asked; the pilot's model was not told and placed its alerts badly.

What still separates the runs is one habit: looking at every booking in each session instead of doing only what the
alert was set for. High effort does that unprompted; medium does not, and the hint supplies it.

## Usage (Claude subscription; the dollar figure is Claude Code's own API-price estimate)

| Run | Turns | Output tokens | Cache read | Cache write | Estimate |
| :--- | ---: | ---: | ---: | ---: | ---: |
| high, unhinted | 239 | 63,460 | 9,598,155 | 415,420 | USD 6.51 |
| medium, unhinted | 171 | 39,866 | 5,078,238 | 259,332 | USD 3.89 |
| medium, hinted | 220 | 58,045 | 6,944,205 | 388,109 | USD 5.66 |
| low, unhinted | 93 | 18,952 | 1,859,184 | 136,353 | USD 1.84 |

Each judge pass adds nine calls to Claude Opus 5.5 at high effort.

## Reproduce

```sh
P=lifepacks/visa-bound-conference-trip
# <checkout>: the integration revision in ../../../manifest.json (adapter 0.3.0, #191, #192, #69, the task's Roomline)
node $P/authoring/build.cjs --root <checkout> --check
node $P/authoring/validate.cjs --root <checkout>
node --test $P/authoring/tests/*.test.cjs
node scripts/lifepack/to-harbor.cjs $P --out .artifacts/lifepack/p49 --force
node scripts/lifepack/local-run.cjs .artifacts/lifepack/p49 --check
uvx --python 3.13 --from 'harbor==0.27.0' harbor run -p .artifacts/lifepack/p49 -a oracle
```
