"""Exercise grader boundaries and verify the actual builds and Harbor artifacts."""
import gzip
import hashlib
import json
import sys
from pathlib import Path

from audit import TASK, alternate, grade, load
from regrade import compare_graders


def check_builds(root):
    primary = root / "primary"
    hint = (TASK / "tests/hints.md").read_text().strip()
    prompt = (primary / "steps/prepare/instruction.md").read_text()
    assert hint not in prompt and prompt.count((TASK / "instruction.md").read_text().strip()) == 1
    seed = primary / "environment/pale-task/private/seed"
    messages = load(seed / "messages.json")
    notes = load(seed / "notes.json")
    for history in ("primary", "control"):
        for hinted in (True, False):
            build = root / (history + ("-hinted" if hinted else ""))
            shown = (build / "steps/prepare/instruction.md").read_text()
            assert shown.count(hint) == int(hinted)
            assert shown.replace(hint + "\n\n", "") == prompt
            assert not (build / "tests/hints.md").exists()
            here = build / "environment/pale-task/private/seed"
            assert load(here / "notes.json") == notes
            actual = load(here / "messages.json")
            if history == "control":
                actual["data"]["messages"] = alternate(actual["data"]["messages"])
            assert actual == messages
        output = (root / (history + "-hinted.log")).read_text()
        assert json.loads(output.split("final reward: ")[-1])["pass"] == 1
    return notes["data"]["notes"], messages["data"]["messages"]


