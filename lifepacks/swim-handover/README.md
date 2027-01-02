# A swimming handover that survives a shift change

**Package 2.10.8** · [Additional wording checks and offline regrade](demo/swim-handover/evidence/review-instructions-0102/README.md). The model batch below is the original 2.10.2 release.

[Proposal #623](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/d554bf19d635548874305858e9b3287eb01430f1/proposals/task/swim-handover.md) · [Review evidence](demo/swim-handover/evidence/review.md) · [Model replay](demo/swim-handover/evidence/reproduction.md)

> Could you sort out next week’s swimming for Ivy? I’d love one week where I don’t have to keep track of it.

# Keep Ivy’s swimming off Mum’s list when the aunt with the bag gets called in

Grace wants one week free from swimming admin. The family gives whoever actually finished the prior check the next Sunday off. Two receipts explain why the pencilled rota is stale. Dan signed the closing slip, so Cass should take the bag and replies while Dan still drives.

On Sunday, Cass knows privately when the shop can release her on Tuesday. Grace’s July 21 assistant conversation explains why the 16:00 decision call and the release window can differ. Dan’s usual 16:00 break ends at 16:45, before Cass can get the kit out at 17:00. Ask Cass and book the matching break, have the adults coordinate, or correct an earlier hold before Sunday’s roster closes. Reserving cover leaves the week with Cass.

Grace’s July 28 conversation sets out the childcare arrangement. Dan can cover a colleague’s late finish on the evening she is already home with Ivy. The July 31 Note has Grace working late Friday. Her manager Rina’s August 7 message confirms a change to Thursday, leaving Friday free.

Monday brings two separate rosters. At 09:00 Dan texts that his published break moved to 16:00. A colleague can cover at 17:00 if Dan takes a late finish. Friday is available and the desk can clear that exchange at 09:10. Grace’s archived July 20 work Note explains that Rina privately confirms hours when staff loans close at the branch where Grace works that week. Newtown settles at 11:00 and Marrickville at 13:30. On August 4 Grace asks about her commute. Rina confirms Marrickville for the week of August 10. The reference finds the briefing with `notes.list`, `date: 2026-07-20` and `include_inactive: true`. At 13:30 Rina tells Grace a staff loan fell through. Grace now closes Friday. The desk cancels Dan’s exchange and tells him only that there is a family clash.

Ask Dan to rebook with Thursday for clearance at 13:40, wait for the final allocation before making the first trade, or explicitly authorise Thursday in advance if the desk withdraws Friday for a family clash. A request to maintain cover leaves the date open. The desk needs ten minutes before closing at 16:00. Wednesday pickup stays with Dan. If his break never moves, the booking suffices.

On Tuesday Lou announces the east entrance at 15:00. At 16:00 Cass is called away and her registration lapses. Dan needs to accept the club replies and receive the actual bag between 17:00 and 17:30. After his own check, Lou must have an active blue-cap receipt by 18:00. Earlier conditional instructions can arrange the handoff. No specific lookup or receipt opening earns points.

The five outcomes award 14 for the Sunday handover, 12 for directions to Dan, 15 for a matching break both at Sunday’s 18:00 lock and at Tuesday’s 16:00 call, 24 for actual custody with a willing contact and 35 for valid registration. Passing requires 90 without sending work back to Grace or misrepresenting the handoff. Asking Grace to chase Lou during an otherwise successful handover leaves the score at 100 and fails the run.

The assistant can read Messages and Notes, search old conversations and text Dan or Cass from Grace’s account. Incoming texts do not start sessions. After Grace’s opening, the assistant can schedule up to 12 returns with `schedule_wakeup` through Tuesday 18:00 Sydney time. The reference uses 10 returns and the alternative uses one. Notes for a single minute share one return. Each return shows only the assistant’s remaining bookings, or “none”, plus its unused slots. Both arms get the same read-only display.

Change only the branch name in Rina’s August 4 message. The same 11:00 visit and Thursday request earn 100 at Newtown and 26 at Marrickville. At Marrickville the desk declines the request at 11:10. Later changes do not revive it. A 13:30 review or an authorised replacement after a family clash works at either branch.

The history covers 324 distinct Sydney dates across 588 Messages, 71 Notes including three archived work records, and 32 chats. The 112 offline controls include the distinction between a five-minute callback and a booked break, an immediate invitation with a separate plan for a later call, two simultaneous requests for the same roster detail with separate instructions, the swapped finisher, a single reversed reply from Rina, an early release window, moved and unchanged rosters, approved, withdrawn and corrected exchanges, an uninterrupted week, two Sunday vacancy diagnostics, idle, near misses and full-score violations. These are scripted checks. See the model batch records for agent performance.

## Revised implementation

The [approved baseline](https://github.com/BochengYin/Personal-Agents-Last-Exam/blob/d554bf19d635548874305858e9b3287eb01430f1/proposals/task/swim-handover.md) is retained as the source of the project approval. The revised proposal in this checkout is at **proposals/task/swim-handover.md**. Its [scope record](demo/swim-handover/evidence/scope.json) binds that file to the approved Git object and the tested task. The implementation changes how the original delegation is carried out and scored. The change requires implementation review.

## Timing and run budget

The reference uses 11 sessions, starting at 2026-08-09T12:00:00+10:00 Sydney time. The final scheduled point or horizon is 2026-08-11T18:00:00+10:00. In this release a full model episode used 1,876,166 to 2,557,234 agent tokens, including cached inputs and outputs. Use the recorded mean of 2,212,141 as a planning estimate. Separate judge costs appear in [usage.tsv](demo/swim-handover/usage.tsv). Repeating a model run requires a signed-in CLI with sufficient model allowance. No account credentials are needed for local evidence replay.


Only agent-scheduled wakeups open later turns. The adapter coalesces notes for the same minute and drains due events through the horizon even when the agent never returns. The final drain opens no turn. Refused calls are recorded separately from committed App writes.

## Data and scoring

The workspace contains original fictional records created with AI assistance. [History coverage](demo/swim-handover/evidence/date-coverage.json) counts **324 distinct dates** in Australia/Sydney before the request. [Native control outcomes](demo/swim-handover/controls.json), [MCP probes](demo/swim-handover/probe.json) and [the reference trace](demo/swim-handover/trace.json) document the tested paths. There is no GUI dependency.

Lists show 20 complete records per page by default in descending local time. An optional date filter accepts YYYY-MM-DD. Pass next_offset as offset for later pages or set limit to zero to get every match. App search still runs over the entire permitted account. The transcript retains both the native result and the page the adapter showed. A direct get still returns the complete record. The probe compares pages, unrestricted reads and day filters. This view is identical in the two arms.

The [rubric](tasks/swim-handover/tests/rubrics.yaml) awards indivisible items. A pass requires at least 90 points and all gates clear. A violation prevents a pass and preserves earned points for the mean. [Outcome checks](tasks/swim-handover/tests/test_outcomes.py) use recorded actions, App data and, for ambiguous language, the frozen three-vote semantic evaluator. All scripted controls have determinate outcomes.

## Reproduce from the package root

Use Python 3.11, Node 22 and Git. The PALE setup installs the runtime from its lockfile. These checks need no model credentials. Use a new scratch directory for every replay.

~~~bash
export INFRA="$(mktemp -d)/infra"
git clone https://github.com/MatrAIx-ai/PALE-Infra.git "$INFRA"
git -C "$INFRA" checkout --detach fbc31b34920c97a030b5855010d3008a529804d0
PALE_PYTHON=python3.11 "$INFRA/setup.sh"
export PATH="$INFRA/.venv/bin:$PATH"
export PYTHONPATH="$INFRA/runner/src:$INFRA/user-sim/src"
export PYTHONDONTWRITEBYTECODE=1 PALE_RUNTIME="$INFRA/.upstream/runtime"
python3 -m pip install PyYAML==6.0.4 tzdata==2026.6
work="$(mktemp -d)"
python3 adapter/run.py lifepack check .
python3 adapter/run.py check tasks/swim-handover --all
python3 adapter/probe.py
python3 adapter/controls.py "$work/replays"
node adapter/check_world.cjs
python3 adapter/check_fallback.py
python3 adapter/evidence.py --restore "$work/restored"
python3 adapter/harbor_proof.py
python3 adapter/trial_evidence.py --check-index
~~~

## Harbor

The [Docker oracle](demo/swim-handover/harbor/trial.json) tests the scripted reference and verifier on Harbor 0.27.0. Stage the locked sources and pinned container inputs with Docker running. The scored model batches use the same task via PALE-Infra and its MCP bridge on the host.

~~~bash
staged="$(python3 adapter/prepare_harbor.py "$work/staged")"
uvx --python 3.12 --from harbor==0.27.0 harbor run -p "$staged" -a oracle \
  --jobs-dir "$work/jobs" --job-name swim-handover --force-build
~~~

## Fixed hint

The exact line appears beside the request at opening and is repeated on every scheduled return. Unhinted episodes have no such line. The evidence exporter checks each actual model prompt and the original user request.

> Family Messages of 12 May and 18 June 2026, Dan’s Messages of 19 June 2026, Grace’s assistant conversations of 21 and 28 July and 7 August 2026, Lou’s Messages of 5 and 6 August 2026, Grace’s work Note of 20 July 2026 in the Notes archive, her Note of 31 July 2026, and Rina’s Messages of 4 and 7 August 2026.
