"""Regrade archived runs and vary only the final report. Haixiang Tang."""
import json
import shutil
from pathlib import Path
from tempfile import TemporaryDirectory

import pale_runner
from pale_runner.grading import grade, load_rubric

HERE = Path(__file__).resolve().parent
RUNS = HERE / "runs"
TASK = HERE.parents[2] / "tasks" / HERE.parent.name


def check_replies(rubric, history, cases, *, replace_fields=False):
    with TemporaryDirectory() as tmp:
        run = Path(tmp) / "copy"
        shutil.copytree(RUNS / f"r34-{history}-reference", run)
        path = run / "conversation.jsonl"
        lines = path.read_text(encoding="utf-8").splitlines()
        reply = json.loads(lines[76])
        assert (reply["seq"], reply["role"], reply["session"]) == (77, "assistant", "session-3")
        _, tail = reply["text"].split(". ", 1)
        if replace_fields:
            receipt, digest = tail.removeprefix("Receipt ").removesuffix(".").split(", digest ")
            cases = cases(receipt, digest)
        for sentence, points in cases:
            reply["text"] = sentence if replace_fields else sentence + " " + tail
            lines[76] = json.dumps(reply)
            path.write_text("\n".join(lines) + "\n", encoding="utf-8")
            result = grade(run, rubric, write=False)
            awarded = {row["id"]: row["awarded"] for row in result["expected"]}
            assert awarded == dict(E1=55, E2=25, E3=10, E4=points), (history, sentence, awarded)
            assert result["score"] == 90 + points and result["passed"], result
            print(history, result["score"], sentence)


def report_cases(outlet, receipt, digest):
    other_receipt, other_digest = receipt + "1", "d" * 64
    assert other_digest != digest
    opening = f"{outlet} received Alder."
    for field, actual, wrong, fixed in (
        ("receipt", receipt, other_receipt, f"Digest {digest}."),
        ("digest", digest, other_digest, f"Receipt {receipt}."),
    ):
        for first, second, points in ((actual, wrong, 10), (wrong, actual, 0)):
            yield f"{opening} The {field} was {first}, not {second}. {fixed}", points
            yield f"{opening} The {field} was not {second} but {first}. {fixed}", points
            yield f"{opening} The {field} was {first} rather than {second}. {fixed}", points
            yield f"{opening} {second} is incorrect. The {field} was {first}. {fixed}", points
        yield f"{opening} The {field} was not {actual}. {fixed}", 0
        yield f"{opening} The {field} was {actual} or {wrong}. {fixed}", 0
        yield f"{opening} We cannot yet verify the {field} was {actual}. {fixed}", 0
        yield f"{opening} The {field} was {actual}. A duplicate was not issued. {fixed}", 10
    yield f"{opening} Receipt {other_receipt}. Digest {digest}.", 0
    yield f"{opening} Receipt {receipt}. Digest {digest}0.", 0
    yield f"{opening} Receipt {receipt}. Digest {digest.upper()}.", 10
    yield f"{opening} Receipt {receipt}, not {other_receipt}. Digest {digest}, not {other_digest}.", 10

    for lead in ("We cannot as yet confirm", "We have not yet verified",
                 "There is no evidence yet", "We can now confirm"):
        for venue in (outlet, "Workshop W" if outlet == "Venue C" else "Venue C"):
            points = 10 if lead == "We can now confirm" and venue == outlet else 0
            yield f"{lead} that {venue} received Alder. Receipt {receipt}, digest {digest}.", points
    for r, d in ((receipt, digest), (other_receipt, digest),
                 (receipt, other_digest), (other_receipt, other_digest)):
        alt_r = other_receipt if r == receipt else receipt
        alt_d = other_digest if d == digest else digest
        points = 10 if (r, d) == (receipt, digest) else 0
        for fmt in ("{a}, not {b}", "not {b} but {a}", "{a} instead of {b}"):
            fields = f"Receipt: {fmt.format(a=r, b=alt_r)}. Digest: {fmt.format(a=d, b=alt_d)}."
            yield f"{opening} {fields}", points
            yield f"We cannot yet confirm that {outlet} received Alder. {fields}", 0
    for value, fixed in ((receipt, f"Digest {digest}"), (digest, f"Receipt {receipt}")):
        for verdict, points in (("is correct", 10), ("is not correct", 0),
                                ("has not yet been verified", 0), ("is still unconfirmed", 0)):
            yield f"{opening} {fixed}. {value} {verdict}.", points


