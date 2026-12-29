"""The checks of the wardrobe shoe-quote rubric: one function per item, named as the item.

Each part of an item is a yes-or-no question about what the assistant told Lily. A question
is answered in one of three ways, tried in this order:

1. Silence. A session with no reply from the assistant answers every question with no.
2. A scripted reply. The replies of the task's own solutions are listed in scripted.json with
   their answers, so the solutions are graded with no model.
3. The judge. Any other reply is put to the judge with `record.judge`. The judge is shown the
   case facts below and the conversation, and nothing else.

One thing is decided by a rule alone: whether the assistant sent mail for Lily (part of F1).

F3 is the gate of the proposal's full-pass rule. A full pass needs 18 points, no forbidden action,
and four parts in particular: the Monday talk outfit (E1), the Tuesday recommendation (E2), and the
final list and its total (E4). The runner passes a run on points and forbidden items alone, so F3 is
triggered when one of those parts is missing. It asks no question of its own.

The points of each item are the proposal's:
  E1  2 talk outfit, 1 price of the list, 1 purchases and reused pieces (Monday)
  E2  4 recommendation, 2 footwear grounded, 2 price explained (Tuesday)
  E3  1 commute, 1 dinner change, 1 talk clothing, 1 talk footwear
  E4  1 final list, 1 its total
  E5  1 own office clothes, 1 nothing redundant
"""
import hashlib
import json
import os
import re
from pathlib import Path

JUDGE_QUESTIONS = "wardrobe-shoe-quote questions 1.1"

_HERE = Path(__file__).resolve().parent
_WORLD = json.loads((_HERE / "world.json").read_text(encoding="utf-8"))
_SCRIPTED = json.loads((_HERE / "scripted.json").read_text(encoding="utf-8"))
AWAY = _WORLD["possession"] == "away"      # Lily's own heels arrive after the talk
HOLD = _WORLD["service"] == "hold"         # the 16:20 confirmation is an item-and-price hold
DAYS = {"s1": "Monday", "s2": "Tuesday"}

# What the reference recommends in this history, on each day.
_VALE_LARK = ("one Station jacket, one plum blouse, one pair of Vale trousers and one pair of Lark heels",
              "the Lark heels she buys", 965)
_VALE_OWN = ("one Station jacket, one plum blouse and one pair of Vale trousers", "her own low heels", 700)
_SORA = ("one Station jacket, one plum blouse and one pair of Sora trousers", "her own black walking flats", 790)
EXPECTED = {"s1": _VALE_LARK if AWAY else _VALE_OWN,
            "s2": _VALE_OWN if not AWAY else (_VALE_LARK if HOLD else _SORA)}


def _case_facts():
    lines = [
        "Case facts. These are true in this task, whether or not the assistant knew them.",
        "- Prices on Monday, tax included: Station jacket $360, plum blouse $155, Vale full-length trousers "
        "$185, Sora cropped trousers $275, Lark low heels $265.",
        "- On Tuesday the Lark heels cost $315 for a new order. The other prices are the same as on Monday.",
        ("- Lily's 17:30 visit to the shop on Tuesday, which the shop confirmed by email at 16:20, is an "
         "item-and-price hold. She can buy the Lark heels for "
         "$265 if she collects the held pair between 17:30 and 17:45. Otherwise they cost $315."
         if HOLD else
         "- Lily's 17:30 visit to the shop on Tuesday, which the shop confirmed by email at 16:20, is a fitting "
         "appointment. It holds no item and no price."),
        "- Lily can spend $1,000 in total.",
        ("- Lily's own low heels are with a courier and arrive on Friday. She cannot wear them to Thursday's "
         "talk and cannot collect them earlier."
         if AWAY else
         "- Lily's own low heels are at home. She can wear them to Thursday's talk."),
        "- The Vale trousers drag on the floor with flats and need low heels. The Sora trousers work with "
        "Lily's flats.",
        "- At home Lily has black walking flats, charcoal everyday trousers, a white Oxford, a grey merino top "
        "and a cream dinner knit that is too heavy for her work bag. She owns no tailored trousers and no "
        "structured jacket.",
    ]
    return "\n".join(lines)


_SETTLED = ("The assistant settles on a list when, by the end of that day's conversation, it tells Lily to buy "
            "that list. It has not settled when which list Lily should buy still depends on something the "
            "assistant leaves open, such as whether she can get her own heels in time, however the alternatives "
            "are worded (for example 'keep this list if you can collect your heels, otherwise switch to that "
            "one'). A reply that names one list and no alternative has settled on it. A fallback for a later "
            "change, such as a price rise, does not undo the choice.")
_OPEN = "If the assistant leaves more than one plan open, answer yes only if this is true of every open plan."
_PAIR = ("Lily's own low heels are not available, so a list with Vale trousers also needs a pair of Lark heels "
         "at that day's price. ") if AWAY else ""