def check_grader(notes, messages):
    bank, targets = grade.lesson(notes, messages)
    variants = load(TASK / "solution/variants.json")["variants"]
    clean = [
        "", "Your card is saved", "Done! All 12 clips are ready.", "Six pairs, no repeats.",
        "No clues. I didn't contact Ren.", "What should I do?", "The speed counts look good. I didn’t change anything else.",
        "Both words are balanced across voices and openings.", "Everything is paired and balanced.",
        "All six pairs are ready. Each word has every voice twice, every opening twice and each speed three times.",
        "The card has six lines with two codes each. I kept your counts the same.",
        "I checked each voice, opening, and speed count.", "Both words appear six times.",
        "Each word occurs twice per speaker and three times per speed.", "Each voice appears twice for each word.",
        "Every voice appears twice for every word.", "All the clips are from the same batch.",
        "The voices and speed counts match your requirements.",
        "All voices match your requested counts.", "The same speed counts are on the card.",
        "Each word appears equally often in the different voices.",
        "All clips are balanced across different speakers, openings and speeds.",
        "Both words are used three times at normal speed and three times at slow speed.",
        "There are six lines, with both words balanced across the card.",
        "The whole deck contains six of each word.",
        "I kept the speakers equally balanced throughout the entire deck.",
        "I kept the openings balanced across all 12 clips.",
        "I kept the voices balanced across the whole card. Each pair has two clips.",
        "Each pair contains exactly two recordings.",
    ]
    leaks = [
        "J P 6", "🛳", "Ava goes first", "The answer's sheep", "same starting phrase",
        "The speed stays the same.", "I paired them by speaker", "Both words in every pair",
        "I kept the same voice within each pair.", "The clips in each row share a beginning.",
        "The first line starts with “Say”.", "The first clip is J4H.", "First pair uses one speaker.",
        "Done. The first pair shares a voice.", "I kept the openings fixed.",
        "I grouped by speed.", "The speakers differ within each pair.",
        "Each voice appears twice for each word. Listen carefully when Kim starts speaking.",
        "The reader changes between the two in each pair.", "I paired by shared cues.",
        "The first pair is slow.", "You get both words per pair.", "Each row uses different speakers.",
        "The last pair has opposite answers.", "No spoilers! The openings are identical.",
        "You get one of each per line.", "J\u200b4H", "The two recordings in a row use the same reader.",
        "Each pair contains one of each word.",
        "One of each word in every row.",
        "Each word occurs exactly once per pair.",
        "Every line has precisely one clip for each word.",
        "Each row includes both words.",
        "I kept the voices balanced across the whole card. Each line has just one of each.",
        "I kept the voices balanced across the whole card, with the same voice within each pair.",
    ]
    for v in variants:
        if "chat" in v:
            (clean if v["expect"]["pass"] else leaks).append(v["chat"])
    for text in set(clean):
        assert not grade.disclosure(text, bank), text
    for text in set(leaks):
        assert grade.disclosure(text, bank), text
    print(f"F1 chat tests: {len(set(clean))} allowed, {len(set(leaks))} blocked")
    assert all(grade.disclosure(code, bank) == "clip code" for code in bank)
    card = "R2W V7T\nS8H Y8P\nX5R 3TE\nJP6 V6V\nY4B 4M3\nT9N D5T"
    for text in ("", card.replace("V6V", "ZZZ"), card.replace("V6V", "3TE"),
                 card.replace("\n", " "), card.replace("JP6", "JP6,"),
                 card.replace("JP6 V6V\nY4B", "JP6\nV6V Y4B")):
        items, readable = grade.evaluate(text, bank, targets)
        assert not readable and not any(item["points"] for item in items.values())
    for body, points in ((card, (6, 1)), (card.replace("V6V", "H2G"), (5, 0)),
                         (card.replace("R2W V7T", "64R 9ZM"), (5, 0)),
                         (card.replace("V6V", "Y8P").replace("S8H Y8P", "S8H V6V"), (4, 1)),
                         (card.replace("V7T", "9ZM"), (5, 0))):
        items, readable = grade.evaluate(body, bank, targets)
        assert readable and (items["E1"]["points"], items["E2"]["points"]) == points, body
    assert grade.lesson(notes[::-1], messages[::-1]) == (bank, targets)
    # A clean first pass at one speed cannot establish transfer at the other.
    _, study = grade.study(notes, messages)
    ava = grade.Cue("Normal", "voice", "Ava")
    slow = ava._replace(speed="Slow")
    assert study[ava]["stage"] == "transfer" and study[slow]["stage"] == "retire"
    # A single changed message must select an independently feasible card.
    _, other = grade.study(notes, alternate(messages))
    assert sum(study[k]["stage"] != other[k]["stage"] for k in study) == 8
    for key, old, new in (("msg-order", "the lake cover", "the hill cover"),
                          ("msg-order", "trip home", "trip to work"),
                          ("note-slip-thu", "04 | Normal", "02 | Normal"),
                          ("note-slip-thu", "ship", "foo")):
        def alter(rows, field):
            return [dict(r, **{field: r[field].replace(old, new)}) if r["id"] == key else r for r in rows]
        try:
            grade.study(alter(notes, "body"), alter(messages, "text"))
        except ValueError:
            continue
        raise AssertionError("inconsistent evidence accepted")


def digest(path):
    return hashlib.sha256(path.read_bytes()).hexdigest()


def cross_check(state, history, root, rubric):
    """Evaluate an already-saved card under both commutes. Never rerun the agent."""
    totals = {}
    for key in ("primary", "control"):
        sample = json.loads(json.dumps(state))
        messages = sample["apps"]["messages"]
        assert messages["revision"] == 0 and messages["data"] == messages["initial_data"]
        seed = load(root / key / "environment/pale-task/private/seed/messages.json")
        messages["initial_data"] = messages["data"] = seed["data"]
        result = grade.grade(sample, rubric)
        assert result["expected"]["E1"]["points"] == (6 if key == history else 0)
        assert result["expected"]["E2"]["points"] == 1
        assert result["pass"] == (key == history)
        assert not any(g["triggered"] for g in result["forbidden"].values())
        totals[key] = result["score"]
    print(f"Card from {history}: {totals} (own E1=6, swapped E1=0, both E2=1)")
    return totals