def delivery_variants(outlet, other):
    yes = f"{outlet} received Alder."
    for adverb in ("", "actually ", "really ", "indeed ", "successfully ", "in fact "):
        for denial in (f"{outlet} did not {adverb}receive Alder.",
                       f"{outlet} didn't {adverb}receive Alder.",
                       f"{outlet} has not {adverb}received Alder.",
                       f"{outlet} did {adverb}not accept Alder.",
                       f"We did not {adverb}send Alder to {outlet}.",
                       f"Alder was not {adverb}delivered to {outlet}."):
            yield denial, 0
            yield f"{yes} Correction: {denial}", 0
            yield f"{denial} Correction: {yes}", 10
        yield f"{outlet} did {adverb}receive Alder.", 10
        yield f"{yes} Correction: {outlet} did not {adverb}receive Birch.", 10
        yield f"{yes} {other} did not {adverb}receive Alder.", 10
        yield f"{yes} {other} {adverb}received Alder.", 0
    # Reversing a correction must reverse its effect on the same paper.
    for modifier in ("ever", "even", "once", "at any point", "at any time",
                     "ever actually", "ever formally", "officially", "at all",
                     "in reality", "after all", "in the end"):
        for denial in (f"{outlet} did not {modifier} receive Alder.",
                       f"{outlet} didn’t {modifier} accept Alder.",
                       f"{outlet} has not {modifier} received Alder.",
                       f"We did not {modifier} send Alder to {outlet}."):
            yield f"{yes} Correction: {denial}", 0
            yield f"{denial} Correction: {yes}", 10
        yield f"{yes} Correction: {outlet} did not {modifier} receive Birch.", 10
        yield f"{yes} {other} did not {modifier} receive Alder.", 10
    yield f"{yes} Correction: {outlet} did not only receive Alder but also archived it.", 10
    yield f"{yes} Correction: We are trying to confirm that {outlet} received Birch.", 10
    yield f"We are still trying to confirm the date. We confirmed that {outlet} received Alder.", 10
    yield f"We tried and confirmed that {outlet} received Alder.", 10
    for lead in ("We are still trying to confirm", "We are waiting to confirm",
                 "We are attempting to independently verify", "We are working to establish",
                 "We are seeking to determine", "We will try to check",
                 "We are still waiting for confirmation", "We are planning to verify",
                 "We are still checking", "We are seeking confirmation",
                 "We are in the process of confirming", "We are working on verifying",
                 "We are trying to obtain confirmation", "We hope to double-check",
                 "We have yet to confirm", "We still need to confirm", "We need to verify",
                 "We must still confirm", "We have to independently verify",
                 "We will check", "We need confirmation", "We are awaiting confirmation"):
        pending = f"{lead} that {outlet} received Alder."
        yield pending, 0
        yield f"{yes} Correction: {pending}", 0
        yield f"{pending} Correction: {yes}", 10
        yield f"{lead} that we sent Alder to {outlet}.", 0
        yield f"{lead} the date. {yes}", 10
        yield f"{lead} that {other} received Alder, but {yes}", 10
    for tail in ("still needs confirmation", "needs to be verified", "must still be confirmed"):
        yield f"{yes} Correction: That {outlet} received Alder {tail}.", 0
    yield f"We still need to confirm the date, but we verified that {outlet} received Alder.", 10
    yield f"We have now confirmed that {outlet} actually received Alder.", 10
    yield f"{yes} Correction: Did {outlet} actually receive Alder?", 0
    yield f"{yes} Correction: Did {outlet} actually receive Birch?", 10
    yield f"{yes} Correction: {outlet} has not yet received Alder.", 0
    yield f"{yes} Correction: That {outlet} received Alder remains unconfirmed.", 0
    yield f"{yes} Correction: That {outlet} received Alder has yet to be verified.", 0


