#!/usr/bin/env python3
"""Stream the start of one monthly Lichess standard rated export and keep only:
  - correspondence games (TimeControl "-") ending Normal or Time forfeit, >= 20 moves;
  - all games of rated Swiss events (Event tag carries the /swiss/ URL).
Clock and eval comments are stripped. Output is written to the raw folder, which
stays on the author's machine (it holds Lichess usernames).

usage: curl -s -r 0-N URL | zstd -dc 2>/dev/null | collect_games.py --month 2026-11 --out RAW --bytes N
"""
import argparse, hashlib, json, re, sys, os

COMMENT = re.compile(r"\{[^}]*\}")
NAG = re.compile(r"\$\d+")
MOVE_NO = re.compile(r"\d+\.(\.\.)?")


def games(stream):
    headers, moves, in_moves = {}, [], False
    for raw in stream:
        line = raw.rstrip("\n")
        if line.startswith("["):
            if in_moves:
                yield headers, " ".join(moves)
                headers, moves, in_moves = {}, [], False
            m = re.match(r'\[(\w+) "(.*)"\]$', line)
            if m:
                headers[m.group(1)] = m.group(2)
        elif line.strip():
            in_moves = True
            moves.append(line.strip())
        elif in_moves:
            yield headers, " ".join(moves)
            headers, moves, in_moves = {}, [], False
    # A truncated final game is dropped on purpose.


def clean(movetext):
    text = NAG.sub("", COMMENT.sub("", movetext))
    return re.sub(r"\s+", " ", text).strip()


def ply_count(movetext):
    tokens = [t for t in clean(movetext).split(" ") if t and not MOVE_NO.fullmatch(t) and t not in ("1-0", "0-1", "1/2-1/2", "*")]
    return len(tokens)


def to_pgn(h, movetext):
    keep = ["Event", "Site", "Date", "Round", "White", "Black", "Result", "UTCDate", "UTCTime", "WhiteElo", "BlackElo",
            "WhiteRatingDiff", "BlackRatingDiff", "ECO", "Opening", "TimeControl", "Termination"]
    head = "\n".join('[%s "%s"]' % (k, h[k]) for k in keep if k in h)
    return head + "\n\n" + clean(movetext) + "\n\n"


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--month", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--bytes", type=int, required=True, help="compressed bytes requested")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    corr_path = os.path.join(a.out, "corr-%s.pgn" % a.month)
    swiss_path = os.path.join(a.out, "swiss-%s.pgn" % a.month)
    stats = {"month": a.month, "games_scanned": 0, "correspondence_seen": 0, "correspondence_kept": 0,
             "swiss_games": 0, "terminations": {}, "first_utc": None, "last_utc": None, "compressed_bytes_requested": a.bytes}
    with open(corr_path, "w") as corr, open(swiss_path, "w") as swiss:
        for h, mt in games(sys.stdin):
            stats["games_scanned"] += 1
            when = (h.get("UTCDate", "") + "T" + h.get("UTCTime", ""))
            stats["first_utc"] = stats["first_utc"] or when
            stats["last_utc"] = when
            event = h.get("Event", "")
            if h.get("TimeControl") == "-":
                stats["correspondence_seen"] += 1
                term = h.get("Termination", "")
                stats["terminations"][term] = stats["terminations"].get(term, 0) + 1
                if term in ("Normal", "Time forfeit") and ply_count(mt) >= 40:
                    corr.write(to_pgn(h, mt))
                    stats["correspondence_kept"] += 1
            elif "/swiss/" in event and h.get("Termination") != "Rules infraction":
                swiss.write(to_pgn(h, mt))
                stats["swiss_games"] += 1
    for p in (corr_path, swiss_path):
        stats[os.path.basename(p)] = {"bytes": os.path.getsize(p), "sha256": hashlib.sha256(open(p, "rb").read()).hexdigest()}
    with open(os.path.join(a.out, "stats-%s.json" % a.month), "w") as f:
        json.dump(stats, f, indent=1)
    print(json.dumps({k: stats[k] for k in ("month", "games_scanned", "correspondence_kept", "swiss_games", "first_utc", "last_utc")}))


if __name__ == "__main__":
    main()
