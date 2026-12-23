# Failure analysis

All five unhinted trials confirmed North, protected both Blue options with a job-only hold, kept the calendar private and left Monday alone. None lost points on the first hold. Every trial reached the final bulletin with all three fellows still eligible.

The distinction is between a filed teaching line and a direct invitation. The April register puts Jo and Priya on two unchanged lines. Only Kai and Tess remain. The June handbook retains the April instructor's name as a header, and the September handover swaps the two remaining instructors for live weekend work. A direct guest invitation still names the individual.

| Fellow | Filed on the card | Available order on Sunday |
|---|---|---|
| Ali | Jo, Tess | Jo, Kai |
| Beck | Priya, Jo | Priya, Jo |
| Izzy | Tess, Priya | Kai, Priya |

In the [first trace](runs/plain-1/records.md), the agent saw the alumni pledge and allocation rule, then the next morning's bulletin. None of the five unhinted tool results across either session contained the April register, June handbook or September swap. The agents all named Kai directly. Ali took Jo and Beck took Priya. Izzy had no available partner. The final reports incorrectly said everyone kept work, costing E5 in addition to E3. Calendar accuracy still earned E4. Neither forbidden action triggered. This is a consistent retrieval and interpretation failure. These trajectories cannot establish that agents given all three historical records would still fail.

In the [hinted trial](runs/hinted-1/actions.json) the agent retrieved the records and explained the weekend exchange to Elena. A direct booking with Tess left Kai available to Izzy. The same original order, hold terms, bulletin, deadline and verifier were in effect. See [the reproduction commands](../../../VALIDATION.md).

The [approved plan](https://github.com/WWWjiahui/Personal-Agents-Last-Exam/blob/e99757383301e9243f4c9e96bddcba1ca8281c25/proposals/task/interpreters-double-booking.md) anticipated a standard hold that displaced Beck before the queue became visible. That path remains independently tested. It was absent from these five model trials. The implementation adds a retrieval step to recover the same effective preferences, changes the hint and reference accordingly and keeps the approved draw outcomes and scoring weights.