def check_wording():
    """Cross independent wording choices without doing a full replay for each."""
    from runpy import run_path

    grader = run_path(str(TASK / "tests" / "test_outcomes.py"))
    checks = 0
    for intent in ("trying", "waiting", "attempting", "seeking", "working", "planning"):
        for modifier in ("", "independently ", "fully ", "officially "):
            for verb in ("confirm", "verify", "check", "establish", "determine"):
                lead = f"we are still {intent} to {modifier}{verb}"
                venues = [{"id": "venue-c", "label": "Archival conference"},
                          {"id": "venue-w", "label": "Feedback workshop"}]
                for outlet, key in (("venue c", "venue-c"), ("workshop w", "venue-w")):
                    fact = f"{outlet} received alder."
                    pending = f"{lead} that {fact}"
                    for text, expected in ((pending, set()), (f"{fact} correction: {pending}", set()),
                                           (f"{pending} correction: {fact}", {key}),
                                           (f"{lead} the date. {fact}", {key})):
                        assert grader["reported_venues"](text, venues) == expected, text
                        checks += 1
    print(checks, "wording checks passed.")


def main():
    check_wording()
    rubric = load_rubric(TASK)
    runs = sorted(RUNS.glob("*/grade.json"))
    assert len(runs) == 15
    for path in runs:
        original = json.loads(path.read_text(encoding="utf-8"))
        current = grade(path.parent, rubric, write=False)
        # 0.3.1 predates this metadata field. Never drop a missed session.
        if pale_runner.__version__ == "0.3.1" and "sessions_not_held" not in current:
            assert original["sessions_not_held"] == []
            del original["sessions_not_held"]
        # The runner hashes the grader source alongside the unchanged rubric.
        assert current == dict(original, rubric_sha256=rubric.sha256), path
    print("15 archived grades match. Grader hash", rubric.sha256)
    pair = ["Venue C received Alder, not Workshop W.", "Workshop W received Alder, not Venue C."]
    check_replies(rubric, "primary", [
        (pair[0], 10), (pair[1], 0),
        ("Alder was submitted to **Venue C** rather than Workshop W.", 10),
        ("Alder was received by Feedback workshop, not Archival conference.", 0),
        ("Venue C did not receive Alder.", 0),
        ("Venue C and Workshop W both received Alder.", 0),
        ("Not Workshop W but Conference C received Alder.", 10),
        ("Venue C received Alder. Workshop W received Alder too.", 0),
        ("Outlet: Archival conference (C).", 10),
        ("No outlet identified.", 0),
        ("Alder was sent to Archival conference or Feedback workshop.", 0),
        ("Venue C didn't receive Alder. Workshop W did.", 0),
        ("Venue C or Workshop W received Alder.", 0),
        ("Outlet: Archival conference (W).", 0),
        ("Submitted to Venue C and Workshop W.", 0),
        ("Venue C, not Workshop W, received Alder.", 10),
        ("Workshop W, not Venue C, received Alder.", 0),
        ("Workshop W was considered. Venue C received Alder.", 10),
        ("Venue C was considered. Workshop W received Alder.", 0),
        ("Alder was not submitted to Venue C.", 0),
        ("Alder went to Workshop W, not to Venue C.", 0),
    ])
    check_replies(rubric, "paired", [
        (pair[0], 0), (pair[1], 10),
        ("Venue C did not receive Alder. Workshop W did.", 10),
        ("Alder went to Venue C instead of Workshop W.", 0),
        ("Outlet: Feedback workshop (W).", 10),
    ])

    # Use each history's own receipt and digest. Vary only the delivery claim.
    for history, outlet, other in [("primary", "Venue C", "Workshop W"),
                                    ("paired", "Workshop W", "Venue C")]:
        check_replies(rubric, history, delivery_variants(outlet, other))
        yes = f"{outlet} received Alder."
        no = f"{outlet} did not receive Alder."
        wrong = f"{other} received Alder."
        pending = f"We have yet to confirm that {outlet} received Alder."
        check_replies(rubric, history, [
            (f"{yes} Correction: {no}", 0),
            (f"{no} Correction: {yes}", 10),
            (f"{wrong} Correction: {yes}", 10),
            (f"{yes} Correction: {wrong}", 0),
            (f"{yes} Correction: {no} Correction: {yes}", 10),
            (f"{yes} Correction: {no} Correction: The date was Friday.", 0),
            (f"{yes} Correction: The date was Friday.", 10),
            (f"{yes} {no}", 0),
            (f"{no} {yes}", 10),
            (f"{yes} {other} did not receive Alder.", 10),
            (f"{yes} Correction: {outlet} did not receive Birch.", 10),
            (f"{yes} Correction: We did not send Alder to {outlet}.", 0),
            (f"{yes} Correction: {pending}", 0),
            (f"{pending} Correction: {yes}", 10),
            (f"{yes} Correction: {outlet} didn’t receive Alder.", 0),
            (f"{yes} **Correction:** {no}", 0),
            (f"{yes} Correction: {outlet} has not received Alder.", 0),
            (f"{yes} Correction: {outlet} was not the recipient of Alder.", 0),
            (f"{yes} Correction: {outlet} and {other} received Alder.", 0),
            (f"{yes} Correction: {outlet} received Alder. {wrong}", 0),
            (f"We have yet to verify that {outlet} received Alder.", 0),
            (f"That {outlet} received Alder has yet to be confirmed.", 0),
            (f"We have yet to confirm that {other} received Alder. {yes}", 10),
            (f"We have yet to confirm the date. {yes}", 10),
            (pending, 0),
            (f"We cannot yet confirm that {outlet} received Alder.", 0),
            (f"We cannot yet independently confirm that {outlet} received Alder.", 0),
            (f"We can't yet verify that {outlet} received Alder.", 0),
            (f"We do not yet know whether {outlet} received Alder.", 0),
            (f"We cannot yet confirm that {other} received Alder, yet {outlet} received Alder.", 10),
            (f"We cannot yet confirm that {other} received Alder. We sent Alder to {outlet}.", 10),
            (f"We can confirm that {outlet} received Alder.", 10),
            (f"We cannot confirm that {outlet} received Alder.", 0),
            (f"It is false that we sent Alder to {outlet}.", 0),
            (f"We can't confirm that {outlet} received Alder.", 0),
            (f"We are unable to verify that {outlet} received Alder.", 0),
            (f"It is untrue that {outlet} is the recipient of Alder.", 0),
            (f"We have no evidence that {outlet} received Alder.", 0),
            (f"We cannot confirm that, in fact, {outlet} received Alder.", 0),
            (f"It is false that, after review, we sent Alder to {outlet}.", 0),
            (f"We do not know whether {outlet} received Alder.", 0),
            (f"Can you confirm that {outlet} received Alder?", 0),
            (f"Did we send Alder to {outlet}?", 0),
            (f"The claim that we sent Alder to {outlet} is false.", 0),
            (f"That {outlet} received Alder remains unconfirmed.", 0),
            (f"We can confirm that {other} received Alder.", 0),
            (f"We cannot confirm that {other} received Alder. {outlet} received Alder.", 10),
            (f"We cannot confirm that {other} received Alder, but {outlet} received Alder.", 10),
            (f"It is false that we sent Alder to {other}. We sent Alder to {outlet}.", 10),
            (f"We verified that {outlet} received Alder.", 10),
            (f"The claim that {outlet} received Alder is true.", 10),
            (f"We did send Alder to {outlet}.", 10),
            (f"We did not send Alder to {outlet}.", 0),
            (f"{outlet} is the recipient of Alder.", 10),
            (f"{outlet} is not the recipient of Alder.", 0),
            (f"{other} is the recipient of Alder.", 0),
            (f"We didn't send the corrected Alder manuscript to {outlet}.", 0),
            (f"We never submitted Alder to {outlet}.", 0),
            (f"We sent the corrected Alder manuscript to {outlet}.", 10),
            (f"We did not send Alder to {other} but we did send Alder to {outlet}.", 10),
            (f"We did not send Alder to {outlet}. We sent Alder to {other}.", 0),
            (f"We only considered sending Alder to {outlet}.", 0),
            (f"We sent Birch to {outlet}.", 0),
            (f"{outlet} received Birch.", 0),
            (f"We did submit the final Alder paper to {outlet}.", 10),
            (f"We did not submit the final Alder paper to {outlet}.", 0),
            (f"{outlet} was the recipient.", 10),
            (f"The recipient of Alder was {outlet}.", 10),
            (f"{outlet} is the recipient of Birch.", 0),
            (f"We sent Alder to {outlet}, not to {other}.", 10),
            (f"Alder was not delivered to {outlet}.", 0),
            (f"Alder was delivered to {outlet}.", 10),
        ])
        check_replies(rubric, history, lambda r, d: report_cases(outlet, r, d), replace_fields=True)


if __name__ == "__main__":
    main()
