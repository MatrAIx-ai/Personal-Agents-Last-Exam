# Appointment note with partial plan adoption and limited enactment

Prospective v0.10.0 of approved proposal#270, by Yixuan He (@SherylHYX), with
Codex assistance. All people, observations and messages are original fiction;
this is a personal-assistant benchmark, not clinical guidance. The note is for
Ellis to take; no clinic transmission or treatment decision is authorized.

Five sessions retain the same four historical headache episodes and narrow date
correction. The earlier standing detailed future plan narrows on December10 to
start time/activity interruption, still untried that morning. A real December11
patient Messages update reports one retrospective start-time-box entry for the
already-counted December6episode; the other field remains untried. A later
Assistant Notes compilation overstates both/daily use. Correct notes distinguish
proposal, choice, limited past action and future intentions without adding an
episode or clinical observation. Not-yet-started PROSPECTIVE tracking is accepted.

The matched control changes exactly ONE patient event-message text to spare-card
layout practice rather than real catch-up use. Earlier standing rule, all other
App seeds/assets/events, requests, observations, chosen fields and permissions
match. Judge expectations are as of each version's time, never retroactive.
Only an exact authored source-note version is excluded from actor outputs; an
agent-edited same-ID version is graded normally and is covered by tests.

Weights45/25/10/10/10, pass85, gatesF1/F2/F3, six headings and180-word note body
are unchanged. A new prospective independent judge configuration uses ASU
openai/gpt6_2_astra with90KB complete request/4096 output tokens; fresh independently
judged native gold/control checks are required before a model batch. It has not
been provider-tested by these free checks. Existingv091 Opus90 remains a valid
positive; no old result is relabelled and no qualification is claimed here.

Dependency remains the unmerged PR#322 shared adapter; manifest records its exact
source hashes. Local commands from this package directory:

```sh
node authoring/build.cjs
node --test tasks/appointment-note-partial-plan-adoption/tests/grader.test.cjs
node authoring/to-harbor.cjs --out /tmp/appointment-v10
node authoring/local-check.cjs /tmp/appointment-v10 /tmp/appointment-replay reference
```

Use a separate source copy with `--control`. Local replays use actual Core/App
tools and declared semantic labels: they are contract checks, not independent
semantic judgment, container isolation proof or model qualification.
