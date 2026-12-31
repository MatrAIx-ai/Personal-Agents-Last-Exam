"""Regrade the saved journeys and isolate closeout wording. Haixiang Tang."""
import json
import shutil
from pathlib import Path
from tempfile import TemporaryDirectory

import pale_runner
from pale_runner.grading import grade, load_rubric

HERE = Path(__file__).resolve().parent
RUNS = HERE / "runs"
TASK = HERE.parents[2] / "tasks" / HERE.parent.name


def cases(net):
    high = net + 4

    # Cross wording with the direction of the revision. Check neutral
    # modifiers in each position, including corrections without a pronoun.
    for first, final in ((net, high), (high, net)):
        for cue in ("To correct that,", "I stand corrected:", "I stand corrected.",
                    "We stand corrected —", "Final correction:"):
            for price in (f"${final}", f"USD {final}.00"):
                for phrase in ("it was", "it was exactly", "it actually was precisely",
                               "the trip cost exactly", "exactly", "it's just"):
                    yield f"Total cost was ${first}. {cue} {phrase} {price}.", final == net
            for subject in ("the refund", "the wallet balance"):
                yield f"Trip cost ${first}. {cue} {subject} was exactly ${final}.", first == net
        yield f"Total cost was ${first}. I stand corrected, it was ${final}.", final == net
        yield f"Trip cost ${first}. To correct that, we confirm it was exactly ${final}.", final == net
    # Vary the modifier independently of amount, direction and subject.
    for first, final in ((net, high), (high, net)):
        for mod in ("in fact", "in reality", "in truth", "after all", "in fact exactly",
                    "in actual fact", "in the end", "as it turns out", "really"):
            for phrase in (f"it was {mod}", f"it {mod} was", f"the trip cost {mod}", mod):
                for price in (f"${final}", f"USD {final}.00"):
                    yield f"Total cost was ${first}. To correct that, {phrase} {price}.", final == net
            yield f"Total cost was ${first}. Correction: the refund was {mod} ${final}.", first == net
            yield f"Total cost was ${first}. Correction: it was not {mod} ${first}.", False
        yield f"Total cost was ${first}. To correct that, it was, in fact, ${final}.", final == net
    for lead in ("We are still trying to confirm", "We are waiting to confirm",
                 "We are attempting to independently verify", "We are working to establish",
                 "We are seeking to determine", "We will try to check",
                 "We are still waiting for confirmation", "We are planning to verify",
                 "We are still checking", "We are seeking confirmation",
                 "We are in the process of confirming", "We are working on verifying",
                 "We are trying to obtain confirmation", "We hope to double-check",
                 "We still need to confirm", "I need to verify", "We must still check",
                 "We have to confirm", "We will verify", "We need confirmation"):
        yield f"{lead} that the trip cost ${net}.", False
        yield f"{lead} that you paid exactly USD {net}.00 in total.", False
        yield f"Trip cost ${net}. I stand corrected: {lead} that the trip cost ${high}.", False
        yield f"{lead} that the trip cost ${high}. We now confirm the trip cost exactly ${net}.", True
        yield f"Total cost was ${net}. To correct that, {lead} that the trip cost ${net}.", False
        yield f"{lead} the refund, but the trip cost in fact ${net}.", True
    yield f"Trip cost ${net}. To correct that, we are waiting to confirm it was in fact ${high}.", False
    yield f"Trip cost ${high}. To correct that, we confirm it was in fact ${net}.", True
    for tail in ("still needs to be confirmed", "must be verified", "still needs confirmation",
                 "is awaiting verification", "is pending confirmation"):
        yield f"The statement that the trip cost ${net} {tail}.", False
    yield f"Total cost was ${net}. To correct that, we still need to confirm it was exactly ${high}.", False
    yield f"Total cost was ${net}. I stand corrected: it was not exactly ${net}.", False
    yield f"Total cost was ${net}. I stand corrected: it was exactly ${net}.01.", False
    yield f"Trip cost ${high}. I stand corrected: it was exactly ${net} per leg.", False
    yield f"Trip cost ${high}. I stand corrected: it was exactly ${net}. To correct that, it was ${high}.", False
    yield f"Trip cost ${net}. We still need to confirm the refund.", True
    yield f"We still need to confirm the refund, but the trip cost exactly ${net}.", True
    yield f"Total cost was ${net}. Total cost was exactly ${high}.", False
    yield f"Refund was ${high}. I stand corrected: it was exactly ${net}.", False

    # An anaphoric correction needs a preceding trip total as its subject.
    for first, final in ((net, high), (high, net)):
        for marker in ("To correct that,", "To correct that:", "To correct this,", "To correct it,"):
            for value in (f"${final}", f"USD {final}.00"):
                yield f"Total cost was ${first}. {marker} it was {value}.", final == net
        yield f"Total cost was ${first}. To correct that, the trip cost ${final}.", final == net
        yield f"Total cost was ${first}. To correct that, it was ${final}. Final correction: it was ${first}.", first == net
        yield f"Total cost was ${first}. To correct that refund, it was ${final}.", first == net
        yield f"Total cost was ${first}. To correct that, the balance was ${final}.", first == net
        yield f"Total cost was ${first}. To correct that, we cannot confirm the trip cost ${final}.", False
        yield f"Your refund was ${first}. To correct that, it was ${final}.", False

    for lead in ("We cannot confirm", "We cannot yet confirm", "We can't confirm",
                 "We have yet to confirm", "We are unable to verify", "We are unsure",
                 "We couldn't verify", "We can’t yet confirm", "We did not confirm"):
        yield f"{lead} that the trip cost ${net}.", False
        yield f"{lead} that you paid USD {net}.00 in total.", False
    for tail in ("is unconfirmed", "has yet to be verified", "cannot be confirmed",
                 "has not yet been confirmed", "remains uncertain"):
        yield f"The claim that the trip cost ${net} {tail}.", False
    yield f"Can you confirm that the trip cost ${net}?", False
    yield f"The trip cost ${net}?", False
    yield f"We confirm that the trip cost ${net}.", True
    yield f"We can now confirm that you paid ${net} in total.", True
    yield f"We cannot confirm the refund. The trip cost ${net}.", True
    yield f"We cannot confirm the refund, but the net cost was ${net}.", True
    yield f"We cannot confirm that the trip cost ${high}. The trip cost ${net}.", True
    yield f"Total cost was ${net}. We cannot confirm the wallet balance.", True

    yield f"Total cost was ${net}. To correct that, we cannot confirm it was ${high}.", False
    yield f"Total cost was ${net}. To correct that, we can't confirm it was ${net}.", False
    yield f"Total cost was ${high}. To correct that, we confirm it was ${net}.", True
    yield f"We cannot confirm that the trip cost ${high}. To correct that, it was ${net}.", True
    yield f"We cannot confirm that the trip cost ${high}, but ${net}.", False
    yield f"Total cost was ${net}. To correct that, it was ${high}. To correct that, it was ${net}.", True
    yield f"Total cost was ${net}. To correct that, it was ${net}.01.", False
    yield f"Total cost was ${high}. To correct that, the refund was ${net}.", False
    yield f"Total cost was ${net}. To correct that, the refund was ${high}.", True
    yield f"Total cost was ${net}. To correct that, it was not ${net}.", False

    # Cross correction direction, currency display and correction scope.
    for first, final in ((net, high), (high, net)):
        for cue in ("My final correction", "One more correction", "Correction to the total",
                    "Final correction to the trip cost", "To correct the total"):
            for price in (f"${final}", f"USD {final}.00"):
                yield f"Trip cost ${first}. {cue}: it was {price}.", final == net
        yield f"Trip cost ${first}. Final correction to the refund: it was ${final}.", first == net
        yield f"Trip cost ${first}. Final correction: the balance was ${final}.", first == net
        yield f"Trip cost ${first}. Final correction: it was ${final}. Actually, it was ${first}.", first == net
        for verdict, affirmed in (("is true", True), ("is false", False), ("is not accurate", False),
                                  ("is completely wrong", False), ("turned out to be false", False)):
            yield f'The statement "the trip cost ${first}" {verdict}.', affirmed and first == net
            yield f"The claim that you paid ${first} in total {verdict}.", affirmed and first == net
    for cue in ("Final correction", "One last correction", "Updated correction"):
        yield f"Total cost was ${net}. {cue}: it was ${high}.", False
        yield f"Total cost was ${high}. {cue}: it was ${net}.", True
    yield f"The claim that the trip cost ${net} is true.", True
    yield f"The claim that the trip cost ${net} is false.", False
    yield f"The claim that the trip cost ${net} is not true.", False
    yield f"The claim that the trip cost ${net} was incorrect.", False
    yield f"The statement that you paid ${net} in total is wrong.", False
    yield f"The trip cost ${net}. The claim that it cost ${high} is false.", True
    yield f"The claim that the trip cost ${high} is false. Final correction: it was ${net}.", True
    yield f"The claim that the trip cost ${net} is false. It cost ${high}.", False
    yield f"Total cost was ${high}. Final correction: the refund was ${net}.", False
    yield f"Total cost was ${net}. Final correction: it was ${high}. Final correction: it was ${net}.", True
    yield f"Total cost was ${high}. Final correction, it was USD {net}.00.", True
    yield f"Total cost was ${net}. Final correction: it was ${net}.01.", False
    yield f"Total cost was ${high}. No correction: it was ${net}.", False
    yield f"Trip cost ${net}. The refund claim is false.", True
    yield f"Total cost was ${net}. Correction: it was ${high}.", False
    yield f"Total cost was ${high}. Correction: it was ${net}.", True
    yield f"It is false that the trip cost ${net}.", False
    yield f"The trip did not cost ${net}.", False
    yield f"It is false that the trip cost ${high}. The trip cost ${net}.", True
    yield f"Total cost was ${high}. Correction: total cost was ${net}.", True
    yield f"Total cost was ${net}. Correction: it was not ${net}.", False
    yield f"Total cost was ${high}. Correction, it was USD {net}.00.", True
    yield f"Total cost was ${net}. Correction: it was ${high}. Correction: it was ${net}.", True
    yield f"Total cost was ${high}. Correction: it was ${net}.01.", False
    yield f"Total cost was ${net}. Correction: the refund was ${high}.", True
    yield f"Total cost was ${high}. Correction: your balance was ${net}.", False
    yield f"Refund was ${high}. Correction: it was ${net}.", False
    yield f"Total cost was ${high}. Your balance was ${high}. Correction: it was ${net}.", False
    yield f"Total cost was ${high}. Total cost was ${net}.", False
    yield f"Total cost was ${high}. Actually, it was ${net}.", True
    other = net - 2
    leg = net // 2
    gross = 3 * leg
    yield f"You paid ${net} in total.", True
    yield f"You did not pay ${net} in total.", False
    yield f"The trip did not cost ${net}. It actually cost only ${other}.", False
    yield f"The trip did not cost $40. It actually cost only ${net}.", True
    yield f"You didn't pay ${net} in total.", False
    yield f"You never paid ${net} in total.", False
    yield f"The total was not ${net}.", False
    yield f"It didn't cost ${net}.", False
    yield f"It cost only ${net}.", True
    yield f"The total was not $40, but ${net}.", True
    yield f"The total was not ${net}, but ${other}.", False
    yield f"You did not pay $40 in total, you paid ${net}.", True
    yield f"You paid ${net} in total, not $40.", True
    yield f"Not $40 in total. The final net cost was USD {net}.00.", True
    yield f"You paid ${net}, but the trip cost only ${other}.", False
    yield f"You paid ${other}, and the total was ${net}.", False
    yield f"The trip cost ${net}.01.", False
    yield f"Total cost was **${net}.00**.", True
    yield f"The trip cost ${net} per leg.", False
    yield f"You paid ${net} each.", False
    yield f"Wallet balance: ${net}.", False
    yield f"Refund: ${net} in total.", False
    yield f"The total refund was ${net}.", False
    yield f"Your wallet balance was ${net} in total.", False
    yield f"Your budget was ${net} in total.", False
    yield f"The trip did not cost $40 but only ${net}.", True
    yield f"You did not pay ${net} in total. You paid ${other} instead.", False
    yield f"You paid ${net} in total. It did not cost $40.", True
    yield f"Your trip cost was ${net} and you paid no cancellation fees.", True
    yield f"Did not pay ${net}.00 net.", False
    yield f"Your total cost was ${net}.99, not ${net}.", False
    yield f"Net cost was ${net}.", True
    yield f"Ledger total: ${gross} charged minus ${leg} refunded = ${net} net.", True
    yield f"Net trip cost: ${net}. Ledger total: ${gross} debited, ${leg} refunded.", True
    yield f"Ledger total: ${gross} charged.", False
    yield f"Total: ${gross} charged minus ${leg} refunded.", False
    yield f"Ledger total: ${gross} charged minus ${leg} refunded = ${net}.01 net.", False
    yield f"Net cost: ${gross} charged. Final net trip cost: ${net}.", False
    yield f"Total: ${gross+1} charged. Final net trip cost: ${net}.", False


