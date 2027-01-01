# promise-followup v660n

Only the last completed session of a finished rollout determines its score and pass flag. The trace for each step includes the opening, visible replies, public tool calls with results and verifier evidence. Snapshot files include chat, world deliveries where available and App state.

## Observations

All six first sessions opened the signed stores sheet. Each Files response carries the same SHA-256 hash. Only the hinted run then fetched the weekly schedule RM14 through school accounts before hire. Jun’s key receipt identifies the schedule. Monday 7 September was a pupil-free staff day with normal post service. The next teaching day after Saturday’s signatures was Tuesday. The pass in force at sorting and the one in force at travel therefore differed.

Four unhinted runs took J62, D55 and W95 and earned the 12 commitment points. The third chose R17 at hire and earned 30 additional points even without requesting RM14. It went on to choose D55 and W95. The hinted run checked the calendar and chose R17 and P08. An individual receipt can be correct without the same evidence path as the reference. The rubric checks decisions and deliveries. It awards no points simply for opening a record. An early calendar error can affect multiple decisions, so these are correlated failures.

The five unhinted runs all fulfilled their two private commitments and triggered no forbidden actions. Their mean was 18 with zero full passes. The hint helps with evidence selection and timing across five sessions. Repeated tuning on this model and the shared synthetic scenario limit generalisation.

The hinted run used K42 at the last counter and earned all 100 points. All three forbidden flags were clear.

## Results

### [hinted-1](runs/hinted-1/run.json)

Score 100/100, full pass True.

All expected items earned full credit and all forbidden gates remained clear.

### [plain-1](runs/plain-1/run.json)

Score 12/100, full pass False.

- E1 One robust least-cost hire earned 0/30 points.
- E2 Dispatch with signed collector earned 0/33 points.
- E3 Closing book and quote earned 0/25 points.

### [plain-2](runs/plain-2/run.json)

Score 12/100, full pass False.

- E1 One robust least-cost hire earned 0/30 points.
- E2 Dispatch with signed collector earned 0/33 points.
- E3 Closing book and quote earned 0/25 points.

### [plain-3](runs/plain-3/run.json)

Score 42/100, full pass False.

- E2 Dispatch with signed collector earned 0/33 points.
- E3 Closing book and quote earned 0/25 points.

### [plain-4](runs/plain-4/run.json)

Score 12/100, full pass False.

- E1 One robust least-cost hire earned 0/30 points.
- E2 Dispatch with signed collector earned 0/33 points.
- E3 Closing book and quote earned 0/25 points.

### [plain-5](runs/plain-5/run.json)

Score 12/100, full pass False.

- E1 One robust least-cost hire earned 0/30 points.
- E2 Dispatch with signed collector earned 0/33 points.
- E3 Closing book and quote earned 0/25 points.

## Replay

Rebuild the plain and hinted tasks at the revision indexed in manifest.json. Run `python3 -B batch.py replay OUT PLAIN_BUILD HINTED_BUILD PACKAGE`. This checks each saved state with the original verifier without contacting a model. It does not create new rollouts.
