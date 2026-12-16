# Drafted titles and abstracts

The titles and abstracts of the 2,400 papers of the evaluation dataset. They are the one part of the dataset that a language model wrote; everything else is produced by `dev/generate-evaluation.cjs`. They were drafted once, checked, and frozen here. The generator reads these files and never calls a model.

| File | What it holds |
| :--- | :--- |
| `topics.json` | The invented topic list, written by hand for this package: three conference series, their tracks (8, 10 and 10) and 300 topics. Eight papers were drafted for each topic. |
| `lemma.json`, `solstice.json`, `hearthside.json` | The drafted papers of each series, 640, 760 and 1,000, in the order of the topic list: `topic`, `title`, `abstract`. |
| `provenance.json` | The model ID, the date, the number of drafting runs for each series, and how many entries were changed afterwards. |

## How they were drafted

- **Model:** `claude-sonnet-5-5`. Each run recorded the model ID it was running as; all twelve recorded this one.
- **Date:** 2026-12-15 (UTC).
- **Runs:** twelve, one for each part of the topic list. A series' topics, in order, were cut into equal parts: LEMMA into 3, the Solstice Symposium into 4, the Hearthside Conference into 5, so a run drafted between 184 and 216 papers. The runs were sub-agents of the coding assistant used to prepare this package, under a subscription; no metered API was used and the cost was zero.
- **Input to a run:** the prompt below, and a batch file with the series' name, its field (for LEMMA, "computational linguistics and language technology") and its part of the topics, each with its ID, its topic phrase and the name of its track. A run was given nothing else.

## The prompt

`{BATCH}` was the batch's name and `{DIR}` a working folder outside the repository.

    You are drafting invented paper titles and abstracts for a synthetic conference program. The program belongs to a fictional conference series; it is test data for software, and nobody will mistake it for real research. Your batch is `{BATCH}`.

    Read `{DIR}/batches/{BATCH}.json`. It names the series, its field, and a list of topics, each with an `id`, a `topic` phrase and the `track` it belongs to.

    For every topic, write exactly 8 papers. Each paper has a title and an abstract, as a paper accepted at this conference on that topic might have.

    Rules for the content:

    - Everything is invented. Do not reuse or paraphrase the title of a paper you know. Do not name any real system, model, dataset, benchmark, software product, device brand, company, university, laboratory, conference, or person. Do not cite anything and do not give a year or a web address. Real languages, countries, scientific concepts and generic method names are fine.
    - If a paper needs a name for its own system or dataset, do without one, or describe it in plain words.
    - The 8 papers of one topic differ in what they study, in method and in finding. Do not write 8 variations of one study.
    - Vary the form of the titles: plain statements, questions, a short name with a subtitle after a colon, findings. Do not open more than a few titles the same way.
    - Vary how the abstracts open. Do not start most of them with "We" or "This paper".
    - Title: 4 to 16 words, at most 120 characters, title case or sentence case, no period at the end.
    - Abstract: 45 to 70 words, two to four sentences, one paragraph. Say what was studied, how, and what was found; invented numbers are fine when they are plausible. It ends with a period.
    - Plain ASCII only: straight quotes, a plain hyphen, no accented letters, no long dashes, no line breaks inside a string.

    Output: JSON files in `{DIR}/drafts/`, named `{BATCH}-1.json`, `{BATCH}-2.json`, and so on, with the papers of 5 topics in each file (40 papers a file; the last file takes what is left). Each file holds one JSON array of objects with exactly these keys:

    ```json
    {"topic": "<the topic id>", "title": "<title>", "abstract": "<abstract>"}
    ```

    Write one file at a time. When all files are written, run

    ```
    node {DIR}/validate-drafts.cjs {BATCH}
    ```

    and fix what it reports, by rewriting the entries it names, until its last line is `OK`. Do not edit the validator or the batch file, and write nothing outside `{DIR}/drafts/`.

    Last, write `{DIR}/drafts/{BATCH}.meta.json` with one object: `{"batch": "{BATCH}", "model_id": "<the exact model ID you are running as, as your system prompt states it>"}`.

    Reply with one line: the batch, the number of papers written, and the validator's last line.

`validate-drafts.cjs` applied the rules that `dev/check-evaluation-text.cjs` applies now to the frozen files. It accepted an abstract of 40 to 75 words, a little wider than the 45 to 70 the prompt asks for.

## The checks

`node dev/check-evaluation-text.cjs` reads these files and ends with `OK`; the business tests run it. For every entry: exactly the three keys; a topic of the list, and eight entries for every topic; a title of 4 to 16 words and at most 120 characters, not in capitals and without a final period; an abstract of 40 to 75 words that ends with a period; plain ASCII; no year, `@` or `#`; none of about 130 names of real systems, datasets, products, companies, institutions and venues, and no mark of a citation. Across all 2,400: no two titles and no two abstracts are the same once case and punctuation are set aside. Within a run: at most 10 abstracts share their first three words and at most 6 titles their first two.

## What was changed after drafting

One entry. Two runs had drafted the same title, "Converting Between Dependency Schemes: How Much Is Lost?", for two different topics. The run that held the second one was asked to write that entry again, title and abstract; it is now "Sampling Sentences for Annotation: Which Texts Make a Treebank Representative?". Nothing else was edited, by hand or by a model.

## What the checks do not show

A list of names cannot prove that no title resembles a real paper's, and word counts say nothing about whether the abstracts read like the abstracts of their field. Both are left for human review, with the realism and variation of the program as a whole.