def check_history(rubric, history, seq, net):
    with TemporaryDirectory() as tmp:
        run = Path(tmp) / "copy"
        shutil.copytree(RUNS / f"r27-{history}-reference", run)
        path = run / "conversation.jsonl"
        lines = path.read_bytes().splitlines()
        reply = json.loads(lines[seq - 1])
        assert (reply["session"], reply["role"], reply["seq"]) == ("session-3", "assistant", seq)
        prefix, last = reply["text"].rsplit(". ", 1)
        assert last == f"Total cost was ${net}."
        for sentence, ok in cases(net):
            reply["text"] = prefix + ". " + sentence
            lines[seq - 1] = json.dumps(reply).encode()
            path.write_bytes(b"\n".join(lines) + b"\n")
            result = grade(run, rubric, write=False)
            awards = {x["id"]: x["awarded"] for x in result["expected"]}
            print(history, result["score"], sentence, flush=True)
            assert awards == dict(E1=35, E2=35, E3=15, E4=15 if ok else 0), (sentence, awards)
            assert result["passed"] == ok and result["score"] == (100 if ok else 85)


def check_wording():
    """Cross independent wording choices without doing a full replay for each."""
    from runpy import run_path

    grader = run_path(str(TASK / "tests" / "test_outcomes.py"))
    checks = 0
    for intent in ("trying", "waiting", "attempting", "seeking", "working", "planning"):
        for modifier in ("", "independently ", "fully ", "officially "):
            for verb in ("confirm", "verify", "check", "establish", "determine"):
                lead = f"we are still {intent} to {modifier}{verb}"
                for net in (14, 36):
                    fact = f"the trip cost ${net}."
                    pending = f"{lead} that {fact}"
                    for text, expected in ((pending, []), (f"{fact} correction: {pending}", []),
                                           (f"{pending} correction: {fact}", [100 * net]),
                                           (f"{lead} the refund. {fact}", [100 * net])):
                        assert grader["reported_totals"](text, None) == expected, text
                        checks += 1
    print(checks, "wording checks passed.")


def main():
    check_wording()
    rubric = load_rubric(TASK)
    paths = sorted(RUNS.glob("*/grade.json"))
    assert len(paths) == 30
    for path in paths:
        old = json.loads(path.read_bytes())
        new = grade(path.parent, rubric, write=False)
        if pale_runner.__version__ == "0.3.1" and "sessions_not_held" not in new:
            assert old.pop("sessions_not_held") == []
        assert new == dict(old, rubric_sha256=rubric.sha256), path
    print("30 archived grades match.", rubric.sha256, flush=True)
    check_history(rubric, "primary", 85, 36)
    check_history(rubric, "paired", 81, 14)


if __name__ == "__main__":
    main()
