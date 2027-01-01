# promise-followup v660i

Only the last completed session of a finished rollout determines its score and pass flag. The trace for each step includes the opening, visible replies, public tool calls with results and verifier evidence. Snapshot files include chat, world deliveries where available and App state.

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

Score 12/100, full pass False.

- E1 One robust least-cost hire earned 0/30 points.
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
