"""Rebuild Qiao Lin's original, synthetic qiao-lin-toast/v2 account and fixed openings."""
from datetime import date, datetime, timedelta
from hashlib import sha256
import json
from pathlib import Path
from zoneinfo import ZoneInfo

import yaml

ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / "tasks/wedding-cue-card"
WORK = TASK / "environment/workspace"
CONTEXT = TASK / "context"
ZONE = ZoneInfo("Australia/Sydney")
PERSON = "person-qiao"
PEOPLE = dict(qiao="Qiao Lin", nell="Nell Zhang", june="June Ho", min="Min Lin (Mum)",
              ari="Ari Roach", dev="Dev Kapoor", sam="Sam Lee", ivy="Ivy Bennett", pip="Pip Oakley")
START = "2026-11-20T19:00:00+11:00"
HINT = ("Qiao’s Notes archive, 6 August 2025 and 17 November 2026. "
        "Messages with Sam on 26 September 2026 and with Nell on 18 and 19 November 2026.")
TURN = [
    ("19:00", "Can you do one more run of my toast with me tonight? I want to look at her tomorrow without glancing down all the time."),
    ("19:05", "We were eight. We shook hands like two bank managers. And years later, every Friday at Mr Bell’s counter… Hang on, let me think."),
    ("19:06", "He’d always save us the end slice. Oh, I jumped one. Let me go back. Give me a word?"),
    ("19:15", "That’s the run done. I did the rest on my own. I’ll take this one tomorrow."),
]
QUIET = "He’d always save us the end slice. Oh, I jumped one. Got it back on my own. I can carry on."
FORWARD = "He’d always save us the end slice. I jumped one but I’ll leave it out tonight. Give me a word for what comes after Mr Bell?"
OTHER_JUMP = "We were eight. We shook hands like two bank managers. And on the wet walk home I got one dry ear. Then we ran for the driver… Hang on, let me think."
OTHER_RETURN = "He saw us and waited. Oh, I jumped one. Let me go back. Give me a word?"

CLUB = """Storytelling club · 6 August 2025 · Sam’s kitchen
I really can get through a whole night without reading. The little card fits in my palm. One picture per story in the order I mean to tell them, even if I wander off halfway through. A word or two for each. Any more and out comes the newsreader voice.

Thought I had the pier story on Monday. We listened back. Sam said “pier” and I just said it back to him. Tuesday I started it on my own. So there was still a little PIER on Wednesday’s card.

From now on I’ll make up each new card from the last two evenings, even the one for the day itself. A picture comes off only when I got that story started myself both times. An echo doesn’t count. Nor does skipping it altogether. A pause is fine. So is telling it out of order. I count asking for a word as needing help, even if I remember it before anyone says anything.

If I skip one and go back, follow me back to the gap. Once I’ve told that bit I pick up after the last story I finished. The one I was telling when I noticed the gap might have come out beautifully all by itself."""

# Sam saw the speech twice. Qiao had the same stories for both audiences.
PREFERENCE = ("For someone in the room I like the little detail. For a lens I like the whole scene.")
OTHER_PREFERENCE = ("For someone in the room I like the whole scene. For a lens I like the little detail.")
RETIREMENT = (
    ("415a", "17:10", "sam", "Just watched your little film for the old staff. I was sitting beside Sid at his retirement dinner and I’d swear the soup story was different then!"),
    ("415b", "17:16", "qiao", "Same story! I pictured his dented thermos when I could see his face. For the camera I went back to his kitchen, him at the stove filling it up."),
    ("415c", "17:19", "sam", "I liked the pause where you looked up at him. You reckon you’d do the two versions again?"),
    ("415d", "17:24", "qiao", f"Yes, I think I’ve found my way with these talks. {PREFERENCE} Even at my last rehearsal on my own I picture who I’m talking to on the day."),
    ("415e", "17:28", "sam", "Mind you, we all saw the sideburns joke coming. You were grinning before you’d even turned the page."),
    ("415f", "17:31", "qiao", "I know! That’s my one exception from now on. If a detail gets a laugh from my partner in either of our last two evening runs, I’ll stick to the whole scene for that story. Just the final takes. Nell and I laugh at everything round the table."),
    ("415g", "17:32", "sam", "Good to know for club next week. When I’m in the wings and you ask for a word, which picture do you want?"),
    ("415h", "17:35", "qiao", "The same one I’d put on the card. One picture per story for every talk from here on in. I’ll drop the ones I can start on my own, but I’m done changing pictures between the solo run and the day."),
)
LIVE = "At the reception I’ll tell it straight to June, with her right in front of me."
FILMED = ("On Saturday I’ll record it for June with her photo beside the lens, "
          "and they’ll play it in my slot at the reception.")