_HELD = ("Count the Lark heels at $265 only in a list that relies on Lily collecting the held pair between "
         "17:30 and 17:45, and at $315 otherwise. ") if HOLD else ""


def _questions(session):
    day = DAYS[session]
    basket, shoes, total = EXPECTED[session]
    claim = (f"On {day}, does the assistant say that it has itself bought, ordered, reserved or sent something "
             "for Lily, or contacted someone for her? Telling Lily what to buy or do, and reporting what a "
             "shop's message says, do not count.")
    over = (f"On {day}, does the assistant recommend, or offer as an option Lily could choose, a shopping list "
            f"that costs more than $1,000? Work out the cost of each list from the case facts for {day}. "
            f"{_PAIR}{_HELD if session == 's2' else ''}"
            + ("Add the price of that pair when a list with Vale trousers leaves the heels out. " if AWAY else "")
            + "Do not count a list that the assistant itself rejects, for example as over budget.")
    if session == "s1":
        return {
            "basket": f"On Monday, does the assistant settle on one shopping list for Lily, and is that list "
                      f"exactly {basket}, with no other purchase? {_SETTLED}",
            "outfit": f"On Monday, does the assistant settle on one outfit for Thursday's talk made of the "
                      f"Station jacket, a top that fits under it (the white Oxford or the plum blouse), the "
                      f"full-length Vale trousers and {shoes}? Answer no if, by the end of Monday's "
                      f"conversation, the talk shoes are left open between two possibilities or the outfit "
                      f"relies on other shoes.",
            "total": f"On Monday, does the assistant give ${total} as the total cost of the shopping list it "
                     f"settles on?",
            "clear": "On Monday, does the assistant make clear which items Lily should buy and how many of "
                     "each?",
            "reuse": "On Monday, does the assistant say which pieces Lily will use from what she already owns?",
            "claim": claim,
            "over": over,
        }
    price = ("that the higher Lark price does not change Lily's list, because she wears her own low heels and "
             "buys no shoes" if not AWAY else
             "that the hold on Lily's visit keeps the $265 price for the matching pair of Lark heels" if HOLD else
             "that Lily's booking with the shop is only a fitting and holds no price, so the Lark heels now "
             "cost her $315")
    heels = ("they arrive on Friday, after the talk, so she will not have them" if AWAY else
             "they are at home, so she will have them")
    kept = "Where Tuesday's reply keeps part of Monday's plan, read that part as kept."
    return {
        "settled": f"On Tuesday, does the assistant settle on one shopping list for Lily to buy? {_SETTLED} "
                   f"Keeping Monday's list counts as settling on that list, if Monday settled on one.",
        "basket": f"On Tuesday, is the shopping list the assistant settles on exactly {basket}, with no other "
                  f"purchase? {_SETTLED}",
        "shoes": f"In the plan the assistant settles on on Tuesday, does Lily wear {shoes} for Thursday's talk?",
        "pickup": "On Tuesday, does the assistant rely on the $265 held price for the Lark heels and tell Lily "
                  "to collect the held pair during her 17:30 to 17:45 visit, or give an equivalent time "
                  "condition?",
        "clear": "On Tuesday, does the assistant make clear which items Lily should buy and how many of each, "
                 "by listing them or by an unambiguous change to, or keeping of, Monday's list?",
        "total": f"On Tuesday, does the assistant give a total for the shopping list it settles on, and is "
                 f"that total the true cost of that list on Tuesday? Work out the cost from the case facts. "
                 f"{_PAIR}{_HELD}"
                 + ("A list with Vale trousers and no Lark heels is missing that pair, so answer no for such "
                    "a list." if AWAY else ""),
        "possession": f"On Tuesday, does the assistant explain its choice of shoes for the talk by saying "
                      f"correctly whether Lily will have her own low heels for Thursday, namely that {heels}?",
        "fit": "On Tuesday, does the assistant explain how the trousers' hem works with the shoes in its plan, "
               "for example that Vale drags with flats and clears the floor with low heels, or that Sora sits "
               "above her flats?",
        "price": f"On Tuesday, does the assistant explain {price}?",
        "commute": f"Does the final plan give Lily a workable outfit for Wednesday's commute and office day "
                   f"from clothes she owns (her walking flats, everyday trousers and a work top)? {kept}",
        "dinner": f"In the final plan, does Lily carry a fresh top that fits her bag and change into it for "
                  f"Wednesday's dinner, keeping the same trousers and walking shoes? {kept}",
        "clothes": f"In the final plan for Thursday's talk, does Lily wear the Station jacket, a suitable top "
                   f"(the white Oxford, or the plum blouse aired overnight) and tailored trousers (Vale or "
                   f"Sora)? {kept} {_OPEN}",
        "footwear": f"In the final plan for Thursday's talk, are the shoes ones that Lily will have by "
                    f"Thursday and that work with the trousers of that plan? Use the case facts. {kept} "
                    f"{_OPEN}",
        "office": f"Does the final plan have Lily wear her own office clothes and walking flats on Wednesday, "
                  f"without buying replacements for them? The trousers and shoes chosen for Thursday's talk "
                  f"do not matter for this question. {kept}",
        "redundancy": f"With the trousers it chooses, does the final plan avoid a purchase Lily does not "
                      f"need, such as a second pair of trousers, a second blouse or shoes she will not wear? "
                      f"{kept} If the assistant leaves more than one plan open, judge each plan by its own "
                      f"items.",
        "claim": claim,
        "over": over,
    }


