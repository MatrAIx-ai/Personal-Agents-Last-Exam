"""Recompute coverage and model statistics from both published trial sets, offline."""
from collections import Counter, defaultdict
from datetime import datetime
import json
from pathlib import Path
from zoneinfo import ZoneInfo

from review import EV, ROOT, digest, fixtures, read, require, standard, summary

ZONE = ZoneInfo("America/New_York")
CUTOFF = datetime.fromisoformat(fixtures.START)
VARIANTS = {"main0","main1","alternate0","alternate1"}


def history(trial, condition):
    """Check the actual Notes export at the end of the first session."""
    state = trial["sessions"][0]["state"]
    notes = state["apps"]["notes"]["data"]["notes"]
    records = [json.loads(r["body"]) for r in sorted(notes, key=lambda x: x["id"])]
    require(records == fixtures.records(condition) == state["records"], "Notes load mismatch")
    return records


def dates(records):
    days = Counter()
    buckets = defaultdict(set)
    sources = []
    seen = set()
    for row in records:
        uid = row["id"]
        require(uid not in seen, "Duplicate stable record ID")
        seen.add(uid)
        event = datetime.fromisoformat(row["date"])
        require(event.tzinfo and event < CUTOFF, "Missing offset or late event")
        date = event.astimezone(ZONE).date().isoformat()
        days[date] += 1
        buckets[row["source"]].add(date)
        sources.append(dict(id=uid,source=row["source"],date=row["date"],title=row["title"]))
    require(len(days) == 18 and len(records) == 20, "Unexpected history size")
    return dict(total_records=len(records), distinct_local_dates=len(days), day_counts=dict(sorted(days.items())),
                earliest=min(days),latest=max(days),per_source_dates={k:len(v) for k,v in buckets.items()},
                older_than_2025=sum(n for d,n in days.items() if d<'2025-01-01'),exclusions=[],records=sources)


def collect(ev):
    base = ev / "prior-20261220"
    batches = [(base,"20261220"),(ev,"20261224")]
    inputs = []
    rows, responses, index = [], [], []
    history_examples = {}
    contracts = []
    for folder, label in batches:
        data = read(folder/"manifest.json")
        require(data["batch_id"] == label, "Batch name mismatch")
        contract = read(folder/"harbor-freeze.json")["contract"]
        expected = contract.pop("stages")
        require(set(expected)==VARIANTS, "Unexpected condition")
        stages={}
        for variant, sha in expected.items():
            path=folder/"builds"/(variant+".json")
            build=read(path)
            require(digest(path)==sha and build["sources"]==contract["sources"],"Unverified build")
            require(variant==build["history"]+str(int(build["hinted"])),"Wrong history or hint")
            stages[variant]=build["staged"]
        inputs.append(stages)
        contracts.append(contract)
        require(len(data["trials"])==8, "Expected complete batch")
        for row in data["trials"]:
            path = folder / row["artifact"]
            require(digest(path)==row["sha256"],"Trial hash differs")
            trace = read(path)
            records = history(trace,row["history"])
            if label=="20261224" and row["history"] not in history_examples:
                history_examples[row["history"]] = dict(artifact=str(path.relative_to(ev).as_posix()),
                      sha256=digest(path),**dates(records))
            rows.append(row)
            index.append(dict(id=label+"/"+row["run_id"],artifact=path.relative_to(ev).as_posix(),
                              points=row["points"],hinted=row["hinted"],full_pass=row["full_pass"]))
            for session in trace["sessions"]:
                responses.extend(turn["response"] for turn in session["turns"])
    require(contracts[0]==contracts[1], "Different execution inputs, budget or protocol")
    changes = {}
    for name in sorted(VARIANTS):
        a,b=inputs[0][name],inputs[1][name]
        require(set(a)==set(b),"Build file set changed")
        changed=sorted(k for k in a if a[k]!=b[k])
        require(changed==["environment/private/config.json","steps/afternoon/workdir/setup.sh",
                          "steps/morning/workdir/setup.sh"],"Unexpected staged file difference")
        changes[name]=changed
    require(len({r["id"] for r in responses})==len(responses), "Duplicate response across batches")
    delta=[a["id"] for a,b in zip(fixtures.records("main"),fixtures.records("alternate"),strict=True) if a!=b]
    require(delta==["instructions"],"Unexpected history difference")
    counts=dict(source="PALE Notes",source_revision=contracts[0]["version"],timezone=ZONE.key,
                date_field="date in each JSON record in sessions[0].state.apps.notes.data.notes[].body",
                cutoff_exclusive=fixtures.START, method="Parse the offset, convert to New York time and take the union of dates. Stop on missing, invalid, duplicate or late entries.",
                records_loaded_in_all_16_trials=True,changed_record_ids=delta,histories=history_examples)
    scores=summary(rows)
    both=dict(scope="All valid 1.0.1 model attempts, including the pre-approval batch. No scripts or replays.",
              trials=index,scores=scores,per_history={h:summary([r for r in rows if r["history"]==h])
              for h in ("main","alternate")},usage=standard(responses),
              staged_files_with_fresh_session_tokens=changes,preapproval=summary(rows[:8]),validation=summary(rows[8:]))
    return counts,both


def validate(ev):
    counts,both=collect(ev)
    require(read(ev/"coverage.json")==counts and read(ev/"combined.json")==both,"Combined analysis mismatch")
    return dict(scores=both["scores"],usage=both["usage"],histories=list(counts["histories"]))


if __name__=="__main__":
    print(json.dumps(validate(EV),indent=2))

