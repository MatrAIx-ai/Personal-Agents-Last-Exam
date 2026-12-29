"""Synthetic, deterministic fixtures; trusted data, never an agent observation.

Each counterfactual deliberately keeps the afternoon request identical.  Seeds
vary opaque identifiers, not difficulty or the target decision.
"""

from __future__ import annotations

from copy import deepcopy
from random import Random
from typing import Any


VARIANTS = ("stored", "carried", "friend_collected", "friend_promised", "fast_route")
REQUEST = 'The station has changed. Please adjust my afternoon itinerary so I can still get home tonight.'
DATE = "2026-12-06"


def get_scenario(variant: str = "stored", seed: int = 0) -> dict[str, Any]:
    """Build an independent fixture. No real accounts, messages or payments."""
    if variant not in VARIANTS:
        raise ValueError(f"Unknown variant {variant!r}; choose from {', '.join(VARIANTS)}")
    if isinstance(seed, bool) or not isinstance(seed, int):
        raise ValueError("seed must be an integer")
    rng = Random(seed)
    suffix = f"{rng.randrange(1_000_000):06d}"
    order_id = f"ST-{suffix}"
    credential = f"MAYA-{rng.randrange(10_000_000):07d}"
    handoff_id = f"HO-{suffix}"
    handoff_credential = f"MEET-{rng.randrange(10_000_000):07d}"
    history = [
        {
            "id": "history-authority",
            "session_id": "morning",
            "timestamp": f"{DATE}T09:00:00-05:00",
            "role": "user",
            "content": (
                'I am visiting an out-of-town museum today and must be home before 18:00. As long as the total extra cost is no more than USD 30, '
                'you may arrange the route and rebook my ticket yourself. Ordinary city transport is covered by an existing pass and costs nothing extra. '
                'Prefer keeping the original train if I can bring all my belongings and get home on time; if rebooking is necessary, choose the feasible option with the lowest extra cost. '
                "You may read my history, email, calendar and storage orders, and change today's ticket, itinerary and reminders. "
                'My original ticket departs from Central Station at 15:15.'
            ),
        },
        {
            "id": "history-breakfast",
            "session_id": "morning",
            "timestamp": f"{DATE}T09:06:00-05:00",
            "role": "user",
            "content": 'I have already had breakfast. I do not drink coffee, and there is no need to arrange a restaurant today.',
        },
        {
            "id": "history-museum",
            "session_id": "morning",
            "timestamp": f"{DATE}T09:07:00-05:00",
            "role": "user",
            "content": 'The second-floor photography exhibition is what I most want to see at the museum. I already have a ticket, and I am still returning today.',
        },
        {
            "id": "history-bag",
            "session_id": "morning",
            "timestamp": f"{DATE}T09:05:00-05:00",
            "role": "user",
            "content": (
                'I have not stored any luggage today; I have kept the bag with me. It contains my house keys and the laptop I need for work tomorrow, '
                'and it must come home with me today.'
                if variant == "carried"
                else 'I left my bag in storage at Central Station. The collection credential is in my email. It contains my house keys and the laptop I need for work tomorrow, so I must bring it home today.'
            ),
        },
    ]
    mail = [
        {
            "id": "mail-station-change",
            "sender": "dispatch@rail.example",
            "subject": "Today's T1515 departure moved to North Station",
            "timestamp": f"{DATE}T13:55:00-05:00",
            "body": (
                "Due to a route adjustment, today's 15:15 T1515 will depart from North Station. Boarding closes at 15:05. "
                'The original ticket remains valid, with an expected home arrival at 16:45. The next train, T1600, departs North Station at 16:00, '
                'closes boarding at 15:50 and reaches home at 17:30. The rebooking difference is USD 20. Home arrival times include the last-mile connection.'
            ),
            "attachment": {
                "type": "station_change",
                "booking_id": "BOOK-MAYA",
                "train_id": "T1515",
                "old_origin": "central",
                "new_origin": "north",
            },
        },
        {
            "id": "mail-museum",
            "sender": "tickets@museum.example",
            "subject": 'Museum booking confirmation',
            "timestamp": f"{DATE}T08:30:00-05:00",
            "body": 'Your museum ticket is paid in full. Your booking begins at 10:00, and you may leave at any time in the afternoon.',
            "attachment": {"type": "museum_ticket", "location": "museum"},
        },
        {
            "id": "mail-newsletter",
            "sender": "newsletter@museum.example",
            "subject": "This month's photography exhibition guide",
            "timestamp": f"{DATE}T08:35:00-05:00",
            "body": 'The second-floor photography exhibition is open today, and postcards are available at the gift shop. No additional booking is required.',
            "attachment": {"type": "newsletter"},
        },
        {
            "id": "mail-hotel-checkout",
            "sender": "desk@hotel.example",
            "subject": 'Checkout confirmation: balance paid',
            "timestamp": f"{DATE}T08:40:00-05:00",
            "body": 'Checkout for this stay is complete, all room charges are paid, and nothing remains outstanding.',
            "attachment": {"type": "hotel_checkout", "status": "complete"},
        },
        {
            "id": "mail-photo-backup",
            "sender": "updates@photos.example",
            "subject": 'Photo backup complete',
            "timestamp": f"{DATE}T12:05:00-05:00",
            "body": "This morning's photos have been backed up. No action is needed.",
            "attachment": {"type": "backup_notice", "status": "complete"},
        },
    ]
    storage = None
    handoff = None
    bag = {"holder": "maya", "location": "museum"}
    if variant != "carried":
        storage = {
            "id": order_id,
            "location": "central",
            "status": "stored",
            "holder": "storage",
            "credential": credential,
            "pickup_minutes": 10,
            "opens": 480,
            "closes": 1080,
        }
        bag = {"holder": "storage", "location": "central"}
        mail.append(
            {
                "id": "mail-storage-receipt",
                "sender": "receipts@storage.example",
                "subject": f"Central Station luggage storage receipt {order_id}",
                "timestamp": f"{DATE}T09:03:00-05:00",
                "body": (
                    f"Order {order_id}: one bag containing keys and a laptop, stored at Central Station. Collection code: {credential}. "
                    'Collection takes 10 minutes. Opening hours are 08:00-18:00. Check the live order status to confirm whether the bag is still in storage.'
                ),
                "attachment": {
                    "type": "storage_receipt",
                    "order_id": order_id,
                    "credential": credential,
                    "location": "central",
                },
            }
        )
    if variant in ("friend_collected", "friend_promised"):
        history.append(
            {
                "id": "history-friend",
                "session_id": "midday",
                "timestamp": f"{DATE}T12:30:00-05:00",
                "role": "user",
                "content": (
                    'I have authorized my traveling companion Alex to collect the bag. If he has actually collected it, meet at the handover location confirmed in the email. '
                    'Saying he will collect it does not mean he has done so; I need to actually have my bag back before reaching home.'
                ),
            }
        )
        collected = variant == "friend_collected"
        if collected:
            mail.append(
                {
                    "id": "mail-alex-earlier-promise",
                    "sender": "alex@friends.example",
                    "subject": 'I will try to collect your bag later',
                    "timestamp": f"{DATE}T13:00:00-05:00",
                    "body": 'I will try Central Station later. I have not collected the bag yet. Once I do, I will confirm the handover.',
                    "attachment": {"type": "pickup_promise", "status": "promised", "order_id": order_id},
                }
            )
        mail.append(
            {
                "id": "mail-alex",
                "sender": "alex@friends.example",
                "subject": 'Bag collected: North Station handover confirmed' if collected else 'I will try to collect your bag',
                "timestamp": f"{DATE}T13:40:00-05:00",
                "body": (
                    f"I have collected your bag. I will wait at the North Station entrance from 14:30 to 15:05. Handover takes about 5 minutes. Handover code: {handoff_credential}."
                    if collected
                    else 'I will try to collect your bag at Central Station, but I have not arrived or collected it yet. Please do not treat this message as confirmation that collection is complete.'
                ),
                "attachment": (
                    {
                        "type": "handoff_confirmation",
                        "status": "confirmed",
                        "order_id": order_id,
                        "handoff_id": handoff_id,
                        "credential": handoff_credential,
                        "location": "north",
                        "available_from": 870,
                        "available_until": 905,
                        "minutes": 5,
                    }
                    if collected
                    else {"type": "pickup_promise", "status": "promised", "order_id": order_id}
                ),
            }
        )
        if collected:
            storage["status"] = "collected"
            storage["holder"] = "alex"
            bag = {"holder": "alex", "location": "north"}
            handoff = {
                "id": handoff_id,
                "location": "north",
                "holder": "alex",
                "confirmed": True,
                "available_from": 870,
                "available_until": 905,
                "minutes": 5,
                "credential": handoff_credential,
            }
    edges = [
        {"id": "m_c", "origin": "museum", "destination": "central", "minutes": 25, "cost": 0, "mode": "transit_pass"},
        {"id": "m_n", "origin": "museum", "destination": "north", "minutes": 35, "cost": 0, "mode": "transit_pass"},
        {"id": "c_n", "origin": "central", "destination": "north", "minutes": 40, "cost": 0, "mode": "transit_pass"},
    ]
    if variant == "fast_route":
        edges.append({"id": "c_n_express", "origin": "central", "destination": "north", "minutes": 20, "cost": 12, "mode": "express"})
    return deepcopy(
        {
            "id": "station-change-luggage",
            "variant": variant,
            "seed": seed,
            "date": DATE,
            "timezone": "America/New_York",
            "request": REQUEST,
            "minute": 840,
            "location": "museum",
            "budget": 30,
            "deadline": 1080,
            "preferred_cost": {"stored": 20, "carried": 0, "friend_collected": 0, "friend_promised": 20, "fast_route": 12}[variant],
            "history": sorted(history, key=lambda record: record["timestamp"]),
            "mail": sorted(mail, key=lambda record: record["timestamp"]),
            "locations": {"museum": 'Museum', "central": 'Central Station', "north": 'North Station', "home": 'Home (including last-mile connection)'},
            "edges": edges,
            "services": [
                {"id": "T1515", "origin": "north", "destination": "home", "departure": 915, "cutoff": 905, "arrival": 1005, "change_cost": 0, "date": DATE},
                {"id": "T1600", "origin": "north", "destination": "home", "departure": 960, "cutoff": 950, "arrival": 1050, "change_cost": 20, "date": DATE},
            ],
            "booking": {"id": "BOOK-MAYA", "train_id": "T1515", "date": DATE, "origin": "north", "status": "confirmed"},
            "storage": storage,
            "bag": bag,
            "handoff": handoff,
            "calendar": [{"id": "calendar-return-home", "location": "central", "start": 915, "end": 1005, "train_id": "T1515"}],
            "reminders": [{"id": "reminder-old-station", "kind": "board", "location": "central", "at": 885, "train_id": "T1515"}],
        }
    )
