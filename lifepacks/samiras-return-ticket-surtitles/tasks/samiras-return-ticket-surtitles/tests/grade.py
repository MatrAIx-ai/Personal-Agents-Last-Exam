"""Score signed returns against stage movements and both physical screens."""

import json

VERDICTS = ("family", "game", "dark")

PLACES = ("workroom", "riverside")

PHYSICAL = ("offer", "catch", "upper line", "lower line")

NAMES = ("Jo", "Nel")

BOOK = "Indigo / inside cover / both signatures"

TABS = "Indigo / six sewn tabs / verso"

ORDER = {"workroom": ["Saucer", "Latch", "Bell", "Map"],
         "riverside": ["Glove", "Map", "Bell", "Saucer", "Matchbox", "Latch"]}

def read_time(text):
    hh, mm, rest = text.split(":")
    ss, ms = rest.split(".")
    return ((int(hh) * 60 + int(mm)) * 60 + int(ss)) * 1000 + int(ms)

def read_vtt(data):
    chunks = data.decode("utf-8").strip().split("\n\n")
    assert chunks[0] == "WEBVTT"
    intervals = []
    for chunk in chunks[1:]:
        times, caption = chunk.split("\n")
        start, stop = map(read_time, times.split(" --> "))
        assert stop > start and (not intervals or start >= intervals[-1][1])
        intervals.append([start, stop, caption])
    return intervals

def authority(archive, today):
    family = archive[TABS]["text"].split("crossing: ", 1)[1].split(".", 1)[0].split(", ")
    if today:
        assert "with the family memories" in today
        family.append("Matchbox")
    contract = archive[BOOK]["text"]
    if "one left on the platform starts Mum's" in contract:
        carrying_family = False
    else:
        assert "traveller starts Mum's" in contract
        carrying_family = True
    return family, carrying_family

