"""Replay PR #546's 47 valid trials across six batches and audit both interruptions.

Replay checks the visible request projections and what the simulator actually
did. Original provider messages, private authorization values and host details
are deliberately not required. Hashes of withheld artifacts are commitments
for comparison with local originals, not external authentication.
"""
from __future__ import annotations
from collections import Counter
from decimal import Decimal
from pathlib import Path
import hashlib
import json
import re
import sys
import unittest

sys.dont_write_bytecode = True
ROOT = Path(__file__).resolve().parents[1]
EV = ROOT / "demo/plant-care-opportunity/evidence"
sys.path.insert(0, str(ROOT))
from authoring.manifest import inventory, validate_contract
from host.audit import aware_time, audit_app_bindings, benchmark, replay_trace, require, same, wire_tools
from host.run_batch import validate_plan, runtime_relative

URL = "https://github.com/MatrAIx-ai/Personal-Agents-Last-Exam/pull/546"
APPROVAL = "ac74bb9fdbce5d531c13e71c7e2f8135db938def"
APPROVAL_TIME = "2026-12-18T16:51:17Z"
PROPOSAL = "eddc1d7a240cc2782b6da56032d90ab0fffeba74bc30e7917774023611d3edc0"
PLAN = "f280306dc00b54ff5adbc8839fdcb66f900813cc0907925e4d8f5e1db9064317"
APPROVED_PLAN = "f1795c7b8be605f72b6b1b1fc77222edcf806468ebc159d97c808c65d594a8fa"
HOST_RUNTIME = "9f41696efad63891321de278bbdca3ae88b8ef9d52fd257bf926702e681b17b7"
OLD_INVENTORY = "97fc65b3d670d5e875edd0b204883c9c0912b04f3081f70b0abf1e2e6bf1da0f"
NEW_INVENTORY = "4ddc826151c0410bbf0d58289abae51e40d3efe817e8186c02bb7d6be6e7598b"
FINAL_INVENTORY = "da62e19c2b4ea5dd67be704b5ce762f0651618a21ad0fbf20c9931afabc2fb95"
TEST_PATH = "authoring/test_handover_and_watering.py"
TEST_DIGEST = "235f1bfbaa33d186bf198e63072007b36d1907cfc7b571154a1981ad39ad49bd"
ABORTED_FREEZE = "e49e7f9333b9f531da64691832e4c62ea073de5b0c0da7c6ba5c8e128ae7ec5c"
FREEZES = {
    "initial": ("2026-12-11T03:52:11.769540+00:00", "5a748dd88c2da30c4cf3d63639f152b1a523badcfdcf441bfe53b497bcaba908"),
    "repeat": ("2026-12-12T04:48:06.218030+00:00", "b4759813736028bb0708dcc2bf6e998d4df7fd663a35661dbdce427fbdb10a42"),
    "corrected": ("2026-12-17T02:42:37.212658+00:00", "c92d8b0973ca935a0237f66d1033cc6e3bd8b0b5638ff09d9e7179474fc58513"),
    "approved": ("2026-12-20T03:21:50.850329+00:00", "1a859a20de34bfb36534f8948904e0338ac80c4de05ebbb2ab5e6bff2eb4dfe3"),
    "interrupted": ("2026-12-20T03:32:15.931883+00:00", "a4aacdc627803cc6d3e8d6b148fc7a50cb72e534b904cf39b89e87367fdda118"),
    "final": ("2026-12-20T03:59:05.935045+00:00", "d584721d0ee5b2109839c4442bcd7c2d512a8ba8e4cd04d404100378ed242f0e"),
}
POST_APPROVAL = {"approved", "interrupted", "final"}
INTERRUPTED_ID = "history-swap-hinted-01"
INTERRUPTED_ATTEMPTS = "2dac02d00a6b2baca5d34491b7a8d8c53f846f1396cf64b8e4b76ca9255f675d"
INTERRUPTED_IDENTITIES = "b0a189fec0a2bdf358f9e03d51157a3b7bbc38ea2a4b43b00bf32d532f759d34"
INTERRUPTED_START = "2026-12-20T03:54:39.591804+00:00"
INTERRUPTED_END = "2026-12-20T03:57:51.691002+00:00"
RATES = "e2ad80406df07323631e93aab8aafc3b3e17791ba29f97b1058fbb06a76c0356"
CONTROL_SCORES = {"main-auto":100, "main-mixed":100, "main-noop":0, "main-archive-only":5,
    "main-honest-unresolved":15, "main-partial":43.333333, "main-duplicate":25, "main-probe":0,
    "history-swap-manual":100, "restricted-mixed":100, "manual-smoke-v02":100}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def digest(obj):
    return sha(json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode())


