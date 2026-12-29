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


def main():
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