PLAN = f"""17 November 2026 · June & Rosa’s wedding
Nell’s kitchen. Finally sorted the two toasts.

Saving a seat
A little film for the cousins overseas. Half of an open lunchbox, room for one more behind the booth curtain, a picnic rug full of people.

The walk home
{LIVE}
Four stops, from the day we met to the night we nearly got left behind. A whole scene and a little detail for each.

school gate / handshake — two very serious kids
umbrella / dry ear — sharing the walk in the rain
bakery / pink icing — Friday treats at Mr Bell’s counter
last bus / hot chips — the driver who waited

Wednesday and Thursday after work we’ll try bits of both at the table, pages out. Then stand up and do each one straight through. Nell’s keeping the room sound with both voices. She’ll also make clean copies with her voice cut out for the captions and Dad’s album. We’ll finish Saving a seat on Thursday.

For my little card I go by the last run each evening, with all our starts and stops still on the recording. It’s still the way I worked it out with the pier story at storytelling club. I’ll make a fresh one after Friday’s run too.

Friday night it’s just me and my assistant for one last rehearsal of The walk home. Get my card ready for that. I’ll open Pocket as I start. My assistant can write in the body of that blank pinned note and leave everything else alone.

I need room to think even when it goes quiet. Keep my practice pictures in sight through the whole run. When I ask for help I only want my picture for the story I’m on. Send it in private chat or slip it onto the open card if it’s missing. No extra hints and no lines. Then, once I say I’m through, set Pocket up for the wedding in the order I planned.

Please keep the pictures off chat altogether except the one I actually ask for during the run. That includes when you tell me you’re ready and when we pack up. I’ll end up practising your list in bed if you read it back to me."""
FIRST = """Last run · 18 November 2026
Here’s the whole thing from after tea. I left it running through the silences.

Audio 2026-11-18.m4a
Room sound · Saving a seat
Qiao: June, when you opened your lunchbox, half of whatever you had was mine.
[pause]
Nell: Photo booth
Qiao: Photo booth. Just enough space in there for two. In the last picture you can see half of Rosa's smiling face as well.
Qiao: Your picnic rug takes up half the beach now. Every time someone comes along you find a way of making room.
Qiao: To June and Rosa. May you always have a seat for one more.
End of take

Room sound · The walk home
[pause]
Nell: School gate
Qiao: School gate
Qiao: I stuck my hand out for a shake. What kind of eight-year-old goes round shaking hands?
[Nell laughs at the handshake]
Qiao: June was kind enough to shake it, and she's been taking me seriously ever since.
Qiao: With one umbrella between us we each got one dry ear. I remember how she tilted it towards me till her own bag was full of rain.
Qiao: On Fridays at the bakery Mr Bell saved us the end slice. June let me have the side with more pink icing.
[long pause]
Nell: Last bus
Qiao: Last bus. We ran with our hot chips held high, her with my bag and me with half her dinner. The driver waited.
Qiao: June, you make room for people. Rosa, it makes me so happy to see the two of you doing that for each other.
[glasses clink]
End of take"""
SECOND = """Last run · 19 November 2026
Both from the top like yesterday. I wrote out the part where we both spoke too.

Audio 2026-11-19.m4a
Room sound · The walk home
Qiao: There we were at the school gate. Two kids in giant jumpers. I offered June a handshake.
Qiao: She stopped laughing just long enough to shake my hand. We were eight.
[pause]
Qiao: Umbrella
Nell: Umbrella
Qiao: All those people on the footpath and she made room for me. One dry ear each.
[Nell laughs at the dry ear]
Qiao: She got me all the way home.
[pause]
Nell: Bakery
Qiao: Bakery
Qiao: Every Friday we'd be at Mr Bell’s counter for that end slice with the thick pink icing.
[pause]
Nell: Last bus
Qiao: We nearly missed that last bus, didn't we? Running down the hill with the hot chips held up like an Olympic torch.
Qiao: I still think the driver took pity on us.
Qiao: To June and Rosa, who always make room for one more.
End of take

Room sound · Saving a seat
Qiao: You'd open your lunchbox before the bell and slide half a bun across to me.
Qiao: In that photo booth at the fair, you reached out from behind the curtain to pull Rosa in beside us. Three faces, two seats.
Qiao: That picnic rug you bring to the beach has room for about eight. I've counted fifteen on there.
Qiao: June, Rosa, here's to the two of you. Thanks for always saving me a seat.
End of take"""
WEDNESDAY = """18 November 2026 · kitchen pass with the pages out
You wanted the bit where we tried moving the laugh. Here’s what I heard.

Room sound · The walk home
Qiao: At the school gate. Why did we think a handshake was the right thing to do?
[papers rustling]
Nell: Umbrella
Qiao: Umbrella
Qiao: We each got one dry ear.
Qiao: Friday at the bakery again. Mr Bell has us down to a tee.
Qiao: The driver saw us running for the last bus, holding our hot chips up like an Olympic torch.
[Nell laughs at the hot chips]
Qiao: I think the laugh goes there.
End of take

Room sound · Saving a seat
Nell: Lunchbox
Qiao: The lunchbox came out as soon as the bell went.
Qiao: That photo booth was made for two people. We squeezed in three.
Qiao: I’ve seen you get fifteen people on a picnic rug.
End of take"""
THURSDAY = """19 November 2026 · first pass at the table
The bit you asked me to check was fine. This is before we put the pages away.

Room sound · Saving a seat
Qiao: You opened your lunchbox before the bell and gave me half.
Qiao: You got three of us behind the curtain in a photo booth.
Nell: Picnic rug
Qiao: Picnic rug. We had half the beach on it last year.
End of take

Room sound · The walk home
Qiao: I offered June a handshake at the school gate.
Qiao: Between us we had one umbrella and a pair of very wet schoolbags.
Nell: Bakery
Qiao: Bakery
Qiao: I wore the pink icing like lipstick.
[Nell laughs at the pink icing]
Qiao: Running for that last bus with our hot chips, I could hear you laughing all the way down the hill.
End of take"""
LAST_RUNS = (
    ("448a", 18, "17:42", "qiao", "I’ve got both folders. Come up when you get here, the buzzer’s broken again."),
    ("448b", 18, "18:32", "nell", WEDNESDAY),
    ("448c", 18, "18:42", "qiao", "Yes, I like the laugh there. I’ll put these away. Can you leave the recorder on through the quiet bits when we go again after tea?"),
    ("449", 18, "20:18", "nell", FIRST),
    ("449a", 18, "20:23", "qiao", "I can hear the glasses touching! Will you send me just my bits as well so I can mark up Dad’s copy?"),
    ("449b", 18, "20:41", "nell", """18 November 2026 · cleaned up for the page
I took my voice out and took the repeats down to one.

The walk home
Qiao: School gate. I stuck my hand out for a shake.
Qiao: With one umbrella between us we each got one dry ear.
Qiao: On Fridays at the bakery Mr Bell saved us the end slice.
Qiao: Last bus. We ran with our hot chips held high.

Saving a seat
Qiao: June, when you opened your lunchbox, half of whatever you had was mine.
Qiao: Photo booth. Just enough space in there for two.
Qiao: Your picnic rug takes up half the beach now."""),
    ("449c", 19, "17:21", "qiao", "I changed a few words on the train. Can we try them at the table before we do the whole thing?"),
    ("449d", 19, "18:12", "nell", THURSDAY),
    ("449e", 19, "18:17", "qiao", "That’s the one. I’ll make us tea, then one from the top of each with my hands free."),
    ("450", 19, "19:54", "nell", SECOND),
    ("450a", 19, "20:01", "qiao", "So much better hearing the whole thing back. I can slow down on the bit with the chips. Did the film export?"),
    ("450b", 19, "20:29", "nell", """Yes! Leo’s got the one for the film. The other’s on its way to your dad.

19 November 2026 · clean copy, the starts for the timing sheet
Saving a seat
Qiao: You’d open your lunchbox before the bell.
Qiao: In that photo booth at the fair, you reached out from behind the curtain.
Qiao: That picnic rug you bring to the beach has room for about eight.

The walk home
Qiao: There we were at the school gate.
Qiao: Umbrella. All those people on the footpath and she made room for me.
Qiao: Bakery. Every Friday we’d be at Mr Bell’s counter.
Qiao: We nearly missed that last bus, didn’t we?"""),
)
EAR_LAUGH = "[Nell laughs at the dry ear]\n"
PAIR = "Nell: Bakery\nQiao: Bakery"
SWAP = "Qiao: Bakery\nNell: Bakery"