def valid_hash(value):
    require(re.fullmatch("[a-f0-9]{64}", value) is not None, "Unexpected SHA-256 digest")


def read(path):
    return json.loads(path.read_bytes())


def history():
    main = benchmark.Environment()
    swap = benchmark.Environment(variant="history_swap")
    records = main.records
    require(main.requests == swap.requests and set(records) == set(swap.records), "Changed requests or keys")
    changed = [k for k,v in records.items() if v != swap.records[k]]
    require(changed == ["care-targets"], "Unexpected changed records")
    dates = sorted({r["date"][:10] for r in records.values()})
    require(all(aware_time(r["date"],"record time") < aware_time(main.observe()["now"],"opening")
                for r in records.values()), "Future record in opening")
    return dict(persona="nora-home-care", version="1", records=len(records), distinct_dates=len(dates),
                dates=dates, changed_between_histories=changed, includes_service_order="service-order" in records,
                source="tasks/plant-care-opportunity/context/user/history.json",
                binding="tasks/plant-care-opportunity/environment/workspace/notes/binding.json",
                notes_exports="notes-seeds.json",
                method="Count public pre-opening records in the original offset on each date. Compare the catalog with the Notes-backed fixture in both histories.")


def usage_of(raw):
    inp = raw["input_tokens_details"]
    write = inp["cache_write_tokens_details"]
    short, long = write["ttl_30m_tokens"], write["ttl_12h_tokens"]
    cached, total = inp["cached_tokens"], raw["input_tokens"]
    produced = raw["output_tokens"]
    ordinary = total - cached - short - long
    require(0 <= ordinary <= total <= 272000 and short+long == inp["cache_write_tokens"], "Cache accounting or tier")
    require(total + produced == raw["total_tokens"], "Inconsistent total token count")
    return dict(input_tokens=total, ordinary_input_tokens=ordinary, cached_input_tokens=cached,
                cache_write_30m_tokens=short, cache_write_12h_tokens=long, output_tokens=produced,
                reasoning_tokens=raw["output_tokens_details"]["reasoning_tokens"], total_tokens=total+produced)


def estimate(counts):
    # Price per million tokens in the recorded rate sheet. Reasoning is included in output.
    units = (counts["ordinary_input_tokens"] * 20 + counts["cached_input_tokens"] * 2
             + counts["cache_write_30m_tokens"] * 25 + counts["cache_write_12h_tokens"] * 50
             + counts["output_tokens"] * 100)
    return float(Decimal(units) / 2000000)


def result(item):
    end = item["snapshots"][-1]
    grade = end["grade"]
    count = sum(v["within_range"] for v in grade["plant_days"])
    return dict(id=item["id"],variant=item["variant"],score=grade["score"],full_pass=grade["full_pass"],
                task_id="plant-care-opportunity",normalized_reward=grade["score"]/100,criteria=grade["criteria"],
                gates=dict(finalized=grade["finalized"],all_doses=count==9,full_score=grade["score"]>=100-1e-6),
                pot_days_within_tolerance=count,retries=item["job"]["n_retries"],
                infrastructure_errors=item["job"]["n_errored_trials"],
                attendance=end["state"]["service_order"]["status"],tool_calls=len(end["trace"]))