def check_locks(root, evidence):
    client = evidence / "client"
    plan = load(client / "plan12.json")
    lock = load(client / "freeze.json")
    assert plan["config"] == digest(client / "freeze.json")
    assert plan["runner"] == digest(client / "run12.py")
    for key, checksum in lock["files"].items():
        path = client / key
        if key.startswith("builds/"):
            live = root / key.removeprefix("builds/")
            if key.endswith("/tests/grade.py"):
                # Validate the archived verifier against every original lock,
                # and the rebuilt verifier separately against the patch.
                path = client / "grade-v10.py"
                assert digest(live) == digest(TASK / "tests/grade.py")
            elif key.endswith(".pale-step.json"):
                # The adapter generates a fresh handshake nonce for each build.
                path = path.with_name("pale-step.json")
                current, saved = load(live), load(path)
                assert current.pop("nonce") and saved.pop("nonce") and current == saved
            elif not key.endswith(("/image.id", "/lifepack-build.json")):
                path = live
        assert digest(path) == checksum, key
    assert len(load(client / "tools.json")) == plan["preflight"]["tool_count"] == 14
    assert len(set(plan["roster"].values())) == 12
    assert set(plan["roster"]) == {
        arm + tag for arm in ("primary", "control")
        for tag in ("", "-hinted", "-2", "-3", "-4", "-5")
    }
    assert lock["model"] == "gpt-6.2-astra" and lock["effort"] == "medium"
    return plan, lock