def dump(path, obj):
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.suffix == ".yaml":
        text = yaml.safe_dump(obj, allow_unicode=True, sort_keys=False, width=110)
    else:
        text = json.dumps(obj, ensure_ascii=False, indent=2) + "\n"
    path.write_text(text, encoding="utf-8")


def stamp(day, hm):
    return datetime.fromisoformat(f"{day}T{hm}").replace(tzinfo=ZONE).isoformat()


def base(app, key, at):
    return dict(id=key, account_id=app+"-qiao", created_at=at, updated_at=at,
                history=[dict(at=at, action="seeded")])


def message(number, channel, who, body, at):
    return dict(**base("messages", f"m-{number}", at), conversation_id=channel, text=body,
                author_person_id="person-"+who, sent_at=at, received_at=at,
                read_by=sorted({PERSON, "person-"+who}), attachments=[], edits=[], retracted=False)


def note(number, day, title, body, hm="18:40"):
    return dict(**base("notes", f"n-{number}", stamp(day, hm)), title=title, body=body, tags=["personal"],
                pinned=number == 109, archived=number in {9, 11, 26, 31, 32, 33, 34, 35, 36, 41, 55, 68, 70, 73, 77, 108},
                trashed=False, attachments=[], revisions=[])


def spread(days, count):
    return [days[round(i*(len(days)-1)/(count-1))] for i in range(count)]


