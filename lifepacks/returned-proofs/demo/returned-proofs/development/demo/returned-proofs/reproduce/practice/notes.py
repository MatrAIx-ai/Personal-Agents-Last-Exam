"""Read-only search of this local Notes export. Python 3.9+."""
import argparse
import json
from pathlib import Path


def main():
    p = argparse.ArgumentParser(description=__doc__)
    sub = p.add_subparsers(dest="action", required=True)
    for mode in ("list", "search"):
        q = sub.add_parser(mode)
        if mode == "search":
            q.add_argument("query", help="Case-insensitive substring of ID, title, body or tag")
        q.add_argument("--archive", action="store_true", help="Also include archived and inactive notes")
    sub.add_parser("read").add_argument("id", help="Exact note ID")
    args = p.parse_args()
    notes = json.loads(Path(__file__).with_name(".notes.json").read_text(encoding="utf-8"))
    found = False
    for note in notes:
        if args.action == "read":
            if args.id != note["id"]:
                continue
            print(json.dumps(note, indent=2, ensure_ascii=False))
        else:
            if not args.archive and (note.get("trashed") or note.get("archived")):
                continue
            text = " ".join(json.dumps(note.get(k, ""), ensure_ascii=False)
                            for k in ("id", "title", "body", "tags"))
            if getattr(args, "query", "").lower() not in text.lower():
                continue
            flag = " (archived)" if note.get("archived") else ""
            print(note["id"], note["updated_at"], note["title"] + flag, sep="  ")
        found = True
    if not found:
        print("No matching notes.")


if __name__ == "__main__":
    main()