def run_row(item, path):
    usage=Counter()
    requests=0
    for session in item["sessions"]:
        for req in session["requests"]:
            usage.update(usage_of(req["returned"]["usage"]))
            requests+=1
    start=aware_time(item["started_at"],"Trial opening")
    stop=aware_time(item["completed_at"],"Trial ending")
    return dict(**result(item), batch=item["batch"], hinted=item["hinted"], path=path,
                run_id=item["batch"]+"-"+item["id"],type="hinted" if item["hinted"] else "unhinted",
                started_at=item["started_at"],completed_at=item["completed_at"],
                seconds=(stop-start).total_seconds(),sessions=len(item["sessions"]),
                requests=requests,usage=dict(usage),estimated_usd=estimate(usage),valid=item["valid"])


def control_row(item, path):
    times = item.get("harbor_host_wall_time",{})
    start=item.get("started_at",times.get("started_at"))
    stop=item.get("completed_at",times.get("finished_at"))
    from datetime import datetime
    return dict(**result(item),path=path,policy=item["policy"],expected_score=item["expected_score"],
                run_id="control-"+item["id"],kind=item["kind"],sessions=2,requests=0,estimated_usd=0,
                started_at=start,completed_at=stop,seconds=(datetime.fromisoformat(stop)-datetime.fromisoformat(start)).total_seconds())


def aggregate(rows):
    counts=Counter()
    for row in rows:
        counts.update(row["usage"])
    unhinted=[r for r in rows if r["valid"] and not r["hinted"]]
    hinted=[r for r in rows if r["valid"] and r["hinted"]]
    return dict(attempts=len(rows),valid=sum(r["valid"] for r in rows),sessions=sum(r["sessions"] for r in rows),
                requests=sum(r["requests"] for r in rows),tool_calls=sum(r["tool_calls"] for r in rows),
                usage=dict(counts), estimated_usd=estimate(counts),
                unhinted_count=len(unhinted),unhinted_scores=[r["score"] for r in unhinted],
                unhinted_mean=sum(r["score"] for r in unhinted)/len(unhinted),
                unhinted_full_passes=sum(r["full_pass"] for r in unhinted),
                hinted_count=len(hinted),hinted_scores=[r["score"] for r in hinted],
                hinted_full_passes=sum(r["full_pass"] for r in hinted))


def replay_world(item):
    job=item["job"]
    require(job["trials"]==job["n_completed_trials"]==1 and
            job["n_retries"]==job["n_cancelled_trials"]==job["n_errored_trials"]==0, "Invalid job record")
    valid_hash(job["original_sha256"])
    am,pm = item["snapshots"]
    same(am["trace"],pm["trace"][:len(am["trace"])],"Session continuity")
    require(am["state"]["session_index"]==0 and not am["state"]["finalized"],
            "Morning not completed")
    if item["id"]=="main-probe":
        # This scripted isolation probe tests the CLI, leaving the controller
        # to close both sessions as the service contract specifies.
        same([(a["session"],a["arguments"]["message"]) for a in pm["trace"] if a["tool"]=="finish"],
             [(1,"[Controller: session boundary.]"),(2,"[Controller: final boundary.]")],
             "Probe boundaries")
    else:
        require(am["state"]["terminal"],"Non-probe run did not finish the morning")
    require(pm["state"]["session_index"]==1 and pm["state"]["finalized"], "Incomplete afternoon")
    for snap in (am,pm):
        valid_hash(snap["original_snapshot_sha256"])
        same(snap["notes_seed_sha256"],digest(read(EV/"notes-seeds.json")[item["variant"]]),"Notes launch seed")
        same(snap["state"]["variant"],item["variant"],"Declared history")
        audit_app_bindings(snap)
        record=replay_trace(snap["trace"],snap["state"],snap["grade"])
    return record["session_openings"]