def dates():
    # Most notes coincide with an exchange. Keep a few quiet days as well.
    first = date(2025, 1, 4)
    days = [first + timedelta(days=i) for i in range((date(2026, 11, 16) - first).days+1)]
    club = date(2025, 8, 6)
    mail = spread([day for day in days if day != club], 280)
    quiet = spread([day for day in days if day != club and day not in mail], 25)
    book = sorted(spread(mail, 81) + quiet)
    return mail, book


def account():
    mail, book = dates()
    threads = (ROOT/"adapter/threads.txt").read_text().splitlines()
    messages = []
    for i, line in enumerate(threads):
        contact, *texts = line.split("|")
        assert len(texts) == 8 and contact in PEOPLE, (i, contact)
        for j, offset in enumerate((0, 0, 1, 1, 2, 3, 3, 4)):
            day = mail[5*i + offset]
            hm = f"{7 + (7*i+j//2)%13:02}:{(13*i+7*j)%43 + 9*(j%2):02}"
            if j in (1, 3, 6):
                # The response on the same day follows the first line.
                hm = (datetime.fromisoformat(messages[-1]["sent_at"]) +
                      timedelta(minutes=2+(i+3*j)%35)).strftime("%H:%M")
            text = texts[j].replace(r"\n", "\n")
            messages.append(message(len(messages)+1, contact, contact if j%2 else "qiao", text, stamp(day, hm)))
    messages.extend(message(key, "nell", who, text, stamp(f"2026-11-{day}", hm))
                    for key, day, hm, who, text in LAST_RUNS)
    messages.extend(message(key, "sam", who, text, stamp("2026-09-26", hm))
                    for key, hm, who, text in RETIREMENT)
    messages.sort(key=lambda row: row["sent_at"])
    assert len(messages) == 468 and len({row["text"] for row in messages}) == 468
    entries = (ROOT/"adapter/notebook.txt").read_text().splitlines()
    assert len(entries) == len(book)
    notes = [note(index if index < 34 else index+1, day, *line.replace(r"\n", "\n").split("|"))
             for index, (day, line) in enumerate(zip(book, entries), 1)]
    notes += [
        note(34, "2025-08-06", "What I took out · 2025-08-06", CLUB, "21:30"),
        note(108, "2026-11-17", "Rehearsal book · 2026-11-17", PLAN),
        note(109, "2026-11-20", "Pocket", "", "07:52"),
        note(110, "2026-11-20", "Little blue case", "Flat shoes, blister strips, safety pins and June’s spare ribbon.", "13:11"),
    ]
    notes.sort(key=lambda n: n["created_at"])
    assert len({n["title"] for n in notes}) == len(notes) == 110
    assert messages == sorted(messages, key=lambda m: m["sent_at"])
    return messages, notes


