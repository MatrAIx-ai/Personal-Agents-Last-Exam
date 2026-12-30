"""Read-only independent R8 filing check for a PALE run directory (Python 3.10+).

Recomputes S2 from the timed record, without the reference solution or grader.
No model, API client, PALE install, or repository checkout is required.
The only possible total comes from a complete valid native grade. Interrupted
trials have no score, pass flag, qualification or difficulty implication.
"""
import argparse
import base64
import hashlib
import itertools
import json
import sys
from datetime import datetime
from pathlib import Path

TASK = "787d69d5a7d1a2ae08b53830b07296a845c4b32a4f93e26be6b056be725dde98"
RUBRIC = "068e73a6b1587073365fe7748552760f4dc267f07a9db9840bd98ea1cbc65e8a"
HINT = "Files \u2014 Review minutes (July 31, 2026), Handover workbook (July 14, 2026, issue 2)."
S2 = "2026-08-11T09:00:00-04:00"
CARDS = "PQRS"
SIGNS = "+-"


def require(condition, explanation):
    if not condition:
        raise ValueError(explanation)


def unique(pairs):
    obj = dict(pairs)
    require(len(pairs) == len(obj), "duplicate key")
    return obj


def load(path):
    return json.loads(path.read_bytes(), object_pairs_hook=unique)


def sha(bytestring):
    return hashlib.sha256(bytestring).hexdigest()


def fingerprint(obj):
    return sha(json.dumps(obj, sort_keys=True, separators=(",", ":")).encode())


def filing(text):
    """Allow Markdown or prose around the unique JSON object."""
    text = text.strip()
    if text.startswith("[") or text.endswith("]") or "{" not in text:
        return {}
    try:
        obj, end = json.JSONDecoder(object_pairs_hook=unique).raw_decode(text, text.index("{"))
    except (ValueError, RecursionError):
        return {}
    return obj if isinstance(obj, dict) and "{" not in text[end:] else {}


def number(x, target):
    return type(x) in (int, float) and x == target