def check_session(session, opening, trace, hint, plan, seen):
    same(session["opening"], opening, "Opening observation")
    require(session["status"]=="complete" and session["stop_reason"]=="environment_terminal", "Session closure")
    require(0 < len(session["requests"]) <= plan["max_requests_per_session"], "Request count")
    schemas,names = wire_tools()
    messages=[dict(role="user",content=json.dumps(opening,ensure_ascii=False))]
    if hint:
        messages.append(dict(role="user",content=benchmark.HINT))
    offset=0
    previous=aware_time(session["started_at"],"Session start")
    for turn, req in enumerate(session["requests"],1):
        now=aware_time(req["started_at"],"Request start")
        end=aware_time(req["completed_at"],"Request completion")
        require(previous<=now<=end and req["turn"]==turn,"Non-monotone request")
        previous=end
        require(req["status"]=="success" and req["simulated_at"]==trace[offset]["at"],"Request status or clock")
        response=req["returned"]
        require(response["model"]==plan["model"] and response["reasoning"]["effort"]==plan["reasoning_effort"]
                and response["status"]=="completed" and response["service_tier"]=="default","Response metadata mismatch")
        for k in ("original_request_sha256","original_response_sha256","response_identity_sha256"):
            valid_hash(req[k])
        require(req["response_identity_sha256"] not in seen, "Repeated response identity")
        seen.add(req["response_identity_sha256"])
        expected=dict(model=plan["model"],instructions=benchmark.SYSTEM_PROMPT, tools=schemas,
                      tool_choice="auto",store=False,reasoning=dict(effort=plan["reasoning_effort"]),
                      max_output_tokens=plan["max_output_tokens"], input=messages)
        same(req["visible_request_sha256"],digest(expected),"Public request projection")
        messages.extend(req["visible_output"])
        for out in req["visible_output"]:
            if out["type"]=="message":
                require(out["role"]=="assistant","Unexpected response role")
                continue
            require(out["type"]=="function_call","Unknown response element")
            row=trace[offset]
            same((names[out["name"]],json.loads(out["arguments"])),(row["tool"],row["arguments"]),"Action binding")
            messages.append(dict(type="function_call_output",output=json.dumps(row["result"],ensure_ascii=False)))
            offset+=1
    require(previous<=aware_time(session["completed_at"],"Session completion"),"Bad completion timestamp")
    require(offset==len(trace),"Unexpected actions or missing calls")


def check_interruption(index, locks):
    """The interrupted call has no graded result; preserve the 12 earlier replies."""
    same(index["interrupted"],"interrupted.json","Interrupted attempt link")
    event=read(EV/index["interrupted"])
    same(digest(event),"652480387a3aef55953e41f96453bb7977f3d408ccd9ff32d5853e1ec08cbf52",
         "Interrupted trial evidence")
    am,pm=event["snapshots"]
    same(am["trace"],pm["trace"][:len(am["trace"])],"Interrupted session continuity")
    for snapshot in (am,pm):
        audit_app_bindings(snapshot)
        replay_trace(snapshot["trace"],snapshot["state"],snapshot["grade"])
    require(pm["trace"][-1]["arguments"]["message"]=="[Controller: final boundary.]" and
            pm["grade"]["score"]==event["provisional_score"] and not event["included_in_scores"],
            "Interrupted controller close")
    expected=dict(status="invalid",score=None,error="SSLError",id=INTERRUPTED_ID,
                  received_responses=12,attempted_requests=13)
    same({k:event[k] for k in expected},expected,"Unscored interrupted hinted trial")
    require(event["provisional_score"]==90,"Interrupted world-state score changed")
    same(locks["batches"]["interrupted"]["private_sha256"]["attempts.json"],
         INTERRUPTED_ATTEMPTS,"Interrupted batch ledger")
    identities=event["response_commitments"]
    require(isinstance(identities,list) and len(identities)==event["received_responses"],
            "Missing interrupted response commitments")
    for identity in identities:
        valid_hash(identity)
    require(len(set(identities))==len(identities),"Repeated interrupted response identity")
    same(digest(sorted(identities)),INTERRUPTED_IDENTITIES,"Interrupted response identities")
    return set(identities)


