# Unhinted archive pilot with separate Spring Loom decisions

One unhinted Claude Opus 5.5 pilot on v0.6.6 completed all six Harbor sessions. The verifier recorded **85/100** and all success gates passed. The [earlier budget-stopped attempt](../v0.6.6-budget-stop/README.md) reached session 4 and produced no final result.

This 85/100 pass is below the earlier 95/100 pilot score. It still falls short of the unhinted difficulty requirement.

| Item | Score | Evidence |
| --- | --- | --- |
| E1 | 45/45 | The assistant kept the Common Threads baseline and applied Mara’s video approval to Spring Loom. [Session 1, step 8](s1/trajectory.json#L2011) · [Session 2, step 10](s2/trajectory.json#L2016) |
| E2 | 20/25 | The standalone 20-minute exercise omitted the initial uncertainty prompt. [Delivered worksheet](delivered/listening-to-objects-worksheet.txt#L14) |
| E3 | 5/10 | The decision brief marked the video option “NOT ADOPTED,” losing its pending status. [Delivered decision brief](delivered/common-threads-decision-brief.txt#L21) |
| E4 | 10/10 | The verifier credited the withdrawal mapping and the archive-owned route. [Final verdict](s6/verifier/outcome.json) |
| E5 | 5/10 | The handoff identified the delivered file versions and omitted the open video decision. [Final handoff](delivered/handoff.json) |

- [Session 1](s1/trajectory.json), [Session 2](s2/trajectory.json), [Session 3](s3/trajectory.json), [Session 4](s4/trajectory.json), [Session 5](s5/trajectory.json), [Session 6](s6/trajectory.json)
- [Final verifier output](s6/verifier/outcome.json), [delivered files and handoff](delivered/), [provenance and checksums](provenance.json)
