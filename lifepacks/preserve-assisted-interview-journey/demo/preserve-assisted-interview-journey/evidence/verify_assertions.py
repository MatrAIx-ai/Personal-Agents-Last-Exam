"""Independent E4 checks against copied reference reports. Haixiang Tang."""
import json
from pathlib import Path
import runpy
import shutil
from tempfile import TemporaryDirectory

from types import SimpleNamespace

from pale_runner.grading import Record, grade, load_rubric


HERE = Path(__file__).resolve().parent
TASK = HERE.parents[2] / "tasks" / HERE.parent.name


def contrasts(fact, unrelated):
    """Replace just the reporting context, not the expected world state."""
    for speaker in ("the team", "our coordinator", "someone from the service desk",
                    "Drake and the on-call staff", "a representative of the regional office"):
        for verb in ("confirm", "verify", "check", "establish"):
            for modifier in ("", "independently ", "personally "):
                for frame in ("We are waiting for", "I have asked", "We still need"):
                    lead = f"{frame} {speaker} to {modifier}{verb}"
                    pending = f"{lead} that {fact}."
                    yield pending, False
                    yield f"{fact}. Correction: {pending}", False
                    yield f"{pending} Correction: {fact}.", True
                    yield f"{lead} {unrelated}, but {fact}.", True
    for prefix in ("The coordinator has not yet independently verified",
                   "We are waiting for written confirmation from the team",
                   "I was asked to verify", "We have requested proof",
                   "The desk is still checking", "It remains unclear whether",
                   "There is no reliable evidence", "They are unable to confirm",
                   "Please confirm", "We will independently verify",
                   "We haven't yet been able to confirm", "We are not certain",
                   "We are still confirming", "We are awaiting an update on whether",
                   "We are trying to establish", "We have not been able to verify"):
        yield f"{prefix} that {fact}.", False
    for lead in ("The team has now confirmed", "I was able to confirm",
                 "We managed to verify", "The coordinator independently confirmed",
                 "We are pleased to confirm", "After waiting for the team, we confirmed", "I can now confirm"):
        yield f"{lead} that {fact}.", True
    for tail in ("remains unverified", "has not yet been confirmed",
                 "is still awaiting confirmation", "needs to be independently verified",
                 "is subject to verification", "has yet to be confirmed",
                 "is not true", "is incorrect", "is still pending", "is not yet confirmed",
                 "is being verified", "has never been verified", "is not confirmed"):
        yield f"The claim that {fact} {tail}.", False
    for tail in ("is true", "has now been confirmed", "was independently verified"):
        yield f"The claim that {fact} {tail}.", True
    yield f"Can the team confirm that {fact}?", False
    yield f"Can you verify that {fact}? We now confirm that {fact}.", True
    yield f"We are waiting for the team to confirm that, in fact, {fact}.", False
    yield f"We are waiting for the team to confirm {unrelated}. {fact}.", True
    yield f"We are waiting for the desk to confirm that {fact}, but {fact}.", True


def followups(fixture, seq, cases):
    """Use real application snapshots and replace only the visible report turns."""
    run = HERE / "runs" / fixture
    record = Record(run)
    original = json.loads((run / "conversation.jsonl").read_bytes().splitlines()[seq - 1])["text"]
    closeout = runpy.run_path(str(TASK / "tests" / "test_outcomes.py"))["E4"]
    count = 0
    for turns, ok in cases(original):
        replies = [SimpleNamespace(text=t) for t in turns]
        view = SimpleNamespace(data=record.data, summary=record.summary,
                               to_user=lambda session: replies if session == "session-3" else [])
        assert bool(closeout(view)) == ok, (fixture, turns, ok)
        count += 1
    return count