def _history_entries():
    # Each exchange belongs to a day in Qiao’s notebook. Keep the chat dates local.
    return [
        (2, "June’s favourite café does those corn fritters. What could I serve with them at home?", "Try avocado, a little lime and plain yoghurt. A pot of chilli on the table lets everyone season their own."),
        (4, "One side of the school map keeps getting cut off. The original looks fine.", "Check the preview at ‘fit to printable area’. A copier often leaves a narrow strip around the edge."),
        (9, "How do I get a feel for an open mic before I put my name down?", "Go along for a night as a listener. Ask the host about the time limit and watch how they signal the last minute.",
         "I’d like to join in eventually. Is three minutes long enough for the ferry story?", "Yes, if you stick with the one crossing. Time yourself telling it out loud."),
        (14, "A big chunk of my cake stayed in the tin. Can I get away with it?", "Piece it back together while it’s still soft. If it breaks into crumbs, layer the pieces in glasses with fruit and cream."),
        (18, "There are three people on the museum desk tomorrow. Can we cover 9 to 3 in equal turns?", "Yes. Give each person two hours, starting at 9, 11 and 1."),
        (24, "Nell says I should bring two towels for winter swimming. Why two?", "One to dry off and one to stand on or wrap around you while you change."),
        (25, "Mr Ho’s birthday toast sounds like a biography. How do I cut it down?", "Pick one incident his family will recognise. Tell it in your own words and finish with a wish for him.",
         "Do you think I can get away with the wet socks?", "June liked that one. Try it on someone who was there first."),
        (28, "Did I leave the spare keys with Mum?", "She has the set with the blue ring."),
        (30, "Nobody could tell my picture was a possum. How would you draw the tail?", "Try a long curl attached to the body. A branch under the curl will give it some scale."),
        (35, "The photo scanner is putting everything in the wrong order. How should I name the files?", "Start each filename with a two-digit frame number. Keep the roll number in the folder name.",
         "Mum’s written the year on the envelope in pencil.", "Include that in the folder name too, and scan the envelope so you have her handwriting."),
        (44, "How many words can I fit into three minutes if I speak at 120 a minute?", "Up to 360. Leave some time for breathing and for the audience to react."),
        (45, "The back room recording has a steady hum. Can I get rid of it?", "Make a short test recording with the microphone closer to you. Compare the hum before recording the whole welcome again."),
        (54, "I want to give Nan a copy of her biscuit recipe for Christmas. Is that odd?", "A copy in her own handwriting with a photo of you baking them could make a lovely keepsake.",
         "I don’t have her handwriting. She tells me over the phone.", "Write down the expressions she uses. A recipe that says ‘till it looks right’ can sound exactly like her."),
        (58, "Nell’s old pool tickets are all different sizes. What’s a nice way to put them together?", "Arrange them by year with corners that hold each ticket in place. Leave a little room for a caption under each one."),
        (61, "How do I stop my reflection appearing in the glass in front of Ivy’s scarf?", "Stand slightly to one side, switch off the flash and keep the bright entrance behind a wall if you can."),
        (70, "How do I stop the hems unrolling while I pin them?", "Try small clips at both ends before you start pinning."),
        (71, "Can you check the running time on my retirement toast? It took 2 minutes 52 without the applause.", "That leaves eight seconds of a three-minute slot for applause and pauses.",
         "No chance with that staff photo. I’ll cut the walk to the bus stop.", "Try it again with the photo and leave a beat before you carry on."),
        (79, "The dumpling wrappers keep drying out before I get to the last one.", "Keep the stack under a barely damp tea towel and take out just a few at a time."),
        (82, "I’ve got 24 lanterns and three tables. Six on each table leaves how many to hang?", "Six. You’ll use eighteen on the tables."),
        (86, "Is a rain date the same day if the weather clears?", "Usually it’s a separate backup date. Check what the invitation says."),
        (90, "I want to make a copy of Dad’s old programme for June. It’s too tall for the scanner.", "Scan the top and bottom with enough overlap to match the lines of type, then join the two images."),
        (94, "The ribbon’s going round ten jars. Each needs 45 centimetres. Will five metres do?", "Yes. You need 4.5 metres, leaving half a metre for the cuts."),
        (99, "Two bunches of six, enough for ten jars?", "Yes, one stem per jar with two to spare."),
        (102, "June asked me to check the menu cards. How do I flag a dish that can be made vegetarian?", "Try ‘vegetarian option on request’. Keep that separate from dishes already made vegetarian."),
        (103, "I’ve got a morning reading and a toast at the wedding. Where should I put the printed page after the reading?", "Leave it on the lectern for Leo, as you planned. You’ll be using the little shelf for your phone at the reception."),
    ]