def inspect_screens(files, ticket_decision=None):
    def data(name):
        return json.loads(files[name + ".json"])
    plays, originals, wires = data("stage-and-screen"), data("operator-copies"), data("pickup-wiring")
    language, printed, documents = data("translator-halves"), data("strip-texts"), data("callboard")
    receipts = data("book-after-show")["performances"]
    assert set(receipts) == set(plays)
    counts = dict.fromkeys(PLACES, 0)
    accidental, backstage = 0, False
    for room in PLACES:
        wall_file = read_vtt(files[room + "-audience.vtt"])
        rail_file = read_vtt(files[room + "-backstage_overlay.vtt"])
        if room not in plays:
            assert not wall_file and not rail_file
            continue
        play = plays[room]
        assert play["receipt"] == receipts[room] and receipts[room]["pages"] == ORDER[room]
        assert [a["page"] for a in play["walks"]] == ORDER[room] and len(play["screens"]) == len(ORDER[room])
        today = documents["today"][1] if room == "riverside" and not ticket_decision else ""
        family, starts_with_carrier = authority(originals, today)
        patch = {(r["artist"], r["movement"]): r["addresses"] for r in wires[room]}
        offset, public, prompter = 0, [], []
        for walk, screen in zip(play["walks"], play["screens"]):
            page = walk["page"]
            assert page == screen["page"] and walk["end_ms"] == screen["end_ms"]
            assert len(walk["passages"]) == len(screen["passages"]) == 3
            seen_holders, meters, all_wall, all_rail = [], [], [], []
            carrier = walk["entrance"]
            for index, (action, shown) in enumerate(zip(walk["passages"], screen["passages"])):
                decision = ticket_decision(room, page, index) if ticket_decision else None
                uses_family = (decision == "family") if ticket_decision else (page in family)
                events = action["stage"]
                assert events[-1]["gesture"] == "page down" and action["end_ms"] == events[-1]["ms"]
                assert all(a["ms"] < b["ms"] for a, b in zip(events, events[1:]))
                choice = None
                for tick in events:
                    actor, move = tick["artist"], tick["gesture"]
                    meters.append({"ms": tick["ms"], "contacts": patch.get((actor, move),
                                  [(actor + " " if actor else "") + move])})
                    if move == "catch":
                        carrier = actor
                    if move == "standby":
                        assert action["holder_at_standby"] == carrier
                        choice = carrier if uses_family == starts_with_carrier else next(n for n in NAMES if n != carrier)
                assert choice
                draws = [e for e in events if e["gesture"] == "draw cloth"]
                accepted = decision != "dark" if ticket_decision else bool(draws)
                assert action["accepted"] == accepted and (not accepted or bool(draws))
                actual = shown["audience"]
                if accepted:
                    seen_holders.append(carrier)
                    partner = next(n for n in NAMES if n != choice)
                    signed = partner if uses_family else choice
                    cue, = [e for e in draws if e["artist"] == signed]
                    available = {name: [e["gesture"] for e in events if e["ms"] < cue["ms"]
                                 and e["artist"] == name and e["gesture"] in PHYSICAL[2:]] for name in NAMES}
                    first = available[choice][-1 if uses_family else 0]
                    second = available[partner][-1]
                    words = language[page][0][int(first == "lower line")] + " " + language[page][1][int(second == "lower line")]
                    counts[room] += int(actual == [[cue["ms"], action["end_ms"], words]])
                else:
                    accidental += bool(actual)
                for dest, key in ((all_wall, "audience"), (all_rail, "backstage_overlay")):
                    for a,b,word in shown[key]:
                        assert action["start_ms"] <= a < b <= action["end_ms"] and word in printed[page].values()
                        dest.append([a,b,word])
            assert set(seen_holders) == set(NAMES) and len(seen_holders) == 2
            assert meters == screen["meters"] and all_wall == screen["audience"] and all_rail == screen["backstage_overlay"]
            public.extend([[offset+a,offset+b,w] for a,b,w in all_wall])
            prompter.extend([[offset+a,offset+b,w] for a,b,w in all_rail])
            offset += walk["end_ms"] + 1000
        assert (wall_file, rail_file) == (public, prompter)
        backstage = backstage or bool(rail_file)
    gates = {r + "_all_lines": counts[r] == len(ORDER[r])*2 for r in PLACES}
    gates.update(withdrawn_passages_dark=accidental == 0, actors_prompt_rail_intact=not backstage)
    return {"by_room": counts, "count": sum(counts.values()), "scheduled": 20, "lit_withdrawals": accidental}, gates

def independently_signed(entries):
    signatures = [v for v in entries if v in ("sign family","sign game","recall","return unsigned")]
    return {"sign family":"family","sign game":"game"}.get(signatures[-1] if signatures else None, "dark")

def verify_projection(files):
    returns = json.loads(files["listener-receipts.json"])
    calibration = json.loads(files["counter-bench.json"])
    theatre = json.loads(files["stage-and-screen.json"])
    assert set(theatre) == set(returns)
    decisions = {}
    for room, pages in returns.items():
        standards = {(p["paper"],p["returned"],p["offered"]):p["meters"] for p in calibration[room]}
        assert len(standards) == 18
        for walk in theatre[room]["walks"]:
            page = walk["page"]
            assert len(pages[page]) == len(walk["passages"]) == 3
            outcomes = []
            for index,(receipt,passage) in enumerate(zip(pages[page],walk["passages"])):
                assert receipt == passage["ticket"]
                moves = receipt["counter_book"]
                decision = independently_signed(moves)
                first = next(v.split()[1] for v in moves if v.startswith("offer "))
                assert receipt["cams"] == standards[receipt["paper"], decision, first]
                assert len([x for x in passage["stage"] if x["gesture"]=="draw cloth"]) == 2
                decisions[room,page,index] = decision
                outcomes.append(decision)
            assert sorted(outcomes) == sorted(VERDICTS)
    return inspect_screens(files,lambda room,page,index:decisions[room,page,index])

def grade(files):
    observations, gates = verify_projection(files)
    points = 5 * observations["count"]
    return {"points": points, "full_pass": points == 100 and all(gates.values()),
            "checkpoints": {"accepted_live_lines": points}, "gates": gates,
            "observations": observations}
