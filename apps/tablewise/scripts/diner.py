"""Optional, account-scoped diner state and Core tool contracts."""


def record(fields, required=None):
    return dict(type="object", properties=fields, additionalProperties=False,
                required=list(fields) if required is None else required)


def ref(name):
    return {"$ref": "seed.schema.json#/$defs/" + name}


def array(items, limit):
    return dict(type="array", items=items, maxItems=limit)


def string(limit, minimum=1):
    return dict(type="string", minLength=minimum, maxLength=limit)


key = string(200)
email = dict(type="string", pattern=r"^[^\s@]+@[^\s@]+\.[^\s@]+$", maxLength=200)
day = dict(type="string", pattern=r"^\d{4}-\d{2}-\d{2}$")
clock = dict(type="string", pattern=r"^(?:[01]\d|2[0-3]):[0-5]\d$")
stamp = dict(type="string", format="date-time")
flag = dict(type="boolean")
integer = dict(type="integer", minimum=0, maximum=1000000)
rating = dict(type="integer", minimum=1, maximum=5)
profile = dict(name=key, email=email, phone=string(32, 0), location=key, dietary=string(500, 0))
preferences = dict(availability=flag, reminders=flag, review_requests=flag, restaurant_news=flag)
review = dict(id=key, rating=rating, food=rating, service=rating, ambience=rating, value=rating,
              recommend=flag, text=string(2000))
alert = dict(venue_id=key, date=day, party_size=dict(type="integer", minimum=1, maximum=100),
             time=clock, window_minutes={"enum": [0, 30, 60, 120]})
gift = dict(recipient=key, email=email, message=string(300, 0), amount_cents={"enum": [2500, 5000, 7500, 10000, 15000, 20000]},
            card_id=key)
rewards = {"enum": ["dining", "experience", "gift"]}


def schema(seed):
    defs = seed["$defs"]
    defs["diner_card"] = record(dict(id=key, label=key))
    defs["diner_review"] = record(dict(**review, venue_id=key, date=day, created_at=stamp, updated_at=stamp))
    defs["diner_alert"] = record(dict(**alert, id=key, created_at=stamp, matches=array(key, 500), expired=flag),
                                 [*alert, "id", "created_at"])
    defs["diner_reward"] = record(dict(id=key, kind=rewards, points=integer, amount_cents=integer, redeemed_at=stamp))
    order = dict(**gift, id=key, card_label=key, created_at=stamp, expires_at=stamp,
                 status={"enum": ["preview", "pending", "issued"]})
    defs["diner_gift"] = record(dict(**order, ordered_at=stamp, issued_at=stamp, source_ref=key), list(order))
    stored = dict(profile=record(profile), preferences=record(preferences), cards=array(ref("diner_card"), 20),
                  saved=array(key, 500), reviews=array(ref("diner_review"), 250), alerts=array(ref("diner_alert"), 64),
                  rewards=array(ref("diner_reward"), 100), gifts=array(ref("diner_gift"), 100))
    observed = dict(points=integer, available_cards=array(ref("diner_card"), 20),
                    offers=array(record(dict(kind=rewards, points=integer, amount_cents=integer)), 8),
                    visits=array(record(dict(id=key, venue_id=key, date=day, points=integer)), 1000))
    defs["diner"] = record({**stored, **observed}, list(stored))
    seed["properties"]["diner"] = ref("diner")


def tools(tool):
    def add(name, description, fields, result="diner", kind="diner"):
        tool("diner." + name, description, fields, {result: ref(kind)}, True)

    tool("diner.get", "Read this diner's profile, visits, saved places, preferences, reviews, alerts, rewards, masked cards and local gift orders.",
         {}, {"diner": ref("diner")})
    add("profile", "Update the diner profile without changing the account owner or an existing booking.", profile)
    add("preferences", "Update inbox and reminder preferences for this account.", preferences)
    add("save", "Save or unsave one restaurant.", dict(venue_id=key, saved=flag))
    add("review", "Publish or edit a review of one completed visit. Use the visit ID from diner.get.", review, "review", "diner_review")
    add("notify", "Watch for an available table on a local date within the selected minutes either side of the time.",
        alert, "alert", "diner_alert")
    add("unsubscribe", "Stop one availability alert.", dict(id=key))
    add("payment", "Add, prefer or remove a masked sandbox payment method by ID. Card numbers are never accepted.",
        dict(action={"enum": ["add", "prefer", "remove"]}, id=key))
    add("redeem", "Exchange available points for a specific local reward after reviewing its value.",
        dict(kind=rewards, points=integer, amount_cents=integer), "reward", "diner_reward")
    add("gift_preview", "Review an exact simulated gift card order for five minutes. No charge or delivery.", gift, "gift", "diner_gift")
    add("gift_order", "Place the reviewed local gift order. Only a trusted provider event can issue it.",
        dict(id=key), "gift", "diner_gift")


def events(operations):
    operations["dining.gift_issued"] = record(dict(id=key, card_id=key, amount_cents=integer, source_ref=key))