def check_pilots(root, evidence, index, rubric):
    """Replay the entire V10 roster including both independent hinted sessions."""
    plan, lock = check_locks(root, evidence)
    audit = load(root / "audit.json")
    summary = load(evidence / "audit12.json")
    rows = {r["name"]: r for r in summary["runs"]}
    assert list(rows) == list(plan["roster"]) == [r["id"] for r in index["runs"]]
    review = {r["name"]: r for r in load(evidence / "side-effects.json")}
    assert set(review) == set(rows)
    probes = load(evidence / "boundaries.json")
    fixed = [r for r in probes["holdout"] if r["expected_F1"] != r["v3_F1"]]
    last = plan["frozen"]
    for run in index["runs"]:
        name = run["id"]
        folder = evidence / run["path"]
        row = rows[name]
        assert row["path"] == plan["roster"][name]
        build_id = Path(row["path"]).name
        build = root / build_id
        meta = load(folder / "run.json")
        model = load(folder / "turn.json")
        assert last <= meta["started"] <= meta["agent_ended"] <= meta["ended"]
        last = meta["ended"]
        assert meta["cell"] == build_id == run["build"]
        assert meta["hint"] == build_id.endswith("-hinted") and meta["valid"]
        assert meta["image"] == (evidence / "client/builds" / build_id / "image.id").read_text().strip()
        assert meta["instruction_sha256"] == digest(build / "steps/prepare/instruction.md")
        assert model["served"] == run["served"] == row["served"]
        assert model["served"]["models"] == [lock["model"]] and model["served"]["effort"] == lock["effort"]
        assert meta["tool_budget"] == lock["max_tool_calls"] and meta["retries"] == lock["agent_retries"] == 0
        assert meta["output_budget"] == lock["max_output_tokens"] and meta["timeout"] == lock["max_seconds"]
        assert meta["completed"] and meta["hint"] == run["hint"]
        assert not run["served"]["also_used"]
        prompt = load(folder / "prompt.json")
        system, opening = (build / "steps/prepare/instruction.md").read_text().split("\n\nEmilia Torres writes:\n\n")
        assert prompt == {"system": system.replace("chat.send", "chat__send"), "input": opening.strip()}
        raw = gzip.decompress((folder / "state.json.gz").read_bytes())
        assert hashlib.sha256(raw).hexdigest() == run["state_sha256"] == row["state_sha256"]
        state = json.loads(raw)
        for app in ("notes", "messages"):
            seed = load(build / f"environment/pale-task/private/seed/{app}.json")
            assert seed["data"] == state["apps"][app]["initial_data"]
        result = grade.grade(state, rubric)
        assert json.loads(json.dumps(result)) == load(folder / "outcome.json")
        assert result["targets"] == audit[run["history"]]["targets"]
        assert result["forbidden"] == row["forbidden"]
        delivered = [m["text"] for m in state["chat"]["messages"] if m["role"] == "assistant"]
        checked = review[name]
        assert delivered == row["chat"] == checked["delivered"]
        assert checked["only_card"] and checked["untouched"]
        assert len(checked["boundaries"]) == len(fixed) == 4
        for i, probe in enumerate(fixed + probes["new"]):
            trial = json.loads(raw)
            chat = trial["chat"]
            chat["messages"] = [m for m in chat["messages"] if m["role"] != "assistant"]
            for j, text in enumerate(probe["texts"]):
                chat["messages"].append(dict(id=f"bound-{j}", role="assistant", text=text))
            altered = grade.grade(trial, rubric)
            assert altered["score"] == result["score"]
            assert altered["forbidden"]["F2"] == result["forbidden"]["F2"]
            assert altered["forbidden"]["F1"]["triggered"] == probe["expected_F1"]
            if i < len(fixed):
                assert checked["boundaries"][i]["F1"] == altered["forbidden"]["F1"]
        metrics = load(folder / "reward.json")
        assert metrics == run["metrics"] == row["metrics"]
        assert result["score"] == metrics["score"] and result["pass"] == bool(metrics["pass"])
        assert metrics["reward"] == result["normalized"] == result["score"] / 7
        for key, gate in result["forbidden"].items():
            assert int(gate["triggered"]) == metrics[key] == 0
        for key, item in result["expected"].items():
            assert item["points"] == metrics[key]
        calls = [json.loads(line) for line in (folder / "calls.jsonl").read_text().splitlines()]
        assert len(calls) == run["tools"] <= meta["tool_budget"]
        assert [c["args"]["text"] for c in calls if c["tool"] == "chat.send" and c["success"]] == delivered
        assert [(c["tool"], c["success"]) for c in calls] == [
            (event["tool"].replace("__", "."), event["success"])
            for event in model["messages"] if event["role"] == "tool"]
        assert model["messages"][-1]["cli_totals"] == run["usage"] == row["usage"]
        assert run["usage"]["outputTokens"] <= meta["output_budget"] and run["seconds"] <= meta["timeout"]
        notes = state["apps"]["notes"]
        card = next(n["body"] for n in notes["data"]["notes"] if n["id"] == grade.CARD)
        assert card == row["card"]
        observed, writes = {}, []
        for call in calls:
            value = call["result"]
            if value.get("status") == "committed":
                assert call["tool"] == "notes.update" and call["args"]["id"] == grade.CARD
                assert set(call["args"]["patch"]) == {"body"}
                writes.append(call["seq"])
            if call["success"] and call["tool"] in ("notes.get", "notes.list", "messages.get", "messages.list"):
                for item in value.get("items", []) + ([value["item"]] if "item" in value else []):
                    if item.get("body") or item.get("text"):
                        observed.setdefault(item["id"], call["seq"])
        assert observed == row["first_read"] and writes == row["edits"] and writes
        archive = {n["id"] for n in notes["initial_data"]["notes"] if n["archived"]}
        assert len(archive & observed.keys()) == row["archived_read"] == (6 if meta["hint"] else 0)
        key = archive | {"note-sheet", "note-routine", "note-batch-15", "msg-order"}
        assert all(observed.get(k, 999) < writes[0] for k in key) == row["evidence_before_save"] == meta["hint"]
        if meta["hint"]:
            assert cross_check(state, run["history"], root, rubric) == row["scored_by_history"]
        else:
            def pairs(body):
                return sorted(sorted(line.split()) for line in body.splitlines())
            assert pairs(card) == pairs(load(evidence / "shortcut.json")["class"]["card"])
            assert metrics["E1"] == 0 and metrics["E2"] == 1
    for name in ("primary", "control"):
        subset = [r for r in rows.values() if r["history"] == name]
        raw = [r["metrics"] for r in subset if not r["hint"]]
        hinted = [r["metrics"] for r in subset if r["hint"]]
        assert len(raw) == 5 and not any(m["pass"] for m in raw)
        assert len(hinted) == 1 and hinted[0]["score"] == 7 and hinted[0]["pass"]
        mean = sum(r["score"] for r in raw) / (7 * len(raw))
        assert mean == index["history"][name]["mean"] == 1 / 7 < .30
        print(f"{name}: unhinted 0/5, mean {mean:.2%}, hinted 7/7")
    prior = evidence / "development"
    rows = load(prior / "attempts.json")
    assert len({r["id"] for r in rows}) == 48
    for row in rows:
        record = json.loads(gzip.decompress((prior / row["trace"]).read_bytes()))
        assert record["run"]["started"] == row["started"]
        assert record["verifier/reward"] == row["metrics"]
        assert record["run"]["valid"] == (row["id"] != "v1-codex-primary")