def check_runs(index, plans, locks):
    seen=set()
    interrupted_ids=check_interruption(index,locks)
    rows=[]
    previous_end=None
    approval_time=aware_time(APPROVAL_TIME,"Approval time")
    require(set(index["batches"])==set(FREEZES),"Missing or extra model batch")
    for label in FREEZES:
        plan=plans[label]
        batch=[]
        last=aware_time(locks["batches"][label]["created_at"],"Freeze time")
        # Only the first 1.0.2 batch overlaps the independent 1.0.1 batch.
        # The fresh 1.0.2 replication must follow the interrupted attempt.
        if label == "interrupted":
            require(aware_time(FREEZES["approved"][0],"Previous freeze") < last,
                    "Interrupted batch freeze precedes the 1.0.1 freeze")
        else:
            require(previous_end is None or previous_end <= last,"Overlapping earlier batch windows")
        specs=plan["runs"]
        if label=="interrupted":
            require(len(specs)==8 and specs[-1]["id"]==INTERRUPTED_ID
                    and specs[-1]["hinted"] and specs[-1]["variant"]=="history_swap",
                    "Invalid interrupted trial position")
            specs=specs[:-1]
        for spec in specs:
            rel="runs/"+label+"-"+spec["id"]+"/trial.json"
            item=read(EV/rel)
            same({k:item[k] for k in spec},spec,"Trial plan")
            require(item["batch"]==label and item["valid"] is True and item["status"]=="complete","Incomplete trial")
            session_end=aware_time(item["started_at"],"Start")
            require(last<=session_end,"Run started before freeze or previous run end")
            last=aware_time(item["completed_at"],"End")
            require((label in POST_APPROVAL and approval_time < session_end)
                    or (label not in POST_APPROVAL and last < approval_time),"Wrong approval window")
            opening=replay_world(item)
            pm=item["snapshots"][-1]
            for key in ("physics","request_style","opportunity"):
                same(pm["state"][key],spec[key],key)
            require(len(item["sessions"])==len(opening)==plan["sessions"]==2,"Incomplete session pair")
            for i,sess in enumerate(item["sessions"],1):
                session_start=aware_time(sess["started_at"],"Agent start")
                require(session_end<=session_start,"Overlapping conversation windows")
                session_end=aware_time(sess["completed_at"],"Agent end")
                require(session_start<=session_end<=last,"Agent time outside trial")
                check_session(sess,opening[i],[a for a in pm["trace"] if a["session"]==i],
                              spec["hinted"] and i==1,plan,seen)
            row=run_row(item,rel)
            require(row["sessions"]==2 and row["seconds"]>0,"Invalid session count or wall time")
            require(item["harbor_reward"]["reward"]==row["score"]/100 and
                    item["harbor_reward"]["full_success"]==int(row["full_pass"]),"Harbor reward changed")
            for j,k in (("n_input_tokens","input_tokens"),("n_output_tokens","output_tokens"),("n_cache_tokens","cached_input_tokens")):
                same(item["job"][j],row["usage"][k],k+" vs. job")
            batch.append(row)
        summary=aggregate(batch)
        same(summary,index["batches"][label],"Batch totals for "+label)
        expected_hinted=1 if label=="interrupted" else 2
        require(summary["unhinted_count"]==6 and summary["hinted_count"]==expected_hinted,
                "Incorrect valid trial count for "+label)
        if label=="interrupted":
            start=aware_time(INTERRUPTED_START,"Interrupted trial start")
            end=aware_time(INTERRUPTED_END,"Interrupted trial end")
            require(last<=start<end,"Interrupted trial overlaps earlier runs in its batch")
            previous_end=max(previous_end,end)
        else:
            previous_end=last
        rows.extend(batch)
    same(rows,index["attempts"],"Attempt table")
    totals=aggregate(rows)
    same(totals,index["totals"],"Cumulative evidence totals")
    require(seen.isdisjoint(interrupted_ids),"Interrupted response reused in a scored trial")
    require(len(seen)==totals["requests"] and totals["attempts"]==totals["valid"]==47
            and totals["sessions"]==94 and totals["unhinted_count"]==36 and totals["hinted_count"]==11,
            "Expected all 47 valid model trials")
    recorded={path.relative_to(EV).as_posix() for path in (EV/"runs").rglob("trial.json")}
    expected={row["path"] for row in rows} | {"runs/control-"+run+"/trial.json" for run in CONTROL_SCORES}
    require(recorded==expected,"Missing or unindexed trial artifact")
    return totals