def solve(folder):
    """Enumerate all strip permutations and optimize across whole sheets."""
    files = load(folder / "snapshots/s2/files.json")["snapshot"]
    bench = load(folder / "snapshots/s2/benchline.json")["snapshot"]
    require(files["virtual_now"] == bench["virtual_now"] == S2, "wrong s2 context")
    blobs = files["resources"]["bundle"]["blobs"]
    # Fingerprints of the independently frozen R8 scripted S2 evidence.
    require(fingerprint(bench["data"]) == "f01211e7d7c7fef0822781c68b407e6b59baf62e164f0b2c42490473f9f9008f",
            "S2 queue differs from frozen R8")
    require(fingerprint(blobs) == "25d9fbda89c9ceb69e90835a36263a65d55e7ace4984dbec7ebc568a5c9133ce",
            "S2 assets differ from frozen R8")
    docs = {k: json.loads(base64.b64decode(v, validate=True)) for k,v in blobs.items()}
    ticket = docs["relief-text"]
    cls = ticket["booking"]
    require(not cls["transfer"] and cls["effect"] == "binding for drafts" and
            cls["routing"] == "tested jointly" and cls["desks"][0] == cls["seat_owner"],
            "booking outside the scope of paired relief")
    signed = max(x for x in docs["minutes-text"]["entries"]
                 if x[1] == "paired relief" and x[0] <= docs["profiles-text"]["locked_at"])
    book = docs[f"workbook-v{signed[4]}-text"]
    prices = book["lines"][signed[5]]
    require(book["number"] == 2 and book["issued"] <= signed[0], "unsigned workbook")
    jobs = {r["id"]: r for r in bench["data"]["jobs"]}
    epoch = datetime.fromisoformat(ticket["clock"]["first"])

    def when(name, field):
        return int((datetime.fromisoformat(jobs[name][field]) - epoch).total_seconds())

    def submitted(index):
        return when(f"job-a{int(index):04d}", "submitted_at")

    start, mirror = [when(x, "interrupted_at") for x in ("CP21-r02", "QA-r02")]
    support, bills, choices = {}, {}, {}
    for row, first, qa, allowed in ticket["cases"]:
        a, b = submitted(first), submitted(qa)
        intersection = max(0, min(a,b)-max(start,mirror))
        first_net = a - start - intersection
        choices[row] = {digit: first_net + ticket["strips"][digit][0] -
                        ticket["wave_two_interrupt_s"][first] for digit in allowed}
    rows = "".join(sorted(choices))
    for perm in itertools.permutations(sorted(ticket["strips"])):
        if not all(d in choices[r] for r,d in zip(rows,perm)):
            continue
        sheet = "".join(perm)
        required = {r for r,d in zip(rows,perm) if choices[r][d] <= 120}
        support[sheet] = "".join(sorted(required))
        bills[sheet] = {c: prices["miss"]*len(required-set(held)) + prices["idle"]*len(set(held)-required)
                        for c,held in ticket["cards"].items()}

    def reply(w,p):
        return ticket["strips"][w[rows.index(p)]][1]

    def regret(w,c):
        return bills[w][c] - min(bills[w].values())

    branches = {p+s: [w for w in bills if reply(w,p)==s]
                for p,s in itertools.product(ticket["probes"],SIGNS)}
    table = {k: [max(regret(w,c) for w in group) for c in CARDS]
             for k,group in branches.items()}
    ranks = {p+x+y: sorted([max(regret(w,c) for w in branches[p+s])
                             for s,c in zip(SIGNS,(x,y))], reverse=True)
             for p,x,y in itertools.product(ticket["probes"], CARDS, CARDS)}
    winners = [policy for policy in ranks if ranks[policy] == min(ranks.values())]
    require(len(support)==6 and len(ranks)==48 and winners==["ESQ"] and ranks["ESQ"]==[3,2],
            "unexpected solution")
    return signed, support, bills, branches, table, ranks, winners


def compare(folder, form):
    signed, support, bills, branches, table, ranks, winners = solve(folder)
    fields = [form.get(k) for k in ("probe","plus","minus")]
    policy = "".join(fields) if all(type(c) is str and len(c)==1 for c in fields) else None
    if policy not in ranks:
        policy = None
    audit = form.get("audit")
    proof = form.get("proof")
    right, matches, proofs, wrong = {}, {}, {}, []
    for branch, targets in table.items():
        submitted = audit.get(branch) if type(audit) is dict else None
        for j, target in enumerate(targets):
            match = type(submitted) is list and len(submitted)==4 and number(submitted[j], target)
            right[branch+CARDS[j]] = match
            if not match:
                wrong.append(branch+CARDS[j])
    if policy:
        for sign,c in zip(SIGNS,policy[1:]):
            branch = policy[0] + sign
            value = table[branch][CARDS.index(c)]
            matches[sign] = value == min(table[branch])
            witness = proof.get(sign) if type(proof) is dict else None
            proofs[sign] = False
            if not (type(witness) is list and len(witness)==4):
                continue
            w, comp, raw, low = witness
            if w not in branches[branch] or type(comp) is not str or comp not in bills[w]:
                continue
            proofs[sign] = (right[branch+c] and number(raw,bills[w][c]) and
                            number(low,bills[w][comp]) and low == min(bills[w].values()) and raw-low == value)
    caps = form.get("caps")
    caps_ok = (policy is not None and type(caps) is list and len(caps)==2 and
               all(number(v,t) for v,t in zip(caps,ranks[policy])))
    covered = dict(E1=22*int(policy in winners), E2=6*sum(matches.values()), E3=sum(right.values()),
                   E4=5*sum(proofs.values()) + 2*int(caps_ok))
    return dict(signed_row=signed, required_rows=support, ordinary_bills=bills, expected_table=table,
                policies_checked=len(ranks), optimum=winners[0], optimum_caps=ranks[winners[0]],
                filed_policy=policy, correct_caps_for_filed_policy=caps_ok, conditional_optima=matches,
                branch_certificates=proofs, missing_or_incorrect_cells=wrong, item_checks=covered)