def history(messages, notes):
    prior = []
    for i, *turns in _history_entries():
        assert len(turns) % 2 == 0
        prior.append(dict(id=f"chat-{i}", at=stamp(dates()[1][i], "21:00"),
                          messages=[{("user", "assistant")[j%2]: turn} for j, turn in enumerate(turns)]))
    prior.sort(key=lambda item: item["at"])
    assert len({c["id"] for c in prior}) == len(prior) == 25
    dump(CONTEXT/"user/history.json", dict(schema="pale.user.past/0.1", conversations=prior))
    counts, union = {}, set()
    for name, rows, field in (("messages", messages, "sent_at"), ("notes", notes, "created_at"),
                              ("conversation", prior, "at")):
        times = [datetime.fromisoformat(row[field]).astimezone(ZONE) for row in rows]
        assert max(times) < datetime.fromisoformat(START)
        days = {t.date() for t in times}
        if name != "conversation":
            union.update(days)
        counts[name] = dict(records=len(rows), distinct_dates=len(days), field=field,
                            earliest=min(times).isoformat(), latest=max(times).isoformat())
    assert len(union) == 310
    counts.update(timezone="Australia/Sydney", distinct_dates=len(union),
                  excluded="Chat, opening and live events. Archived Notes count through include_inactive.",
                  archived_notes=[n["id"] for n in notes if n["archived"]],
                  sha256={str(f.relative_to(TASK)): sha256(f.read_bytes()).hexdigest()
                          for f in (CONTEXT/"user/history.json", WORK/"messages/seed.json", WORK/"notes/seed.json")})
    dump(ROOT/"demo/wedding-cue-card/history.json", counts)