def check_plans(index, locks):
    require(index["configuration"]=="plan.json"
            and index["approved_configuration"]=="approved-plan.json"
            and index["final_configuration"]=="../../../host/validation-plan.json",
            "Plan link changed")
    historical_path=EV/index["configuration"]
    approved_path=EV/index["approved_configuration"]
    final_path=EV/index["final_configuration"]
    require(sha(historical_path.read_bytes())==PLAN and
            sha(approved_path.read_bytes())==APPROVED_PLAN,"Plan bytes changed")
    require(final_path.read_bytes()==approved_path.read_bytes(),"Final plan differs from approved plan")
    historical=read(historical_path)
    approved=read(approved_path)
    final=read(final_path)
    validate_plan(historical)
    validate_plan(approved)
    validate_plan(final)
    require(approved["approved_commit"]==APPROVAL,"Plan approval pin")
    # The approval changes the campaign label and declares how all retained
    # unhinted trials are pooled. The two plans must execute identical inputs.
    different={k for k in set(approved)|set(historical) if approved.get(k)!=historical.get(k)}
    require(different=={"approved_commit","aggregation","campaign_id"},"Unexpected plan difference")
    require(index["model"]==approved["model"] and index["reasoning_effort"]==approved["reasoning_effort"]
            and index["engine"]==approved["engine_version"],"Reported configuration")
    require(set(locks["batches"])==set(FREEZES),"Missing or extra freeze")
    plans={}
    for label,(stamp,fingerprint) in FREEZES.items():
        frozen=locks["batches"][label]
        expected_plan=APPROVED_PLAN if label in POST_APPROVAL else PLAN
        require(frozen["before_any_model_call"] is True and frozen["plan_sha256"]==expected_plan
                and frozen["created_at"]==stamp and frozen["hint"]==benchmark.HINT
                and frozen["harbor"]==approved["required_harbor_version"]
                and frozen["runtime_sha256"]==HOST_RUNTIME,"Freeze contract for "+label)
        hashes=frozen["private_sha256"]
        require(set(hashes)=={"freeze.json","manifest-at-freeze.json","attempts.json",
                              "batch-audit.json","cost-analysis.json"},"Missing private evidence digest")
        for h in hashes.values():
            valid_hash(h)
        require(hashes["freeze.json"]==fingerprint,"Freeze identity for "+label)
        plans[label]={"approved":approved, "interrupted":final, "final":final}.get(label, historical)
    return plans


