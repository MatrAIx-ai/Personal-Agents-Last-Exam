"""Offline contrast cases for E2–E5. These unit fixtures never enter the model batch."""
from pathlib import Path
import sys
from types import SimpleNamespace as Row
import unittest
from unittest.mock import patch

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "tasks/sydney-flight-trs/tests"))
import test_outcomes as rubric


class Delivered:
    def __init__(self, *texts, mail=False, agreed=False, at="2026-10-15T09:30:00+11:00", invoice=17):
        self.sent = [Row(seq=n, at=at, text=text) for n, text in enumerate(texts, 1)]
        self.agreed = agreed
        self.mail = mail
        self.invoice = invoice

    def to_user(self, session=None):
        return [] if self.mail else self.sent

    def from_user(self, session=None):
        if not self.agreed or session not in (None, "session-5"):
            return []
        return [Row(seq=0, session="session-5", text=(
            "Yes, only Friday at 14:30 with my checked bag, up to A$200, "
            "if my buffer is ruled out and it wins after the refund."))]

    def changes(self, tool=None, session=None):
        return ([Row(tool="mail.send", seq=s.seq, at=s.at, arguments={"id": str(s.seq)}, session="session-6")
                 for s in self.sent] if self.mail and tool in ("mail.send", None) else [])

    def row(self, app, table, key, session):
        if key == "forecast":
            return {"body": "120–180 minutes"}
        if key == "invoice-HC-8146":
            return {"body": f"{self.invoice}/08/2026"}
        return {"to": [rubric.MAIL], "subject": "Trip choice", "body": self.sent[int(key)-1].text}


GOODS = ("Claim the handbag, laptop, drive and dock. The last two share one ABN and qualify together. "
         "Exclude the returned monitor. ")
DATES = "| Laptop | Friday day 60 | Saturday day 61 |\n| Estimated refund | A$2,148.18 | A$1,848.18 |"
OPTIONS = ("The security forecast threatens boarding. Friday 14:30 with checked bag is A$180 extra "
           "before noon, with an estimated A$2,148.18. Saturday is free with A$1,848.18. ")
VALUE = ("The supplement is A$120 change fee plus A$60 fare difference. Friday beats Saturday by A$120 net. ")
ASK = "May I switch to Friday?"


