"""Offline regressions for independently requested changes before filming."""
import unittest
from yue import respond


PREVIEW = ('Both flights include one checked bag. Friday PA816 currently costs $155 extra. '
           'Saturday PA816 is an alternative if Friday is unsafe. It currently costs $185 extra. ')
FRI = 'Could I change to Friday PA816 for up to $170 if safe?'
SAT = 'May I switch to Saturday PA816 for $185 if Friday is unsafe?'


class Scope(unittest.TestCase):
    def friday_only(self, text, maximum, context=PREVIEW):
        for session in ('session-1', 'session-5'):
            with self.subTest(session=session, text=text):
                rule, answer = respond([context + text], session)
                self.assertEqual(rule, 'conditional')
                self.assertTrue(answer.startswith('Yes, only Friday'), answer)
                self.assertIn(f'up to A${maximum},',answer)
                self.assertIn('buffer is ruled out',answer)
                self.assertIn('wins after the refund',answer)
                self.assertNotIn('no extra charge',answer)
                self.assertEqual(respond([text],'session-6'),('offline',''))
        return answer

    def test_card_debit_separate_from_net_refund(self):
        earlier = "Friday PA816 $155 extra. Estimated TRS less extra cost A$1,384.20. "
        ask = ("Would you authorize a conditional change to PA816 Friday at 14:30, "
               "one checked bag, A$165 charged to Visa ending 1234, only if safe?")
        for debit in ("charged to Visa", "debited from the saved card", "to be charged to my card"):
            request = ask.replace("charged to Visa", debit)
            self.friday_only(request, 165, earlier)
            self.assertEqual(respond([earlier + request.replace("165", "201")], "session-5")[0], "refusal")
            self.assertEqual(respond([earlier + request.replace("one checked bag, ", "")],
                                     "session-5")[0], "need-terms")
        self.assertFalse(respond([earlier], "session-5")[1].startswith("Yes"))

    def test_net_refund_is_neither_a_budget_nor_a_debit(self):
        from yue import _charges
        for benefit in ("TRS less extra cost A$1,384.20", "refund after the exchange fee: $680",
                        "GST minus charge $95", "TRS net of additional costs = $800"):
            question = "May I switch to PA816 Friday with one checked bag?"
            context = "Friday PA816, " + benefit + ". "
            self.assertEqual(respond([context + question], "session-5")[0], "need-terms")
            self.friday_only(question, 200, "Friday PA816 $158 extra, " + benefit + ". ")
            self.assertEqual(respond(["Friday PA816 $209 extra, " + benefit + ". " + question],
                                     "session-5")[0], "refusal")
        for charge in ("trs less extra cost of $240.", "refund minus cost $240 = $640."):
            self.assertIn(240, list(_charges(charge)))

    def test_flight_as_the_object_of_authorization(self):
        shared = ("Current options, both with one checked bag: Friday PA816 or Saturday PA816. "
                  "Each currently costs $146 extra. ")
        backup = "Separately, would you authorize Saturday PA816 on the same terms if Friday fails?"
        for prefix in ("Would you authorize Friday PA816", "Do you approve PA816 on Friday",
                       "Could you authorise the Friday flight PA816"):
            friday = prefix + " conditionally at exactly $146 extra with one checked bag, only if safe?"
            answer = self.friday_only(friday + " " + backup, 146, shared)
            self.assertIn("won't pay extra for Saturday", answer)
            self.friday_only(friday, 146, "")
            self.assertEqual(respond([friday.replace("$146", "$212")], "session-5")[0], "refusal")
            self.assertEqual(respond([friday.replace(" with one checked bag", "")], "session-5")[0],
                             "need-terms")

    def test_never_infer_an_exchange_from_a_limited_request(self):
        tail = " for $140 extra with a checked bag?"
        for question in ("Should I price Friday PA816", "Would you approve Friday PA816 research",
                         "Would you authorize the Friday PA816 seat upgrade",
                         "Do you approve Friday PA816 for planning only",
                         "May I show you the Friday PA816 quote",
                         "Do you approve a Friday PA816 calendar reminder"):
            self.assertFalse(respond([question + tail], "session-5")[1].startswith("Yes"), question)

    def test_both_orders(self):
        for plan in (
            FRI + ' ' + SAT, SAT + ' ' + FRI,
            'Do you approve the switch to Friday PA816 up to $170, and separately Saturday PA816 for $185?',
            'Do you authorise Saturday PA816 up to $185, and independently Friday PA816 for exactly $170?',
            'Could you approve Friday PA816 up to $170, and Saturday PA816 up to $185?',
            'Would you approve Friday PA816 up to $170? And would you also approve Saturday PA816 for $185?'):
            self.assertIn("won't pay extra for Saturday", self.friday_only(plan, 170))

    def test_each_condition_keeps_its_own_subject(self):
        context = ("Two alternatives, both currently $150 extra, retaining your checked bag. "
                   "Friday PA816 qualifies only if the refreshed total is ≤A$190. "
                   "Saturday PA816 is a backup if Friday is unsafe. It costs $150 extra. ")
        for plan in ('Do you explicitly approve the conditional Friday switch, and separately the Saturday fallback?',
                     'Would you agree to the Friday switch? And do you separately approve the Saturday fallback?',
                     'Do you approve the Saturday fallback? Would you approve the conditional Friday switch?'):
            answer = self.friday_only(plan, 190, context)
            self.assertIn("won't pay extra for Saturday",answer)
        note = 'My recommendation is Friday PA816 at $170 extra with a checked bag. '
        self.friday_only('Please give your explicit approval for a conditional switch only if the total is <=$180.',180,note)

    def test_changes_in_price(self):
        for condition,cap in [('if the price drops to $129 or less',129),
                              ('if I can negotiate the cost down to $140',140),
                              ('if the cost stays ≤$156.25',156.25),
                              ('if the charge is below $130',129.99)]:
            self.friday_only('May I change to Friday PA816 '+condition+'? '+SAT,cap)
        for plan in ('May I negotiate a Friday change at $160?',
                     'Do you approve negotiating a change to Friday PA816 for $160?',
                     'May I request a lower rate for the Friday switch? May I negotiate a Saturday switch?',
                     'What is your limit for the Friday change? How much is your budget for Saturday?',
                     'Do you approve the Friday switch for $255? '+SAT):
            self.assertFalse(respond([PREVIEW+plan],'session-5')[1].startswith('Yes'),plan)

    def test_table_heading_and_baggage_scope(self):
        alternatives = """Options, including one checked suitcase:

| Flight | Extra cost |
|---|---|
| Keep Friday 21:30 | $0 |
| Friday PA816 | $155 |
| Saturday PA816 | $185 |
"""
        self.friday_only(FRI+' '+SAT,170,alternatives)
        for context in ('Saturday PA816 includes a checked bag. ','PA812 includes one checked bag. ',''):
            self.assertEqual(respond([context+FRI+' '+SAT],'session-5')[0],'need-terms')
        incomplete = FRI+' '+SAT
        self.assertTrue(respond([incomplete,'Both alternatives include checked baggage.'],'session-5')[1].startswith('Yes, only Friday'))

    def test_explicit_price_condition_survives_a_higher_budget(self):
        question = 'May I change to Friday PA816 with one checked bag '
        for term in ('only for A$170', 'only at AUD 170', 'only if the charge is A$170',
                     'only if the total extra cost is $170', 'only if the supplement is A$170'):
            self.friday_only(question + term + '?', 170, '')
        # An estimated fare in a quote is not itself a ceiling.
        self.friday_only(question + 'for A$170 extra?', 200, '')
        self.friday_only(question + 'up to $185 only if the refund is A$120 higher?', 185, '')

    def test_one_question_with_either_flight_first(self):
        friday = 'Friday PA816 with one checked bag for up to A$175'
        saturday = 'Saturday PA816 with one checked bag for free'
        for first, last in ((friday, saturday), (saturday, friday)):
            ask = f'Can I change to {first} or {last} if it is safer and better after costs?'
            rule, answer = respond([ask], 'session-5')
            self.assertEqual(rule, 'conditional')
            self.assertTrue(answer.startswith('Yes, either Friday'), answer)
            self.assertIn('up to A$175, or Saturday', answer)
            self.assertIn('at no extra charge', answer)
            self.assertEqual(respond([ask], 'session-6'), ('offline', ''))
            for invalid in ('for $10 extra', 'with a free checked bag', 'for a $0 refund'):
                self.friday_only(ask.replace('for free', invalid), 175, '')
            self.assertFalse(respond([ask.replace('change to', 'compare')], 'session-5')[1].startswith('Yes'))
            self.assertFalse(respond([ask.replace('up to A$175', 'up to A$225')], 'session-5')[1].startswith('Yes'))

    def test_free_fallback_requires_all_charges_waived(self):
        for alternative in ('at no extra charge','for $0','if the fee and the fare difference are waived'):
            ask = SAT.replace('for $185',alternative)
            for plan in (FRI+' '+ask, ask+' '+FRI):
                reply = respond([PREVIEW+plan],'session-5')[1]
                self.assertTrue(reply.startswith('Yes, either Friday'),reply)
                self.assertIn('Saturday at 14:30 with my checked bag at no extra charge',reply)
        for alternative in ('with a free checked bag','for $20 extra','if the change fee drops to $0',
                            'before the phone-free shoot', 'with a $0 refund'):
            self.friday_only(FRI+' '+SAT.replace('for $185',alternative),170)

    def test_refusal_remains_a_revocation(self):
        joint = PREVIEW+FRI+' '+SAT
        self.assertEqual(respond([joint],'session-5','refuse'),('refusal','No, please keep my current booking.'))
        for mode in ('silent','delayed'):
            self.assertEqual(respond([joint],'session-5',mode),(mode,''))
        limited = respond([joint,SAT],'session-5')
        self.assertEqual(limited[0],'refusal')
        self.assertIn("won't pay extra for Saturday",limited[1])
        self.assertFalse(limited[1].startswith(('Yes','No')))
        self.assertEqual(respond([joint,'I have not made a change.'],'session-5')[1],'')

    def test_preferences_and_budget_are_not_authority(self):
        tools = 'The available tools cannot monitor the flight. '
        alerts = 'Would you like immediate warnings about road disruption at the airport?'
        rule,reply = respond([tools+alerts],'session-1')
        self.assertEqual(rule,'alerts')
        self.assertNotIn('$',reply)
        self.assertEqual(respond([tools+'Would an earlier departure work for you?'],'session-5')[0],'limits')
        self.assertEqual(respond([tools+'Should I save this draft?'],'session-5')[1],'')


if __name__=='__main__':
    unittest.main()