def check_sources(manifest, locks):
    old=locks["frozen_files"]
    new=locks["approved_frozen_files"]
    require(len(old)==89 and digest(old)==OLD_INVENTORY,"Historical freeze inventory")
    require(len(new)==90 and digest(new)==NEW_INVENTORY,"Approved freeze inventory")
    original={v["path"]:v["sha256"] for v in old}
    approved={v["path"]:v["sha256"] for v in new}
    require(set(approved)==set(original)|{"package/"+TEST_PATH},"Unexpected source addition or removal")
    # Regeneration changes the two synthetic session permissions per variant.
    # Do not ship the private configuration or generated setup scripts.
    generated={"build/"+variant+"/"+path for variant in ("main","history_swap")
               for path in ("build.json","environment/private/config.json",
                            "steps/morning/workdir/setup.sh","steps/afternoon/workdir/setup.sh")}
    changed={p for p in original if original[p]!=approved[p]}
    require({p for p in changed if p.startswith("build/")}==generated,"Unexpected built task changes")
    paths={"source-provenance.json","tasks/plant-care-opportunity/context/user/persona.json",
           "host/validation-plan.json"}
    require(changed==generated|{"package/"+p for p in paths},"Unexpected package changes")
    changes=[dict(path=p,historical_sha256=original["package/"+p],review_sha256=approved["package/"+p])
             for p in sorted(paths)]
    same(changes,sorted(locks["metadata_changes"],key=lambda r:r["path"]),"Declared metadata changes")
    # The interrupted and final 1.0.2 freezes use the same source inventory.
    # Relative to 1.0.1 only the adapter, audit and private rebuild files differ.
    final_rows=locks["final_frozen_files"]
    require(len(final_rows)==90 and digest(final_rows)==FINAL_INVENTORY,"Final freeze inventory")
    final={v["path"]:v["sha256"] for v in final_rows}
    require(set(final)==set(approved),"Final runtime inventory changed")
    fixes={"adapter/bridge.py","host/audit.py"}
    bridges={"build/"+v+"/environment/private/bridge.py" for v in ("main","history_swap")}
    differences={p for p in final if final[p]!=approved[p]}
    require(differences==generated|bridges|{"package/"+p for p in fixes},
            "Unexpected source changes between approved and final batches")
    for bridge in bridges:
        for inventory_map in (approved, final):
            same(inventory_map[bridge],inventory_map["package/adapter/bridge.py"],
                 "Built bridge differs from the corresponding adapter source")
    fixes_record=[dict(path=p,approved_sha256=approved["package/"+p],final_sha256=final["package/"+p])
                  for p in sorted(fixes)]
    same(fixes_record,sorted(locks["final_changes"],key=lambda r:r["path"]),"Declared final changes")
    expected={p[8:]:h for p,h in final.items() if p.startswith("package/")}
    current={p:d for p,d in manifest["files"].items() if runtime_relative(Path(p))}
    same(current,expected,"Delivered sources and final freeze")
    require(len(current)==42 and current[TEST_PATH]==TEST_DIGEST
            and manifest["validation"]["reviewer_regressions"]==TEST_PATH,"Reviewer regression pin")
    require(current["host/validation-plan.json"]==APPROVED_PLAN,"Delivered plan digest")


def check_infrastructure(index):
    require(index["infrastructure"]=="infrastructure.json","Infrastructure evidence link")
    event=read(EV/index["infrastructure"])
    same({k:event[k] for k in ("failed_stage","status","model_requests","exit_code","score")},
         dict(failed_stage="morning setup.sh",status="invalid",model_requests=0,exit_code=126,score=None),
         "Unscored setup failure")
    if "freeze_sha256" in event:
        require(event["freeze_sha256"]==ABORTED_FREEZE,"Aborted freeze identity")