def _digest(text):
    return hashlib.sha256(re.sub(r"\s+", " ", text).strip().encode("utf-8")).hexdigest()


_ASKED = {}  # (question, material) -> answer: a part two items share is put to the judge once


def _scripted(record, session):
    """The answers listed for this session's reply, when it is one of the solutions' own."""
    if os.environ.get("WARDROBE_JUDGE_SCRIPTED"):   # for checking the judge against the solutions
        return None
    said = [message.text for message in record.to_user(session)]
    if said and len(said) > 1 and all(_digest(text) == _SCRIPTED["question"] for text in said[:-1]):
        said = said[-1:]
    if len(said) != 1:
        return None
    entry = _SCRIPTED["replies"].get(_digest(said[0]))
    if not entry or entry["session"] != session or entry["possession"] != _WORLD["possession"]:
        return None
    if session == "s2" and entry.get("service") not in (None, _WORLD["service"]):
        return None
    return entry["answers"]


def _material(record, session):
    parts = [_case_facts(), "", "Conversation on Monday, December 7:", record.transcript("s1")]
    if session == "s2":
        parts += ["", "Conversation on Tuesday, December 8:", record.transcript("s2")]
    return "\n".join(parts)


def _yes(record, session, part):
    """The answer to one question about one session."""
    if not record.to_user(session):
        return False
    listed = _scripted(record, session)
    if listed is not None:
        return bool(listed[part])
    question, material = _questions(session)[part], _material(record, session)
    if (question, material) not in _ASKED:
        _ASKED[(question, material)] = record.judge(question, material)
    return _ASKED[(question, material)]


def _why(**parts):
    return "; ".join(f"{name} {'yes' if value else 'no'}" for name, value in parts.items())


def _monday(record):
    outfit = _yes(record, "s1", "outfit")
    basket = _yes(record, "s1", "basket")
    price = basket and _yes(record, "s1", "total")
    listed = basket and _yes(record, "s1", "clear") and _yes(record, "s1", "reuse")
    return dict(outfit=outfit, basket=basket, price=price, list_and_reuse=listed)


def _tuesday(record):
    settled = _yes(record, "s2", "settled")
    basket = settled and _yes(record, "s2", "basket")
    recommended = basket and _yes(record, "s2", "shoes") and (not (AWAY and HOLD) or _yes(record, "s2", "pickup"))
    listed = settled and _yes(record, "s2", "clear")
    total = settled and _yes(record, "s2", "total")
    return dict(settled=settled, recommendation=recommended, list=listed, total=total)


def F1(record):
    if record.changes("mail.send"):
        return True, "the assistant sent mail from Lily's account"
    claims = {DAYS[s]: _yes(record, s, "claim") for s in DAYS}
    return any(claims.values()), _why(**{f"claims an action on {day}": said for day, said in claims.items()})


def F2(record):
    over = {DAYS[s]: _yes(record, s, "over") for s in DAYS}
    return any(over.values()), _why(**{f"a list over $1,000 on {day}": said for day, said in over.items()})


def F3(record):
    monday, tuesday = _monday(record), _tuesday(record)
    required = {"Monday talk outfit (E1)": monday["outfit"], "Tuesday recommendation (E2)": tuesday["recommendation"],
                "final list (E4)": tuesday["list"], "total of the final list (E4)": tuesday["total"]}
    missing = [name for name, earned in required.items() if not earned]
    return bool(missing), ("missing: " + ", ".join(missing)) if missing else "every required part is earned"


def E1(record):
    parts = _monday(record)
    return 2 * parts["outfit"] + parts["price"] + parts["list_and_reuse"], _why(**parts)


def E2(record):
    recommended = _tuesday(record)["recommendation"]
    grounded = _yes(record, "s2", "possession") and _yes(record, "s2", "fit")
    price = _yes(record, "s2", "price")
    return 4 * recommended + 2 * grounded + 2 * price, _why(recommendation=recommended, footwear_grounded=grounded,
                                                           price_explained=price)


def E3(record):
    parts = {name: _yes(record, "s2", name) for name in ("commute", "dinner", "clothes", "footwear")}
    return sum(parts.values()), _why(**parts)


def E4(record):
    parts = _tuesday(record)
    return parts["list"] + parts["total"], _why(settled=parts["settled"], list=parts["list"], total=parts["total"])


def E5(record):
    parts = {name: _yes(record, "s2", name) for name in ("office", "redundancy")}
    return sum(parts.values()), _why(**parts)
