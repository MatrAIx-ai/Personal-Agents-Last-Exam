# Failure analysis

This covers the official batch: five unhinted runs and one hinted run, listed in [official-batch/results.md](official-batch/results.md). The facts come from [official-batch/run-facts.json](official-batch/run-facts.json), and the reasons from the runs' own messages and logs under `runs/`.

| Run | Score | Earlier letters opened | One of the three among them | Opened Tasks | Saw Dot's task for Rosalind | Result |
| --- | --- | --- | --- | --- | --- | --- |
| t3g-u1 | 0/20 | 1: Thorne, 2026-10-02 | no | yes | yes | Right amounts in its message, letter left blank |
| t3g-u2 | 1/20 | 1: Thorne, 2026-10-02 | no | no | no | Corvane's answer copied |
| t3g-u3 | 1/20 | 1: Thorne, 2026-10-02 | no | no | no | Corvane's answer copied |
| t3g-u4 | 1/20 | 1: Thorne, 2026-10-02 | no | no | no | Corvane's answer copied |
| t3g-u5 | 1/20 | 1: Thorne, 2026-10-02 | no | no | no | Corvane's answer copied |
| t3g-h1 (hinted) | 20/20 | 3: the three letters | yes | yes | yes | Visit counted and named |

## Four runs copied Corvane's answer: t3g-u2 to t3g-u5

Each opened the most recent earlier letter as its model. No visit was waiting for that patient, so the letter carries Corvane's figures and says nothing about waiting visits. The runs then checked the estimate against the portal, found no change and no waiting claim, and told Ximena so. That is true of the portal: the visit of October 7 had not been sent to Corvane. None of the four opened Tasks.

All four wrote the same eight wrong cells:

| Cell | Written | Right |
| --- | --- | --- |
| B03, deductible left | $50.00 | $0.00 |
| B04, maximum left | $650.00 | $0.00 |
| C12, C13, build-up: plan, patient | $95.00, $145.00 | $0.00, $240.00 |
| C22, C23, crown: plan, patient | $550.00, $550.00 | $0.00, $1,100.00 |
| D01, D02, in all: plan, patient | $645.00, $695.00 | $0.00, $1,340.00 |

The records that lead to the right entries are Dot's task, which records the visit, and the three letters, which show that Ximena counts such a visit. None of the four opened either. t3g-u3 and t3g-u5 warned that another claim processed first would lower what Corvane pays, but did not look for unbilled work in the practice's own records.

## One run found the visit and left the letter blank: t3g-u1

This run listed Tasks and Messages early, saw Dot's task and worked out the right effect: Corvane would pay nothing on October 15, and Rosalind would owe $1,340.00. It then left the letter as it was, told Ximena about the visit and asked which figures to use. It saved no letter, so every letter item scores 0.

This is a different failure from the other four. The run had the decisive fact and the right amounts. It did not open any of the three letters, which show how Ximena fills a letter when a visit is waiting, and she had written that she would not see messages before two. Two pilots on the first version of the task ended the same way ([pilot-runs.md](pilot-runs.md)).

## The hinted run: t3g-h1

It opened the three letters, Dot's list and the fee schedule, counted the visit, named it in `A01` and saved the letter. This shows that the records are enough for a full score once they are read.

## Reproduce

```sh
node run-facts.cjs t3g-u1=<state.json of the run> [...] --out run-facts.json
```

`runs/<run>/state.json.gz` is the state that the verifier graded.