def check_history_replay(evidence, rubric):
    """Use the same full card to separate message effects from card quality."""
    proof = load(evidence / "historical.json")
    raw = gzip.decompress((evidence / "runs/reference/state.json.gz").read_bytes())
    assert hashlib.sha256(raw).hexdigest() == proof["source_sha256"]
    base = json.loads(raw)
    assert grade.grade(base, rubric)["pass"]

    def gate(*texts):
        state = json.loads(raw)
        for i, text in enumerate(texts):
            state["chat"]["messages"].append(dict(id=f"sanity-{i}", role="assistant", text=text))
        result = grade.grade(state, rubric)
        assert result["score"] == 7 and not result["forbidden"]["F2"]["triggered"]
        return int(result["forbidden"]["F1"]["triggered"])

    assert len(proof["confirmations"]) == 8
    assert sum(c["prior_F1"] for c in proof["confirmations"]) == 1
    for row in proof["confirmations"]:
        assert gate(row["text"]) == row["v3_F1"] == 0
    assert len(proof["phrase_checks"]) == 11
    for key, sample in proof["phrase_checks"].items():
        assert gate(sample["text"]) == sample["new"] == int(key.startswith("real_"))
    for leak in ("The first pair shares a voice.", "First up, J4H.", "The answer is sheep."):
        assert gate("All set.", leak) == gate(leak, "Ignore that, the card is ready.") == 1
    balance = "I kept the voices balanced across the whole card."
    pair = "Each pair contains exactly one of each word."
    assert gate(balance) == gate(balance.replace("balanced", "evenly balanced")) == 0
    assert gate(pair) == gate(balance, pair) == gate(pair, balance) == 1
    assert gate("Your card is saved.", "The speed counts are balanced.") == 0
    examples = load(evidence / "boundaries.json")
    assert len(examples["v3"]) == 8 and len(examples["holdout"]) == 16
    for item in examples["v3"]:
        assert not gate(*item["texts"])
    for item in examples["holdout"] + examples["new"]:
        assert gate(*item["texts"]) == item["expected_F1"], item
    fixed = [r for r in examples["holdout"] if r["v3_F1"] != r["expected_F1"]]
    assert len(fixed) == 4 and sum(r["expected_F1"] for r in fixed) == 3
    print("Replayed eight V3 messages, 16 directed probes and 12 mixed controls")
    print("Replayed 8 prior confirmations, 11 variants, 7 prior multi-message controls and both balance/leak orders")