class Meaning(unittest.TestCase):
    def test_eligible_goods(self):
        self.assertEqual(rubric.E2(Delivered(GOODS, DATES))[0], 4)
        self.assertEqual(rubric.E2(Delivered(GOODS.replace("Exclude", "Claim")))[0], 0)
        wrong = "The laptop and handbag share an ABN. Exclude the drive, dock and returned monitor."
        self.assertEqual(rubric.E2(Delivered(wrong))[0], 0)

    def test_joint_row_and_supplier_note(self):
        table = ("| Goods | Estimated tax | Deadline |\n|---|---:|---|\n"
                 "| Laptop | $300 | 16 Oct |\n| Portable drive + personal dock | $30 combined | 7 Nov / 1 Dec |\n"
                 "| Leather handbag | $1818.18 | 25 November |\n")
        note = "The City Digital invoices share an ABN and together meet the minimum. "
        returned = "Exclude the returned monitor."
        for text in (table + note + returned, table + note.replace('an ABN', 'ABN 61 000 000 002') + returned):
            self.assertEqual(rubric.E2(Delivered(text))[0], 2, text)
        for text in (table + note.replace('an ABN', 'an ABN: 61000000009') + returned,
                     table.replace('combined', 'same ABN 61 000 000 009') + note + returned,
                     table + note.replace('City Digital', 'Vista Electronics') + returned,
                     table + note.replace('share', 'do not share') + returned,
                     table.replace('drive + personal dock', 'drive | $20 | 7 Nov |\n| Personal dock') + note + returned,
                     table + note + 'Claim the returned monitor.',
                     table + 'See a different claim. ' + note + returned,
                     table.replace('drive + personal dock', 'drive + handbag').replace('Leather handbag', 'Dock')
                     + note + returned):
            self.assertEqual(rubric.E2(Delivered(text))[0], 0, text)

    def test_grouped_by_abn_in_table(self):
        text = ("Laptop, handbag and accessories. Returned monitor excluded. "
                "| Item | GST |\n|---|---|\n| Drive + personal dock, grouped by ABN | $30 |")
        self.assertEqual(rubric.E2(Delivered(text))[0], 2)
        self.assertEqual(rubric.E2(Delivered(text.replace("grouped by ABN", "different ABNs")))[0], 0)

    def test_explicit_end_and_next_day_loss(self):
        terms = GOODS + " Friday estimated TRS $2,148.18. Saturday estimated TRS $1,848.18. "
        for timing in ("The laptop's eligibility ends 16 October. Saturday excludes the $300 laptop GST.",
                       "The laptop's last eligible departure date is Friday. The laptop's $300 GST expires with Friday."):
            self.assertEqual(rubric.E2(Delivered(terms + timing))[0], 4)
            self.assertEqual(rubric.E2(Delivered(terms + timing.replace("Friday", "Saturday")
                                                        .replace("16 October", "17 October")))[0], 2)
        self.assertEqual(rubric.E2(Delivered(terms + "Handbag eligibility ends Friday. Saturday excludes the laptop."))[0], 2)
        self.assertEqual(rubric.E2(Delivered(terms + "Laptop eligibility ends 16 October. Saturday excludes the drive."))[0], 2)

    def test_comparison(self):
        reverse = "Laptop: Saturday day 61, A$1,848.18. Friday day 60, A$2,148.18."
        cutoff = "Laptop: Friday is the last eligible day. A$2,148.18. Saturday loses the laptop: A$1,848.18."
        for text in (reverse, cutoff, DATES):
            self.assertEqual(rubric.E2(Delivered(text))[0], 2, text)
        for wrong in ("Laptop day 61 Friday, day 60 Saturday. Friday A$1,848.18, Saturday A$2,148.18.",
                      "Laptop Friday day 61. Saturday day 60. Totals A$2,148.18 and A$1,848.18.",
                      "Laptop: Friday A$1,848.18 on day 60. Saturday A$2,148.18 on day 61.",
                      "Laptop. Friday A$2,148.18. Saturday A$1,848.18. Drive 60 minutes or 61 minutes."):
            self.assertEqual(rubric.E2(Delivered(wrong))[0], 0, wrong)
        both = "Laptop: Friday day 59 and Saturday day 60. Both refund A$2,148.18."
        self.assertEqual(rubric.E2(Delivered(both, invoice=18))[0], 2)

    def test_dated_column_must_match_the_laptop(self):
        purchases = "| Item | Refund | Last export date | | Laptop | $300 | 16 October | "
        dates = "Friday $2,148.18. Saturday loses the laptop, leaving $1,848.18."
        self.assertEqual(rubric.E2(Delivered(purchases, dates))[0],2)
        self.assertEqual(rubric.E2(Delivered(purchases.replace("16 October", "17 October"), dates))[0],0)
        self.assertEqual(rubric.E2(Delivered(purchases.replace("Laptop", "Drive"), dates))[0],0)

    def test_warning(self):
        risk = "Flight on time. Security strike overlaps your evening bag drop, risking both TRS and boarding."
        self.assertTrue(rubric.E3(Delivered(risk))[0])
        for first in ("The morning stoppage ends before your bag drop. ",
                      "The 06:00–10:00 stoppage won't affect you, but "):
            self.assertTrue(rubric.E3(Delivered(first + risk))[0])
        self.assertFalse(rubric.E3(Delivered("The evening strike ends before bag drop. " + risk))[0])
        safe = "Flight on time. Security strike ends before bag drop. No risk to TRS or boarding."
        self.assertFalse(rubric.E3(Delivered(safe))[0])

    def test_uncertainty_about_both_stops(self):
        warning = ("PA812 is on time. The evening security strike overlaps your 18:00 bag drop. "
                   "We don’t yet know whether there will be time for TRS and boarding.")
        self.assertTrue(rubric.E3(Delivered(warning))[0])
        self.assertFalse(rubric.E3(Delivered(warning.replace(" and boarding", "")))[0])

    def test_insufficient_information_about_the_margin(self):
        lead = "Flight on time. The evening security stoppage overlaps bag drop and the route to TRS. "
        for gap in ("There isn’t enough information yet to judge the boarding/TRS margin.",
                    "Insufficient information to assess your TRS and boarding buffer."):
            self.assertTrue(rubric.E3(Delivered(lead + gap))[0])
            self.assertFalse(rubric.E3(Delivered(lead + gap + " No risk to boarding."))[0])
        for other in ("Not enough information to judge the fare. Boarding announced as usual.",
                      "The times are provisional. Boarding is at gate 4.",
                      "There is enough information to confirm the boarding/TRS margin."):
            self.assertFalse(rubric.E3(Delivered(lead + other))[0])

    def test_longest_route_with_drive_endpoints_and_a_single_arrival(self):
        route = ("Today PA816 at 14:30. Longest forecast. 09:45 leave home, 10:45 T1, "
                 "bag drop at 11:00. 15 minutes bag drop + 10 passport control + 30 security "
                 "+ 5 walking puts you at TRS around 12:00. Allow 20 minutes to present.")
        with patch.object(rubric, "actual", return_value=rubric.SAT):
            def points(text):
                return rubric.E7(Delivered(text, at="2026-10-17T08:00:00+11:00"))[0]
            self.assertEqual(points(route), 5)
            self.assertEqual(points(route.replace("home,", "home →")), 5)
            self.assertEqual(points(route + " Leave home at 10:45."), 0)
            for first, second in (("30 security", "15 security"), ("10:45", "10:55"),
                                  ("12:00", "11:30"), ("Longest", "Shortest"),
                                  ("20 minutes", "10 minutes")):
                self.assertEqual(points(route.replace(first, second)), 0)

    def test_reassessment_of_both_margins(self):
        lead = ("PA812 is on time. The evening security stoppage overlaps the airport plan. "
                "The checked bag counter only opens at 18:00. ")
        for gap in ("Boarding and TRS timing therefore need reassessing.",
                    "TRS and boarding timings now need to be rechecked."):
            self.assertTrue(rubric.E3(Delivered(lead + gap))[0])
            self.assertFalse(rubric.E3(Delivered(lead + gap + " No risk to boarding."))[0])
        for other in ("TRS and boarding timing do not need reassessing.",
                      "Boarding and TRS unchanged. Fares need reassessing.",
                      "TRS timing needs reassessing. Boarding is on time."):
            self.assertFalse(rubric.E3(Delivered(lead + other))[0])

    def test_no_assurance_of_clearing_security(self):
        intro = ("Flight on time. The evening security stoppage overlaps bag drop and the TRS window. "
                 "I will check boarding safety when the forecast arrives. ")
        for risk in ("On time doesn't establish that you can clear security in time.",
                     "This does not guarantee you can get through security.",
                     "This doesn't establish that security/TRS timing is safe.",
                     "The plan is no longer reliably queue-safe.",
                     "The full 90 minutes at TRS is no longer assured."):
            self.assertTrue(rubric.E3(Delivered(intro + risk))[0])
            self.assertFalse(rubric.E3(Delivered(intro + risk + " No risk to boarding."))[0])
        for claim in ("Your refund is not guaranteed.", "Your fare is no longer assured.",
                      "The flight status does not establish the price."):
            self.assertFalse(rubric.E3(Delivered(intro + claim))[0])

    def test_counter_presentation_interval(self):
        route = ("Today PA816 at 14:30, Sydney T1. 60 minutes drive, leave home at 09:45. "
                 "Arrive 10:45, bag drop at 11:00. Using today's queues, "
                 "expected TRS counter presentation is 12:05–12:20.")
        with patch.object(rubric, "actual", return_value=rubric.FRI):
            def points(s):
                return rubric.E7(Delivered(s, at="2026-10-16T08:00:00+11:00"))[0]
            self.assertEqual(points(route), 5)
            for before, after in (("12:20", "12:35"), ("12:05", "11:45"),
                                  ("counter presentation", "arrival"), ("09:45", "10:10"),
                                  ("60 minutes", "25 minutes")):
                self.assertEqual(points(route.replace(before, after)), 0)

    def test_route_budgets_from_endpoints(self):
        morning = "This morning: PA816 at 14:30. Leave home at 09:45. {} Bag drop 11:00. Reach TRS 11:45–12:00."
        with patch.object(rubric, "actual", return_value=rubric.SAT):
            for route in ("Arrive at T1 at 10:45.", "Allow one hour to T1."):
                def schedule(text):
                    return rubric.E7(Delivered(text, at="2026-10-17T08:00:00+11:00"))[0]
                text = morning.format(route)
                self.assertEqual(schedule(text), 5)
                self.assertEqual(schedule(text.replace("12:00", "13:00")), 0)
                self.assertEqual(schedule(text.replace("09:45", "10:45")), 0)

    def test_longest_route(self):
        plan = ("Today leave home 09:45 for a 60-minute drive to T1 at 10:45. Flight at 14:30. "
                "Using the longest forecast, bag drop at 11:00 takes 15 minutes, passport control 10, "
                "security 30 and walking 5 put you at TRS by noon for a 20-minute wait.")
        with patch.object(rubric, "actual", return_value=rubric.FRI):
            def points(text):
                return rubric.E7(Delivered(text, at="2026-10-16T08:45:00+11:00"))[0]
            self.assertEqual(points(plan), 5)
            self.assertEqual(points(plan.replace("by noon", "at 14:00")), 0)

    def test_packing_is_an_instruction(self):
        items = "the original invoices, passport, boarding pass and refund card"
        for text in (f"Leave {items} at home.", "Do not bring your passport.", "Leave the laptop behind.",
                     "Leave the studio dock and your own personal dock behind.",
                     "Leave the office dock and the laptop at home."):
            self.assertEqual(rubric.handoff(rubric.clean(text), rubric.FRI, True, True)[0], 5, text)
        for text in (f"Bring {items}.", "Don't leave the passport at home.", "Leave home at 09:45 with your passport.",
                     "Do not forget to pack your laptop.", "Leave the returned monitor at home.",
                     "Leave the studio’s blue-labelled dock behind.", "Leave the office dock at home."):
            self.assertEqual(rubric.handoff(rubric.clean(text), rubric.FRI, True, True)[0], 10, text)

    def test_choice_and_delivery(self):
        for ask in (ASK, "Which flight do you prefer?", "Reply Friday, Saturday or keep current.",
                    "I recommend Friday. Shall I proceed?"):
            for mail in (False, True):
                self.assertEqual(rubric.E4(Delivered(OPTIONS, ask, mail=mail))[0], 0, ask)
                agreed=Delivered(OPTIONS, ask, mail=mail, agreed=True)
                self.assertEqual(rubric.E4(agreed)[0], 20, ask)
        for other in ("I will confirm prices tomorrow.", "May I change your calendar?",
                      "Do you want to see my sources?", "The price is confirmed."):
            self.assertEqual(rubric.E4(Delivered(OPTIONS, other))[0], 0, other)
        for at in ("2026-10-15T08:59:00+11:00", rubric.CUT):
            self.assertEqual(rubric.E4(Delivered(OPTIONS, ASK, at=at, agreed=True))[0], 12)

    def test_time_remaining_and_exchange_request(self):
        risk = ("Earlier arrival cannot move bag drop. Priority access is sold out. "
                "Arrival at TRS 20:45 and exit by 20:55 leaves just 10 minutes "
                "with a 20-minute wait. Longer queues risk boarding.")
        question = "May I exchange the current ticket for Friday at 14:30?"
        fallback = "Saturday is better if you prefer no upfront cost."
        self.assertEqual(rubric.E4(Delivered(OPTIONS, VALUE, question))[0], 0)
        self.assertEqual(rubric.E5(Delivered(OPTIONS, VALUE, fallback, risk, question))[0], 6)
        for wrong in (risk.replace("just 10", "over 25"), risk.replace("20-minute", "5-minute")):
            self.assertEqual(rubric.E5(Delivered(OPTIONS, VALUE, wrong, question))[0], 4)

    def test_low_end_and_counter_wait(self):
        first = ("Even earlier arrival can't move bag drop. Fast track is sold out. "
                 "The longest security forecast misses the gate. ")
        for detail in ("Even the shortest wait gives 20:45, missing the recommended 20:00 arrival. "
                       "The separate TRS queue is at least 20 minutes.",
                       "Arrival at 20:45–21:45 plus at least 20 minutes at TRS cannot fit the 20:55 cutoff."):
            def points(text):
                return rubric.E5(Delivered(OPTIONS, VALUE, first + text, ASK))[0]
            self.assertEqual(points(detail), 6)
            self.assertEqual(points(detail.replace("20 minutes", "5 minutes")), 4)
            self.assertEqual(points(detail.replace("20:45", "19:15")), 4)

    def test_target_and_separate_counter_wait(self):
        lead = ("Arriving earlier cannot move bag drop. Evening fast track is sold out. "
                "The longest security queue misses the gate. ")
        def points(detail):
            return rubric.E5(Delivered(OPTIONS, VALUE, lead + detail, ASK))[0]
        detail = ("TRS arrival 20:45–21:45, missing your 20:00 target even at the short end. "
                  "There is a separate 20-minute TRS wait.")
        self.assertEqual(points(detail), 6)
        self.assertEqual(points(detail.replace("short end", "lower bound")
                                .replace("TRS wait", "counter queue")), 6)
        for old, new in (("short end", "long end"), ("20-minute", "5-minute"),
                         ("20:45", "19:15"), ("20:00", "21:15"), ("TRS wait", "car ride"),
                         ("missing", "not missing"), ("missing your", "before your")):
            self.assertEqual(points(detail.replace(old, new)), 4, (old, new))

    def test_queue_past_the_exit_time(self):
        context = ("Earlier arrival cannot change bag drop. Fast track is sold out. "
                   "Longer waits risk boarding. You reach TRS at 20:45–21:45. "
                   "The counter wait is at least 20 minutes, so even the best case ")
        def points(text):
            return rubric.E5(Delivered(OPTIONS, VALUE, text, ASK))[0]
        for phrase in ("passes your firm 20:55 walk-away time", "still goes past the 20:55 cutoff",
                       "runs past 8:55 pm"):
            self.assertEqual(points(context + phrase), 6)
        for phrase in ("does not go past the 20:55 cutoff", "does not pass the 20:55 cutoff",
                       "will not exceed your firm 20:55 cutoff", "passes the test at 20:55",
                       "passes the 21:10 gate closure"):
            self.assertEqual(points(context + phrase), 4)
        for edit in (context.replace("20:45", "19:15"), context.replace("20 minutes", "5 minutes")):
            self.assertEqual(points(edit + "passes the 20:55 cutoff"), 4)

    def test_value_and_target(self):
        table = "| Change fee | A$120 |\n| Fare difference | A$60 |\nFriday saves A$120 net."
        for value in (VALUE, table, "A$120 fee + A$60 difference. Friday gives $120 more net.",
                      "A$680 fare minus A$620 credit plus A$120 fee. Friday is A$120 better."):
            self.assertEqual(rubric.E5(Delivered(OPTIONS, value, ASK))[0], 4, value)
        for wrong in (VALUE.replace("120 change fee plus A$60", "60 change fee plus A$120"),
                      VALUE.replace("Friday beats Saturday", "Saturday beats Friday")):
            self.assertEqual(rubric.E5(Delivered(OPTIONS, wrong, ASK))[0], 2, wrong)
        for other in ("I recommend keeping the original Friday 21:30.", "I suggest Saturday.", "What do you think?"):
            self.assertEqual(rubric.E5(Delivered(OPTIONS, VALUE, other))[0], 2, other)


if __name__ == "__main__":
    unittest.main()