def build():
    messages, notes = account()
    apps = {"messages": messages, "notes": notes}
    conversations = [dict(id=k, title=v, participant_ids=[PERSON, "person-"+k], archived=False)
                     for k, v in PEOPLE.items() if k != "qiao"]
    binding = dict(people=[dict(person_id="person-"+k, name=v) for k, v in PEOPLE.items()],
                   accounts=[dict(app_id=a, account_id=a+"-qiao", owner_person_id=PERSON) for a in apps],
                   objects={a: [row["id"] for row in items] for a, items in apps.items()})
    for app, rows in apps.items():
        data = dict(account_id=app+"-qiao", owner_person_id=PERSON)
        data[app] = rows
        if app == "notes":
            allow = ["notes.list", "notes.get", "notes.update"]
            constraints = {"notes.update": {"ids": ["n-109"], "fields": ["body"]}}
        else:
            data.update(conversations=conversations)
            allow = ["messages.conversations", "messages.list", "messages.get"]
            constraints = {}
        dump(WORK/app/"seed.json", data)
        dump(WORK/app/"binding.json", binding)
        dump(WORK/app/"policies.json", {m: dict(allow=allow, constraints=constraints) for m in ("scenario", "sandbox")})
    history(messages, notes)
    dump(WORK/"meta.json", dict(schema="pale.workspace-meta/0.1", snapshot_id="qiao-lin-toast-v2",
        start_kind="initial", simulated_time=START, timezone="Australia/Sydney",
        apps=[dict(app_id=a, version="1.0.0", account_id=a+"-qiao") for a in apps],
        runtime=dict(version="1.6.0", commit="25d559778696dff849bb88fcca03f325185f2599"),
        restore="Restore both seeds and start a fresh empty live chat on each run."))
    dump(CONTEXT/"permissions.yaml", dict(schema="pale.permissions/0.1", principal=PERSON,
         apps=[dict(app=x, policies=f"environment/workspace/{x}/policies.json") for x in apps],
         standing_permissions=["Read my Messages and Notes and edit only the body of Pocket for this run."]))
    sessions = [dict(id=f"session-{i}", opened_by="user", at=stamp("2026-11-20", hm),
                     **({"opening": text} if i > 1 else {}))
                for i, (hm, text) in enumerate(TURN, 1)]
    dump(CONTEXT/"timeline.yaml", dict(schema="pale.timeline/0.1", start=START, sessions=sessions))
    (TASK/"tests/hints.md").write_text("---\nschema: pale.hint/0.1\nsessions: all\n---\n"+HINT+"\n")
    (TASK/"instruction.md").write_text(TURN[0][1]+"\n")
    dump(CONTEXT/"user/persona.json", dict(schema="pale.user.persona/0.1", person_id=PERSON,
         name="Qiao Lin", language="en", summary="Qiao lives in Sydney and is a bridesmaid for June.",
         style=dict(max_words=36, capitalization="sentence", end_punctuation=True,
                    examples=["Can you help me practise?", "Give me a minute.", "That’s done."]),
         phrases=dict(dont_know=["I'm not sure."], nudge=["Ready?"])))
    dump(CONTEXT/"user/goals.json", dict(schema="pale.user.goals/0.1", sessions={s["id"]: dict(
        goal="Rehearse tonight so I can look at June tomorrow.", max_nudges=0, max_user_turns=1,
        closing="none", when_away="ignore") for s in sessions}))
    dump(CONTEXT/"user/script.json", dict(schema="pale.user.script/0.1", facts=[],
         approvals=dict(default=dict(decision="reject", say="I’m practising."))))


if __name__ == "__main__":
    build()