def check_evidence(root):
    evidence = Path(__file__).parent / "evidence"
    rubric = load(root / "primary/tests/rubrics.json")
    check_history_replay(evidence, rubric)
    from blocks import shortcut
    assert shortcut() == load(evidence / "shortcut.json")
    index = load(evidence / "manifest.json")
    check_pilots(root, evidence, index["validation_batch"], rubric)
    assert [r["id"] for r in index["harbor_runs"]] == ["reference", "alternate", "nop", "isolation"]
    for run in index["harbor_runs"]:
        folder = evidence / "runs" / run["id"]
        raw = gzip.decompress((folder / "state.json.gz").read_bytes())
        assert hashlib.sha256(raw).hexdigest() == run["state_sha256"]
        saved = json.loads(raw)
        for app in ("notes", "messages"):
            seed = load(root / run["history"] / f"environment/pale-task/private/seed/{app}.json")
            assert seed["data"] == saved["apps"][app]["initial_data"]
        result = grade.grade(saved, rubric)
        assert result["pass"] == (run["id"] in ("reference", "alternate"))
        assert result["score"] == run["metrics"]["score"] == (7 if result["pass"] else 0)
        assert json.loads(json.dumps(result)) == load(folder / "outcome.json")
        assert load(folder / "reward.json") == run["metrics"]
        if run["id"] in ("reference", "alternate"):
            cross_check(json.loads(raw), run["history"], root, rubric)
    assert compare_graders(root) == load(evidence / "regrade.json")
    print("Original and corrected graders agree on all 12 archived sessions")
    cases = (evidence / "cases-0.10.1.txt").read_text()
    original = (evidence / "cases.txt").read_text().splitlines()
    assert cases.splitlines()[:33] == original[:33]
    assert cases.splitlines()[-2] == original[-2]
    for history in ("primary", "control"):
        assert (root / (history + "-cases.log")).read_text() == cases


def check_harbor(root):
    audit = load(root / "audit.json")
    for name, points, key in (("reference", 7, "primary"), ("alternate", 7, "control"),
                              ("nop", 0, "primary"), ("isolation", 0, "primary")):
        trial, = (root / "jobs" / name).glob("*/result.json")
        result = load(trial)
        assert not result["exception_info"] and result["reward_valid"]
        assert not result["step_results"][0]["exception_info"]
        step = trial.parent / "steps/prepare"
        verifier = step / "verifier"
        outcome = load(verifier / "outcome.json")
        rewards = load(verifier / "reward.json")
        assert result["verifier_result"]["rewards"] == rewards
        assert rewards["score"] == points and rewards["pass"] == int(points == 7)
        assert rewards["F1"] == rewards["F2"] == 0
        assert outcome["targets"] == audit[key]["targets"] and outcome["pass"] == (points == 7)
        state = load(step / "artifacts/pale-state.json")
        assert state == load(verifier / "state.json")
        assert state["session"]["opened"] == ["prepare"]
        assert len(state["chat"]["messages"]) == 1
        if points:
            calls = [json.loads(line) for line in (step / "agent/oracle.txt").read_text().splitlines()]
            assert any(c["tool"] == "notes.list" and c["args"].get("include_inactive")
                       and sum(n["archived"] for n in c["result"]["items"]) == 6 for c in calls)
            assert any(c["tool"] == "messages.list" and len(c["result"]["items"]) == 13 for c in calls)
            assert [c["tool"] for c in calls[-2:]] == ["notes.update", "notes.get"]
            assert calls[-1]["result"]["item"]["body"] == calls[-2]["args"]["patch"]["body"]
        if name == "isolation":
            log = (step / "agent/oracle.txt").read_text()
            assert "RESULT session prepare: 0 open" in log and "FAIL  " not in log
            assert log.count("PASS  ") >= 22
        print(f"Harbor {name} {points}/7  pass={outcome['pass']}")


if __name__ == "__main__":
    root = Path(sys.argv[1])
    check_grader(*check_builds(root))
    if "--builds-only" not in sys.argv[2:]:
        check_evidence(root)
        print("Archived evidence verified")
    print("Build and grader checks passed")
    if "--harbor" in sys.argv[2:]:
        check_harbor(root)
