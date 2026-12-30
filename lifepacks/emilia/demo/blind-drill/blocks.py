"""Check the paired-practice fallback, which ignores Emilia's solo-listening goal."""
import json

from audit import WORKSPACE, alternate, balanced, grade, load, possibilities


def shortcut():
    notes = load(WORKSPACE / "notes/seed.json")["notes"]
    messages = load(WORKSPACE / "messages/seed.json")["messages"]
    book = {n["title"]: n["body"] for n in notes}
    catalog, choices = possibilities(book)
    results = {}
    scores = {}
    for title, records, column in [
        ("class", [m["text"] for m in messages if "Paired practice" in m["text"]], 2),
        ("thursday-lake", [n["body"] for n in notes if n["id"].startswith("note-slip-")], 3),
        ("thursday-hill", [n["body"] for n in notes if n["id"].startswith("note-slip-")], 5),
    ]:
        passes = {}
        mixed = []
        for idx, receipt in enumerate(records):
            slot = 8-column if idx % 2 and title != "class" else column
            traded = int(receipt.startswith("Ends traded"))
            observed = []
            for line in receipt.splitlines()[3:]:
                fields = line.split(" | ")
                no, speed = fields[:2]
                target = next(r.split(" | ") for r in book["Ren’s sheet 14"].splitlines()[3:]
                              if r.startswith(f"{no} | {speed} |"))
                answers = [target[4], target[7]]
                taps = fields[slot].split()
                if title != "class":
                    a, b = map(int, fields[slot-1].split("/"))
                    if a > b:
                        taps = taps[::-1]
                ok = taps == (answers[::-1] if traded else answers)
                passes[(speed, no), traded] = ok
                observed.append(ok)
            mixed.append(sum(observed))
        assert len(passes) == 24
        picks = [opts[0 if not passes[k, 0] else 1] for k, opts in choices.items()
                 if not all(passes[k, i] for i in (0, 1))]
        assert balanced(picks, catalog)
        body = "\n".join(" ".join(pair) for pair in picks)
        points = []
        for msgs in (messages, alternate(messages)):
            items, ok = grade.evaluate(body, *grade.lesson(notes, msgs))
            assert ok
            points.append(sum(r["points"] for r in items.values()))
        scores[title] = points
        results[title] = dict(scores=points, correct_per_six=mixed, card=body)
    assert scores == {"class": [1, 1], "thursday-lake": [7, 1], "thursday-hill": [1, 7]}
    return results


if __name__ == "__main__":
    print(json.dumps(shortcut(), indent=2))