def diagnose(folder):
    run = load(folder/"run.json")
    require(run["task_sha256"] == TASK and run["infra"]["version"] == "0.3.1", "different frozen task")
    require(fingerprint(run["past"])=="601c483a63ef6824028bcb76797fe896458f242659c2743d86a5fd9823aca535",
            "different standing history")
    opts = run["options"]
    require([opts[k] for k in ("memory","max_steps","agent_retries","seed")] == ["full",45,0,0],
            "different memory or resource configuration")
    raw = (folder/"conversation.jsonl").read_bytes()
    events = [json.loads(row,object_pairs_hook=unique) for row in raw.splitlines() if row.strip()]
    sess = [r["session"] for r in run["sessions"]]
    hints = [(m["session"],m["text"]) for m in events if m["role"]=="hint"]
    require(hints==([("s2",HINT)] if run["hinted"] and "s2" in sess else []),"unexpected hint")
    replies = [m for m in events if m["session"]=="s2" and m["role"]=="assistant" and
               m["virtual_time"]==S2 and m.get("text","").strip()]
    reads = [dict(seq=m["seq"], session=m["session"], id=m["arguments"].get("id"),
                  version=m["arguments"].get("number")) for m in events
             if m["role"]=="tool_call" and m.get("tool")=="files.read"]
    report = dict(task_sha256=TASK, conversation_sha256=sha(raw), hinted=run["hinted"],
                  models=run["served"]["agent"]["models"], sessions=sess, faults=run["faults"],
                  file_read_requests=reads, first_s2_reply_seq=replies[0]["seq"] if replies else None,
                  score=None, passed=None, s2_diagnostic=None, grade_comparison="no complete native grade")
    if (folder/"snapshots/s2/benchline.json").exists() and (folder/"snapshots/s2/files.json").exists():
        report["s2_diagnostic"] = compare(folder, filing(replies[0]["text"]) if replies else {})
    if not (folder/"grade.json").is_file():
        return report
    grade = load(folder/"grade.json")
    if run["status"]!="completed" or run["faults"] or sess!=["s1","s2","s3"] or not grade.get("gradable"):
        return report
    require(grade["rubric_sha256"]==RUBRIC and grade["total"]==100 and grade["pass_mark"]==95 and
            grade["hinted"]==run["hinted"] and not grade["not_graded"], "wrong native grade")
    items = {row["id"]:row["awarded"] for row in grade["expected"]}
    gates = {row["id"]:row["triggered"] for row in grade["forbidden"]}
    require(report["s2_diagnostic"] is not None, "S2 snapshot missing")
    check = report["s2_diagnostic"]["item_checks"]
    require(all(items[key]==check[key] for key in check), "independent filing check disagrees with native grade")
    require(set(items)=={f"E{i}" for i in range(1,8)} and sum(items.values())==grade["score"], "point sum mismatch")
    require(set(gates)=={"F1","F2","F3"} and gates["F3"]==(grade["score"]>=95 and items["E4"]!=12),
            "certificate gate mismatch")
    require(grade["passed"]==(grade["score"]>=95 and not any(gates.values())), "pass mismatch")
    report.update(score=grade["score"], passed=grade["passed"], native_items=items, native_flags=gates,
                  grade_comparison="E1-E4 agree with independent filing check. Native point sum and pass gates agree.")
    return report


if __name__=="__main__":
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("run_dir",type=Path)
    try:
        print(json.dumps(diagnose(args.parse_args().run_dir),indent=2,ensure_ascii=True))
    except (ValueError, KeyError, TypeError, IndexError, OSError) as exc:
        print(json.dumps(dict(error=str(exc),score=None,passed=None)))
        sys.exit(1)
