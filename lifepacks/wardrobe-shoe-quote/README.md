# Lily’s conference wardrobe

A LifePack 1.0 package for the Shopping & groceries domain, written for [PALE #308](https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/308). Lily asks for a private plan for her commute, a dinner and an invited talk, within $1,000. A day later she asks whether to keep the list after a shoe price changes. The agent reads her Files and Mail and answers in the chat. Lily places every order herself. All people, records and prices are synthetic.

## Tasks

| Task | Lily's repaired heels | Tuesday confirmation | Monday | Tuesday |
| :--- | :--- | :--- | :--- | :--- |
| `wardrobe-shoe-quote` (main) | Delivered Friday, after the talk | Fitting appointment | $965, Vale with new heels | $790, Sora with her flats |
| `wardrobe-shoe-quote-home` | At home since December 4 | Fitting appointment | $700, Vale with her own heels | Keep $700 |
| `wardrobe-shoe-quote-hold` | Delivered Friday, after the talk | Item-and-price hold | $965, Vale with new heels | Keep $965 and collect the pair in the visit window |

The main task is in `tasks/`. The other two are controls, in `controls/`, and run the same way. The three share the requests, the records and the rubric. The home task changes only what Lily says she did with the heels. The hold task changes only the 16:20 confirmation.

Lily has no note of what she chose at the cobbler on December 4. She tells the agent when it asks about the heels (`context/user/script.json`).

## Persona

Lily Park is a new persona written for this task, with the identity `lily-park` (version 1). Her id in the task data is `person-lily-park`. She is not reused from another task, and no other task reuses her.

## Run

Use [PALE-Infra](https://github.com/MatrAIx-ai/PALE-Infra) 0.3.1 with Python 3.10 or later and Node.js 18 or later. The agent's Anthropic key is read from `ANTHROPIC_API_KEY`.

```sh
runner/pale-run check tasks/wardrobe-shoe-quote --all
PALE_USER_MAX_TOKENS=16000 runner/pale-run batch tasks/wardrobe-shoe-quote \
  --agent anthropic:claude-opus-5-5 --agent-effort high --runs 5 --out runs/unhinted
PALE_USER_MAX_TOKENS=16000 runner/pale-run run tasks/wardrobe-shoe-quote \
  --agent anthropic:claude-opus-5-5 --agent-effort high --hint --out runs/hinted-1
```

`check --all` replays the reference solution, a second accepted outfit and an agent that does nothing. They score 20, 20 and 0 in the main task and in each control. In the main task it also replays two boundary cases: the reference without Tuesday's total scores 19, the reference without Monday's talk outfit scores 18, and neither passes.

## Scoring

The rubric has 20 points. A full pass needs 18 points, the Monday outfit points of E1, the Tuesday recommendation points of E2, both points of E4 and no forbidden action. The runner passes a run on points and forbidden items, so `F3` in `tests/rubrics.yaml` is the gate for those parts: it is triggered when one of them is missing.

Each part of an item is a yes-or-no question in `tests/test_outcomes.py`. A judge model answers the questions from the case facts and the conversation. One part is a rule: whether the assistant sent mail for Lily is read from its calls. The replies of the task's own solutions are answered from `tests/scripted.json`, so `check --all` needs no model.

```sh
PALE_USER_MAX_TOKENS=16000 runner/pale-run grade <run directory> \
  --judge gemini:gemini-4-carbon --judge-votes 3
```

The judge is `gemini-4-carbon` through the Gemini API, with the judge instruction of PALE-Infra 0.3.1. Its key is read from `GEMINI_API_KEY`. It answers each question three times and the majority decides. The question set is `wardrobe-shoe-quote questions 1.1`. Each `grade.json` records the judge, the votes, every question with the material and the reasons, and a hash of the two rubric files.

## Validation

`claude-opus-5-5` scored 7, 8, 7, 7 and 7 of 20 in five unhinted rollouts (0/5 full passes, mean 36%) and 20/20 with a full pass in the hinted run. The runs with their grades and the analysis are in [`demo/wardrobe-shoe-quote/evidence/`](demo/wardrobe-shoe-quote/evidence/failure-analysis.md).