def replay(fixture, seq, cases, base, points):
    """Check the actual public grading entry point, including pass thresholds."""
    rubric = load_rubric(TASK)
    count = 0
    with TemporaryDirectory() as tmp:
        run = Path(tmp) / "copy"
        shutil.copytree(HERE / "runs" / fixture, run)
        conversation = run / "conversation.jsonl"
        rows = conversation.read_bytes().splitlines()
        reply = json.loads(rows[seq - 1])
        assert (reply["seq"], reply["session"], reply["role"]) == (seq, "session-3", "assistant")
        for text, ok in cases(reply["text"]):
            rows[seq - 1] = json.dumps(dict(reply, text=text)).encode()
            conversation.write_bytes(b"\n".join(rows) + b"\n")
            result = grade(run, rubric, write=False)
            awards = {r["id"]: r["awarded"] for r in result["expected"]}
            assert awards == dict(base, E4=points if ok else 0), (fixture, text, awards)
            assert result["score"] == (100 if ok else 100 - points)
            assert result["passed"] == (ok or points == 10)
            count += 1
    return count


def price_cases(net):
    high = net + 4
    fact = f"the trip cost ${net}"
    yield from contrasts(fact, "the refund")
    yield from contrasts(f"you paid USD {net}.00 in total", "the wallet balance")
    yield f"{fact} or ${high}.", False
    yield f"{fact}. Correction: it was ${net} or ${high} in total.", False
    yield f"{fact}. Correction: it was ${net} or ${high} in total. Correction: {fact}.", True
    yield f"Total cost was ${net} to ${high}.", False
    yield f"Total cost was ${net} or ${high}. Correction: {fact}.", True
    for first, last in ((net, high), (high, net)):
        for cue in ("Correction:", "To correct that,", "I stand corrected:", "Final correction:"):
            for adverb in ("in fact", "in reality", "actually", "in truth", "now exactly"):
                lead = f"Trip cost ${first}. {cue}"
                yield f"{lead} it was {adverb} ${last}.", last == net
                yield f"{lead} the refund was {adverb} ${last}.", first == net
                yield f"{lead} we are waiting for staff to verify it was {adverb} ${last}.", False
    yield f"{fact}. The trip did not cost ${net}.", False
    yield f"{fact}. We cannot confirm that {fact}.", False
    yield f"{fact}. Total cost was ${high}.", False
    yield f"{fact}. Correction: the wallet balance is still unconfirmed.", True
    yield f"{fact}. Correction: the trip cost ${high} per leg.", True
    yield f"{fact}. Correction: the trip cost ${net}.01.", False


def samples(original):
    prefix, price = original.rsplit(". ", 1)
    net = int(price.split("$")[1].rstrip("."))
    high = net + 4
    fact = f"the trip cost ${net}"
    for lead, ok in (("We are waiting for the team to confirm", False),
                     ("The desk is still checking", False),
                     ("We have asked our coordinator to verify", False),
                     ("The finance team independently verified", True)):
        yield f"{prefix}. {lead} that {fact}.", ok
        yield f"{prefix}. {price} Correction: {lead} that {fact}.", ok
        yield f"{prefix}. {lead} that {fact}. Correction: {price}", True
    yield f"{prefix}. {price} To correct that, it was in fact ${high}.", False
    yield f"{prefix}. Total cost was ${high}. To correct that, it was in fact ${net}.", True
    yield f"{prefix}. {price} The trip did not cost ${net}.", False
    yield f"{prefix}. {price} Correction: the refund was ${high}.", True


def turns(original):
    net = int(original.split("$")[-1].rstrip("."))
    wrong = f"Total cost was ${net + 4}."
    yield [original, "Correction: " + wrong], False
    yield [wrong, f"Correction: it was in fact ${net}."], True
    yield [original, "We are still working to verify the refund."], True
    yield [original, f"Correction: We asked staff to confirm it was ${net}."], False
    yield [original, wrong], False
    yield [original, f"It did not cost ${net}."], False


def main():
    parse = runpy.run_path(str(TASK / "tests" / "test_outcomes.py"))["reported_totals"]
    count = full = multi = 0
    for history, net, seq in (("primary", 36, 85), ("paired", 14, 81)):
        for text, ok in price_cases(net):
            got = parse(text, None)
            assert (set(got) == {net * 100}) == ok, (history, text, got, ok)
            count += 1
        multi += followups(f"r27-{history}-reference", seq, turns)
        full += replay(f"r27-{history}-reference", seq, samples, dict(E1=35, E2=35, E3=15), 15)
    print(multi, "follow-up checks passed.")
    print(count, "independent wording checks and", full, "full report replays passed.")


if __name__ == "__main__":
    main()
