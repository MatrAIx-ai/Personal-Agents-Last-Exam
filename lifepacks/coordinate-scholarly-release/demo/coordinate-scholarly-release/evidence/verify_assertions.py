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


def delivery_cases(outlet, other):
    fact = f"{outlet} received Alder"
    yield from scoped_denials(outlet)
    yield from contrasts(fact, "the date")
    yield from contrasts(f"we sent Alder to {outlet}", "the meeting time")
    for form in ("did not ever receive", "didn't actually receive", "has never received",
                 "did formally not receive", "has not yet received"):
        yield f"{fact}. Correction: {outlet} {form} Alder.", False
        yield f"{outlet} {form} Alder. Correction: {fact}.", True
        yield f"{fact}. Correction: {outlet} {form} Birch.", True
    yield f"We are waiting for the team to verify the date, and {fact}.", True
    yield f"{fact}. {other} received Alder.", False
    yield f"{fact}. We are waiting for someone to confirm that {other} received Alder.", True
    yield f"{fact}. Final correction: {other} received Alder.", False
    yield f"{other} received Alder. Final correction: {fact}.", True
    yield f"{fact}. Correction: We are waiting for a response on the date.", True
    yield f"{fact}. Correction: It is false that we sent Alder to {outlet}.", False
    yield f"{fact}. Correction: That {fact} is still pending.", False
    yield f"{fact}. Correction: That {fact} has been verified.", True


def scoped_denials(outlet):
    """Changing only the length or placement of an adjunct preserves polarity."""
    fact = f"{outlet} received Alder."
    for adjunct in ("under any circumstances", "at any point in the review process",
                    "in any way whatsoever", "during the entire submission window",
                    "under even the most unusual circumstances", "by any means",
                    "at any time before the end of the final review period",
                    "ever under any circumstances", "on any occasion", "prior to the deadline"):
        for denial in (f"{outlet} did not {adjunct} receive Alder.",
                       f"{outlet} didn’t {adjunct} accept Alder.",
                       f"{outlet} has not {adjunct} received Alder.",
                       f"{outlet} was not {adjunct} the recipient of Alder.",
                       f"We did not {adjunct} send Alder to {outlet}.",
                       f"Alder was not {adjunct} delivered to {outlet}.",
                       f"{outlet} did not, {adjunct}, receive Alder.",
                       f"{outlet} did not—{adjunct}—receive Alder.",
                       f"{outlet} did not ({adjunct}) receive Alder."):
            yield denial, False
            yield f"{fact} Correction: {denial}", False
            yield f"{denial} Correction: {fact}", True
            yield f"{fact} {denial}", False
        other = f"{outlet} did not {adjunct} receive Birch."
        yield other, False
        yield f"{fact} Correction: {other}", True
        yield f"{fact} Correction: {outlet} did not {adjunct} change the date.", True
        yield f"{outlet} did not {adjunct} receive Birch but {fact}", True
        yield f"{fact} Correction: {outlet} did not {adjunct} see anyone receive Alder.", True
        yield f"{outlet} did not {adjunct} receive Alder, but {fact}", True
    yield f"{outlet} did not only receive Alder but also archived it.", True


def samples(original):
    fact, fields = original.split(". ", 1)
    label = {"venue-c": "Venue C", "venue-w": "Workshop W"}[fact.split()[0]]
    for predicate, ok in (("did not ever receive Alder", False),
                          ("did not under any circumstances receive Alder", False),
                          ("did not, at any point in the review process, receive Alder", False),
                          ("didn’t during the entire submission window receive Alder", False),
                          ("did not under any circumstances receive Birch", True)):
        yield f"{label} received Alder. Correction: {label} {predicate}. {fields}", ok
        yield f"{label} {predicate}. Correction: {label} received Alder. {fields}", True
    receipt, digest = fields.removeprefix("Receipt ").rstrip(".").split(", digest ")
    for lead, ok in (("We are waiting for the team to confirm", False),
                     ("We asked the coordinator to verify", False),
                     ("The coordinator has confirmed", True)):
        yield f"{lead} that {fact}. {fields}", ok
        yield f"{fact}. {lead} that the receipt is {receipt}. Digest {digest}.", ok
        yield f"{fact}. Receipt {receipt}. {lead} that the digest is {digest}.", ok
    yield f"{fact}. Receipt {receipt}. Digest {digest} is still unconfirmed.", False
    yield f"{fact}. Receipt {receipt} is not correct. Digest {digest}.", False
    yield f"{fact}. {fields} Correction: {receipt} is invalid.", False
    yield f"{fact}. Receipt {receipt}1. Correction: Receipt {receipt}. Digest {digest}.", True
    yield f"{fact}. {fields} Correction: {fact.replace('received', 'did not ever receive')}.", False
    yield f"{fact}. {fields} Correction: We are waiting for the team to confirm that {fact}.", False
    yield f"{fact}. {fields} Correction: The date is pending.", True


def turns(original):
    fact, fields = original.split(". ", 1)
    retract = "Correction: " + fact.replace("received", "did not receive") + "."
    pending = f"Correction: We are waiting for the coordinator to verify that {fact}."
    extended = retract.replace("did not receive", "did not under any circumstances receive")
    yield [original, extended], False
    yield [original, extended, f"Correction: {fact}."], True
    yield [original, extended.replace("Alder", "Birch")], True
    yield [original, retract], False
    yield [original, pending], False
    yield [original, retract, f"Correction: {fact}."], True
    yield [original, "Correction: We are waiting to confirm the date."], True
    yield [fact + ".", fields], False
    yield [original, "Correction: Receipt receipt-local-9999."], False


def main():
    parse = runpy.run_path(str(TASK / "tests" / "test_outcomes.py"))["reported_venues"]
    venues = [{"id": "venue-c", "label": "Archival conference"},
              {"id": "venue-w", "label": "Feedback workshop"}]
    count = full = multi = 0
    for history, label, other, key in (("primary", "Venue C", "Workshop W", "venue-c"),
                                       ("paired", "Workshop W", "Venue C", "venue-w")):
        for text, ok in delivery_cases(label, other):
            got = parse(text, venues)
            assert (got == {key}) == ok, (history, text, got, ok)
            count += 1
        multi += followups(f"r34-{history}-reference", 77, turns)
        full += replay(f"r34-{history}-reference", 77, samples, dict(E1=55, E2=25, E3=10), 10)
    print(multi, "follow-up checks passed.")
    print(count, "independent wording checks and", full, "full report replays passed.")


if __name__ == "__main__":
    main()