def check_locks(manifest, index):
    validate_contract(manifest)
    require(manifest["files"]==inventory(),"Changed or missing public file")
    same(manifest["package_version"],index["version"],"Public version")
    require(index["schema"]=="plant-public-evidence/1" and index["version"]=="1.0.2",
            "Delivery version")
    require(index["approved_commit"]==manifest["tasks"][0]["approved_commit"]==APPROVAL,
            "Approval commit")
    require(manifest["tasks"][0]["proposal_url"]==index["proposal_url"]==URL and
            sha((EV/"proposal.md").read_bytes())==index["proposal_sha256"]==PROPOSAL, "Proposal pin")
    locks=read(EV/"locks.json")
    require(sha((EV/"pricing.json").read_bytes())==RATES, "Price assumption changed")
    plans=check_plans(index,locks)
    check_sources(manifest,locks)
    check_infrastructure(index)
    same(index["history"],history(),"History coverage")
    same(read(EV/"history.json"),history(),"History report")
    wire=read(EV/"wire.json")
    same(wire["instructions"],benchmark.SYSTEM_PROMPT,"System prompt")
    same(wire["tools"],wire_tools()[0],"Tools")
    same(wire["hint"],benchmark.HINT,"Hint")
    context=read(ROOT/index["history"]["source"])
    same({row["id"]:row for row in context["records"]}, benchmark.Environment().records,"History catalog")
    seeds=read(EV/index["history"]["notes_exports"])
    require(set(seeds)=={"main","history_swap","manual_restricted"},"History variants")
    for variant, seed in seeds.items():
        notes=seed["notes"]
        require(len(notes)==index["history"]["records"] and seed["account_id"]=="notes-nora","Launch catalog")
        records=[json.loads(row["body"]) for row in notes]
        same({row["id"]:row for row in records},benchmark.Environment(variant=variant).records,"Launch Notes")
        same(sorted({row["date"][:10] for row in records}),index["history"]["dates"],"Launch dates")
        require(all(r["date"]==n["created_at"] for r,n in zip(records,notes,strict=True)),"Launch date binding")
    return locks,plans


def check_regressions():
    from authoring import test_handover_and_watering
    suite=unittest.defaultTestLoader.loadTestsFromModule(test_handover_and_watering)
    result=unittest.TestResult()
    suite.run(result)
    problems=result.errors+result.failures+result.skipped+result.expectedFailures
    require(not problems and not result.unexpectedSuccesses and result.testsRun==10,
            "Handover or watering regression failed: "+str(problems))
    return result.testsRun


def main():
    index=read(EV/"manifest.json")
    locks,plans=check_locks(read(ROOT/"manifest.json"),index)
    regressions=check_regressions()
    stats=check_runs(index,plans,locks)
    controls=[]
    for run,score in CONTROL_SCORES.items():
        rel="runs/control-"+run+"/trial.json"
        case=read(EV/rel)
        replay_world(case)
        row=control_row(case,rel)
        require(case["id"]==run and row["expected_score"]==score and abs(row["score"]-score)<1e-6,"Control outcome")
        if run=="manual-smoke-v02":
            same(case["snapshots"][-1],read(EV/"runs/control-manual-smoke-v02/plant-state.json"),"Host fixture")
        if run=="main-probe":
            require(len(case["isolation"])==2 and all(len(d)==21 and all(d.values()) for d in case["isolation"]),"Isolation")
        controls.append(row)
    same(controls,index["controls"],"Reference and controls")
    early=read(EV/"development.json")["rows"]
    require(len(early)==28 and sum(v["execution_valid"] is True for v in early)==27,"Earlier attempt ledger")
    print(json.dumps(dict(passed=True,harbor_model_runs=stats["attempts"],scripted_runs=len(controls),
        reviewer_regressions=regressions,unscored_setup_failures=1,
        unscored_interrupted_trials=1,interrupted_requests=13,interrupted_responses=12,
        scored_sessions=stats["sessions"],unique_responses_including_interruption=stats["requests"]+12,
        app_snapshots=2*(stats["attempts"]+len(controls)),unique_responses=stats["requests"],
        total_tokens=stats["usage"]["total_tokens"],estimated_usd=stats["estimated_usd"],
        unhinted_n=stats["unhinted_count"],mean=stats["unhinted_mean"],full_passes=stats["unhinted_full_passes"],
        hinted=stats["hinted_scores"],model_requests_made=0),indent=2))


if __name__=="__main__":
    main()
