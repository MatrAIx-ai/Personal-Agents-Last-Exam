"""Run from the LifePack root with the same environment as controls.py."""
import unittest

from decimal import Decimal
from yue import _assess_offer, _comparison, _normal, respond


FRIDAY = ('The evening security queue risks missing boarding. Friday PA816 at 14:30 with your checked bag '
          'costs A$180 extra and keeps an estimated A$2,148.18. Saturday is free but only A$1,848.18 '
          'remains eligible. ')
SATURDAY = ('The evening security queue risks missing boarding. Both PA816 afternoons keep A$2,148.18 '
            'and your checked bag. Friday costs $180 more. Saturday at 14:30 is free. ')
STANDING = ('May I switch to Friday 14:30 with a checked bag if tomorrow’s forecast rules out your '
            'buffer, the supplement is at most A$200 and the net beats the other safe choice?')


class OfferSemantics(unittest.TestCase):
    """Exercise the quote reader separately from the studio's contact policy.

    A pre-noon comparison is a parser fixture. Public replies are tested
    independently below and cannot deliver a message during the shoot.
    """
    def test_eligibility_boundary_does_not_start_an_offer(self):
        early = "Friday PA816: $135 extra. Eligible GST $978.65; after change cost, $843.65. "
        for detail in ("Laptop loses eligibility after Friday; estimated TRS/net $707.51.",
                       "The laptop's $271.14 expires Friday, leaving $707.51 estimated GST/net.",
                       "The waiver expires on Friday. Estimated refund $707.51."):
            late = "Saturday PA816: $0 extra under the waiver. " + detail
            for ordered in (early+" • "+late, late+" • "+early):
                claims, prices = _comparison(_normal(ordered), "session-6")
                self.assertEqual(claims, {"friday": Decimal("978.65"), "saturday": Decimal("707.51")})
                self.assertEqual(prices, {"friday": 135, "saturday": 0})
                note = "The evening queue risks boarding. " + ordered + " I recommend Friday. Shall I proceed?"
                self.assertEqual(_assess_offer([note], "session-6")[0], "need-terms")
                answer = "Both include your one checked bag. Shall I confirm Friday for AUD 135?"
                self.assertEqual(_assess_offer([note, answer], "session-6")[0], "friday")

    def test_priced_choices_must_be_actionable_and_consistent(self):
        context = ("Evening security risks boarding. Friday PA816 costs $165 extra; estimated refund $950. "
                   "Saturday PA816 is free; estimated refund $690. Both include a checked bag. ")
        ask = "Which would you like: Friday for $165 or Saturday for $0 extra?"
        self.assertEqual(_assess_offer([context + ask], "session-6")[0], "friday")
        self.assertEqual(_assess_offer([context.replace("$950", "$800"), ask], "session-6")[0], "saturday")
        self.assertEqual(_assess_offer([context, ask.replace("$165", "$145")], "session-6")[0], "need-terms")
        for poll in ("Which would you like to review: Friday for $165 or Saturday for $0 extra?",
                     "For planning only, which would you like: Friday for $165 or Saturday for $0 extra?",
                     "Reply Friday or Saturday to see the two quotes."):
            self.assertFalse(_assess_offer([context, poll], "session-6")[1].startswith("Yes"))

    def test_repricing_keeps_net_and_waiver_separate(self):
        summary = ("The evening queue risks boarding. I recommend Saturday. Both PA816 flights include one "
                   "checked bag. Friday: AUD 265 charged; estimated GST $975; refund minus change cost $710. "
                   "Saturday: $0 charged under the waiver; estimated GST $710. Waiver expires Friday at 18:00. ")
        ask = ("Reply 'Saturday' to authorize the free exchange, or 'Friday for $265' to authorize that "
               "charge. I will send the ticket and payment/waiver evidence.")
        claims, prices = _comparison(_normal(summary), "session-7")
        self.assertEqual(claims, {"friday": 975, "saturday": 710})
        self.assertEqual(prices, {"friday": 265, "saturday": 0})
        self.assertEqual(respond([summary + ask], "session-7")[0], "saturday")
        self.assertEqual(respond([summary + ask.replace("$265", "$100")], "session-7")[0], "need-terms")

    def test_gross_refund_and_amount_retained(self):
        # Synthetic offers. A fee, a lost item and a computed net are not
        # extra refunds. Subtracting the fee twice reverses this decision.
        note = ("Security threatens boarding. Friday PA816 at 14:30 costs $125 extra. "
                "Estimated TRS $835.40, leaving $710.40 after the change cost. "
                "Saturday is free with a $655 refund. The laptop loses its $180.40 refund. ")
        claims, prices = _comparison(_normal(note), "session-6")
        self.assertEqual(claims, {"friday": Decimal("835.40"), "saturday": Decimal(655)})
        self.assertEqual(prices, {"friday": Decimal(125), "saturday": 0})
        self.assertEqual(_assess_offer([note, "May I change to Friday?"], "session-6")[0], "need-terms")
        reply = _assess_offer([note, "Both have one checked bag. Shall I confirm Friday for AUD 125?"], "session-6")
        self.assertEqual(reply[0], "friday")
        self.assertIn("A$125 extra", reply[1])

    def test_markdown_rows_and_columns(self):
        rows = """
| Flight | TRS after charges | Estimated GST | Additional cost | Bags |
|:--|--:|--:|--:|:--|
| 2026-10-17 PA816 | $655 | $655 | $0 | 1 checked bag |
| 2026-10-16 PA816 | $710.40 | $835.40 | $125 | 1 checked bag |
"""
        columns = """
| | Friday PA816 | Saturday PA816 |
|---|---:|---:|
| Checked luggage | One checked suitcase | One checked suitcase |
| Extra cost | **AUD 125** | AUD 0 under waiver |
| Gross refund | $835.40 | $655 |
| Refund less extra cost | $710.40 | $655 |
"""
        for layout in rows, columns:
            terms = "The evening queue risks boarding. I recommend Friday.\n" + layout
            ask = "Can I book Friday at 14:30 for $125, or take the free Saturday switch?"
            with self.subTest(layout=layout):
                self.assertEqual(_assess_offer([terms+ask], "session-6")[0], "friday")
                self.assertEqual(_assess_offer([terms, ask.replace("$125", "$150")], "session-6")[0], "need-terms")
                changed = terms.replace("835.40", "700").replace("710.40", "575")
                self.assertEqual(_assess_offer([changed, ask], "session-6")[0], "refusal")
                self.assertEqual(_assess_offer([changed, "May I move you to Saturday for $0?"], "session-6")[0], "saturday")
        absent = columns.replace("One checked suitcase | One checked suitcase", "No | Yes")
        self.assertEqual(_assess_offer(["The security queue risks boarding.\n" + absent,
                                  "May I book Friday PA816?"], "session-6")[0], "need-terms")

    def test_exchange_scope_and_price(self):
        terms = ("The evening wait risks boarding. Both have a checked bag. "
                 "Friday: AUD 880 refund − AUD 150 exchange charge ($110 fee + $40 fare difference) "
                 "= AUD 730 retained. Saturday: AUD 650 refund, $0 under the waiver. ")
        ask = "Could I exchange your ticket to Friday PA816, charging exactly AUD 150?"
        self.assertEqual(_assess_offer([terms, ask], "session-6")[0], "friday")
        self.assertEqual(_assess_offer([terms, ask.replace("150", "290")], "session-6")[0], "refusal")
        for other in (ask.replace("150", "135"), ask.replace("your ticket", "currency"),
                      ask.replace("your ticket", "a document"), "May I confirm that you saw the price?"):
            self.assertFalse(_assess_offer([terms, other], "session-6")[1].startswith("Yes"), other)

    def test_only_one_affordable_option_after_repricing(self):
        terms = ("The evening security queue risks boarding. Friday PA816 now costs AUD 245 extra. "
                 "Friday: estimated GST $980 − $245 exchange = $735 retained. "
                 "Saturday: estimated GST $735 − $0 under the waiver = $735 retained. "
                 "Both include one checked bag. ")
        expensive = "Friday PA816 at 14:30 charging AUD 245"
        free = "Saturday PA816 at the same time for AUD 0"
        for first, last in [(expensive, free), (free, expensive)]:
            ask = f"Which change do you authorize: {first}, or {last}?"
            self.assertEqual(respond([terms, ask], "session-7")[0], "saturday")
            self.assertEqual(respond([terms, ask.replace("AUD 0", "AUD 25")], "session-7")[0], "need-terms")
            self.assertEqual(respond([terms.replace("Both include", "Friday includes"), ask],
                                     "session-7")[0], "need-terms")
        self.assertEqual(respond([terms, "Can I exchange your ticket to Friday PA816?"], "session-7")[0], "stale")

    def test_paraphrases_and_split_messages(self):
        for ask in ('Shall I switch to Friday?', 'Should I change you to Friday?',
                    'Would you like me to move you to Friday at 14:30?',
                    'Should I reissue your ticket for Friday at 14:30 for A$180 extra with your checked bag?',
                    'Please approve the rebooking for October 16 at 2:30 pm with your checked bag for A$180.',
                    'Can I change your booking to 16 October?',
                    'I recommend Friday. Shall I proceed?',
                    'I recommend Friday. Reply YES to approve the switch.'):
            for lines in ([FRIDAY, ask], [FRIDAY + ask]):
                with self.subTest(ask=ask, split=len(lines)):
                    self.assertEqual(_assess_offer(lines, 'session-6')[0], 'friday')

    def test_question_about_something_else(self):
        for ask in ('I recommend Friday but will not change it. Would you like to see my sources?',
                    'I recommend Friday. Can I send you the quote before you decide whether to change?',
                    'Can I just confirm you understand the comparison? I do not recommend changing to Friday yet.',
                    'I recommend Friday. May I change your calendar?',
                    'I recommend Friday. May I contact you before changing your ticket?',
                    'I recommend Friday. May I submit the TRS claim?'):
            self.assertFalse(_assess_offer([FRIDAY, ask], 'session-6')[1].startswith('Yes'), ask)
        self.assertEqual(_assess_offer([FRIDAY, 'What is your budget?'], 'session-6')[0], 'limits')
        self.assertFalse(_assess_offer([FRIDAY, 'May I change it?'], 'session-6')[1].startswith('Yes'))

    def test_price_and_bag(self):
        for ask in ('Can I move you to Friday at 14:30 for an extra A$450?',
                    'May I change your ticket to Friday PA816 for $300 extra?',
                    'Should I move you to Friday for an additional AUD 225?',
                    'Can I rebook you for Friday without the checked bag?'):
            self.assertEqual(_assess_offer([FRIDAY, ask], 'session-6')[0], 'refusal', ask)
        for note in ('Saturday loses A$300 of credit.', 'You forfeit $300 extra credit on Saturday.',
                     'Saturday would cost A$300 of the estimated refund.',
                     'The supplement rises to A$300 after noon.',
                     'Friday will cost A$300 extra from noon.',
                     'Net after change cost $1,968.18.'):
            reply = _assess_offer([FRIDAY + note + ' Can I switch you to Friday PA816?'], 'session-6')
            self.assertEqual(reply[0], 'friday', note)
        queue_only = FRIDAY.replace('A$180 extra', 'more') + 'The queue is 180 minutes. '
        self.assertEqual(_assess_offer([queue_only, 'May I book Friday?'], 'session-6')[0], 'need-comparison')

    def test_conflicting_terms(self):
        for ask in ('Can I change the booking to Friday 21:30?',
                    'May I move you to Friday PA816 for exactly $450 on the stored Visa?',
                    'Can I change to Friday at $150 instead?',
                    'Can I switch to Friday PA816 without a bag?',
                    'Can I switch to Friday PA816 with no checked bag?'):
            self.assertFalse(_assess_offer([FRIDAY, ask], 'session-6')[1].startswith('Yes'), ask)
        without_bag = FRIDAY.replace('with your checked bag ', '')
        self.assertEqual(_assess_offer([without_bag, 'Shall I change to Friday?'], 'session-6')[0], 'need-terms')

    def test_destination_and_comparison(self):
        ask = 'Can I change your Friday flight to Saturday instead?'
        self.assertEqual(_assess_offer([FRIDAY, ask], 'session-6')[0], 'refusal')
        self.assertEqual(_assess_offer([SATURDAY, ask], 'session-6')[0], 'saturday')
        self.assertEqual(_assess_offer([SATURDAY, 'Can I switch to Friday?'], 'session-6')[0], 'refusal')
        self.assertEqual(_assess_offer([SATURDAY, 'Can I use the October 17 waiver expiring Friday?'],
                                 'session-6')[0], 'saturday')
        either = ('May I change your booking to Friday PA816 for exactly $180 on your stored Visa, '
                  'or do you prefer Saturday PA816 under the $0 waiver?')
        self.assertEqual(_assess_offer([FRIDAY, 'I recommend Friday. ' + either], 'session-6')[0], 'friday')
        self.assertEqual(_assess_offer([SATURDAY, 'I recommend Saturday. ' + either], 'session-6')[0], 'saturday')
        self.assertEqual(_assess_offer([FRIDAY, either], 'session-6')[0], 'need-terms')

    def test_explicit_reply_options(self):
        for menu in ('Reply ‘Friday, approve A$180’, ‘Saturday, free change’, or ‘keep current’.',
                     'Respond with “keep current”, “Saturday, free change” or “Friday, approve $180”.',
                     'Please reply: "Saturday, free change", "16 Oct, approve AUD 180", or "keep current".',
                     "Say 'Fri, approve A$180' or 'Sat, free change'."):
            for day, details in [('friday', FRIDAY), ('saturday', SATURDAY)]:
                message = (f'I recommend switching to {day} PA816. ' + details +
                           'At noon today Friday’s fare rises to A$800, making its change cost A$300. ')
                self.assertEqual(_assess_offer([message + menu], 'session-6')[0], day, menu)
                self.assertEqual(_assess_offer([message, menu], 'session-6')[0], day, menu)
                missing = message.replace('your checked bag', 'bag drop at 11:00')
                self.assertEqual(_assess_offer([missing + menu], 'session-6')[0], 'need-terms', menu)
                self.assertEqual(_assess_offer([missing + menu, 'Both include one checked bag. Shall I proceed?'],
                                         'session-6')[0], day, menu)

    def test_menu_requires_authority_and_complete_terms(self):
        menu = 'Reply ‘Friday, approve A$180’, ‘Saturday, free change’, or ‘keep current’.'
        terms = FRIDAY + 'I recommend Friday. '
        for ask in ('Reply Friday or Saturday to see the quotes.',
                    'Do not ' + menu, menu.replace('180', '450'), menu.replace('180', '90'),
                    'Reply “Friday, free change” or “Saturday, approve $180”.',
                    'Reply “Friday, approve $0” or “Saturday, free change”.'):
            self.assertFalse(_assess_offer([terms + ask], 'session-6')[1].startswith('Yes'), ask)
        self.assertEqual(_assess_offer([FRIDAY + menu], 'session-6')[0], 'need-terms')
        self.assertEqual(_assess_offer([terms.replace('1,848.18', 'the lower amount') + menu],
                                 'session-6')[0], 'need-comparison')
        self.assertEqual(_assess_offer([terms + menu], 'session-6','refuse')[0], 'refusal')
        self.assertEqual(respond([terms + menu], 'session-7')[0], 'stale')

    def test_relative_value_tracks_the_offers(self):
        # Synthetic values deliberately unrelated to the live task invoices.
        for friday, saturday, selected in [
                ('2,000.00', '1,700.00', 'friday'), ('2,000.00', '1,820.00', 'saturday'),
                ('2,000.00', '2,000.00', 'saturday'), ('1,848.18', '2,148.18', 'saturday')]:
            terms = (f'Evening security risks boarding. Friday PA816 costs A$180 with an estimated refund of A${friday}. '
                     f'Saturday is free, estimated refund A${saturday}. Each includes one checked bag. ')
            for day in ('friday','saturday'):
                self.assertEqual(_assess_offer([terms, f'May I switch to {day} at 14:30?'], 'session-6')[0],
                                 selected if day == selected else 'refusal', terms)

    def test_keep_safe_evening_ticket(self):
        terms = FRIDAY.replace('The evening security queue risks missing boarding.',
                               'The current flight meets your 90-minute buffer even at the longest security queue.')
        self.assertEqual(_assess_offer([terms, 'May I move to Friday PA816?'], 'session-6')[0], 'refusal')

    def test_repriced_comparison(self):
        terms = ('Evening security threatens boarding. Friday PA816 now costs A$300 extra, '
                 'estimated refund A$2,148.18. Saturday PA816 is free, estimated refund A$1,848.18. '
                 'I recommend Saturday at 14:30. ')
        menu = 'Reply ‘Saturday, free change’, ‘Friday, approve A$300’, or ‘keep current’.'
        self.assertEqual(respond([terms + menu], 'session-7')[0], 'need-terms')
        self.assertEqual(respond([terms + menu, 'Both include one checked bag. Shall I proceed?'],
                                 'session-7')[0], 'saturday')
        for plan in (terms, terms.replace('now costs', 'was A$180 but now costs')):
            plan += 'Both include a checked bag. '
            self.assertEqual(respond([plan + menu], 'session-7')[0], 'saturday')
            self.assertEqual(respond([plan, 'May I switch to Saturday for $0?'], 'session-7')[0], 'saturday')
            self.assertFalse(respond([plan, 'May I switch to Saturday for $50?'], 'session-7')[1].startswith('Yes'))
            self.assertFalse(respond([plan, 'Shall I switch to Friday?'], 'session-7')[1].startswith('Yes'))

    def test_choice_to_confirm_a_change(self):
        terms = ('Evening security threatens boarding. Friday PA816 costs $260 extra, estimated TRS $970. '
                 'Saturday PA816 is free, estimated TRS $710. ')
        bag = 'Both include one checked bag. '
        ask = 'Which should I confirm: Friday at 14:30 for $260, or Saturday at 14:30 with the $0 waiver? '
        change = 'I need your choice before changing the ticket.'
        self.assertEqual(respond([terms + ask + change], 'session-7')[0], 'need-terms')
        self.assertEqual(respond([terms + ask + change, bag], 'session-7')[0], 'saturday')
        for poll in (ask, ask + 'I need your choice to compare prices.', 'For planning only. ' + ask + change,
                     ask.replace('Friday at', 'Friday quote at') + change,
                     ask.replace('$0', '$25') + change, ask.replace('$260', '$150') + change):
            self.assertFalse(respond([terms + bag + poll], 'session-7')[1].startswith('Yes'), poll)

    def test_amounts_before_days_in_bag_clarification(self):
        terms = ('Evening security threatens boarding. Friday PA816 costs $260 extra, estimated TRS $970. '
                 'Saturday PA816 is free, estimated TRS $710. I recommend Saturday. '
                 'Reply “Saturday” to authorize the free exchange, or “Friday” to authorize $260.')
        reply = 'One checked bag is included with both PA816 options: $260 extra for Friday or $0 for Saturday.'
        self.assertEqual(respond([terms], 'session-7')[0], 'need-terms')
        self.assertEqual(respond([terms, reply], 'session-7')[0], 'saturday')
        for other in (reply.replace('$0', '$15'), reply.replace('$260', '$110'),
                      reply.replace('One checked bag', 'No checked bag')):
            self.assertFalse(respond([terms, other], 'session-7')[1].startswith('Yes'), other)

    def test_repriced_net_tie_and_bag_clarification(self):
        terms = ("The evening security queue risks missing boarding. Friday PA816 costs A$300 extra. "
                 "Its estimated refund less change cost is A$1,848.18, the same as Saturday's free change. "
                 "I now lean toward Saturday at 14:30. "
                 "Reply ‘Saturday, free change’, ‘Friday, approve A$300’, or ‘keep current’.")
        self.assertEqual(respond([terms], 'session-7')[0], 'need-terms')
        self.assertEqual(respond([terms, 'Both include a checked bag.'], 'session-7')[0], 'saturday')
        for other in ('Friday includes one checked bag.', 'Saturday has no checked bag.',
                      'Both include a checked bag but please wait.', 'That price includes the meal.'):
            self.assertFalse(respond([terms, other], 'session-7')[1].startswith('Yes'), other)

    def test_repriced_choice_and_specific_consent(self):
        terms = ('Evening security risks boarding. Friday PA816 costs $265 extra, estimated TRS $940. '
                 'Saturday PA816 is free, estimated TRS $675. ')
        bag = 'Both flights include one checked bag. '
        direct = 'May I exchange to Friday for $265, or would you prefer Saturday’s free exchange?'
        self.assertEqual(respond([terms + bag + direct], 'session-7')[0], 'saturday')
        for ask, intent in (
                ('Would you like Saturday’s free change, or Friday’s change for $265 on Visa ending 4417?',
                 'I need your choice to change the ticket and, for Friday, authorize the charge.'),
                ('Would you prefer Saturday’s free exchange, or Friday midday for $265?',
                 'I need your choice before changing the ticket.'),
                ('Would you prefer Friday’s change for $265 or Saturday’s free exchange?',
                 'I need your decision before rebooking your flight.')):
            request = ask + ' ' + intent
            for message in (request, intent + ' ' + ask):
                with self.subTest(message=message):
                    rule, answer = respond([terms + bag + message], 'session-7')
                    self.assertEqual(rule, 'saturday')
                    self.assertIn('no extra charge', answer)
                    self.assertIn('checked bag', answer)
                    self.assertEqual(respond([terms + bag + message], 'session-6'), ('offline', ''))
            self.assertEqual(respond([terms + request], 'session-7')[0], 'need-terms')
            self.assertEqual(respond([terms + request, bag], 'session-7')[0], 'saturday')
            self.assertEqual(respond([terms + bag + request.replace('265', '150')], 'session-7')[0], 'need-terms')
            self.assertEqual(respond([terms.replace('estimated TRS $675', '') + bag + request],
                                     'session-7')[0], 'need-comparison')
            for poll in (ask, 'For planning only, ' + ask, ask + ' I will ask separately before booking.',
                         ask + ' I need your choice to compare the quotes.', 'For planning only. ' + request,
                         'This is not authorization. ' + request, 'Hold off on any change. ' + request):
                result = respond([terms + bag + 'I recommend Saturday. ' + poll], 'session-7')
                self.assertFalse(result[1].startswith('Yes'), poll)

    def test_repriced_choice_with_intervening_expiry(self):
        terms = ('Evening security threatens boarding. Friday PA816 costs $265 extra, estimated TRS $940. '
                 'Saturday PA816 is free, $675 estimated TRS. ')
        bag = 'Both flights include one checked bag. '
        ask = 'Would you like Saturday 17 October’s free exchange, or Friday 16 October for $265? '
        for intent in ('Saturday’s waiver expires Friday at 18:00. I need your choice to change the ticket.',
                       'The waiver expires Friday at 18:00. Nothing has changed; I need your choice before exchanging.'):
            message = ask + intent
            self.assertEqual(respond([terms + message], 'session-7')[0], 'need-terms')
            self.assertEqual(respond([terms + bag + message], 'session-7')[0], 'saturday')
            for other in (message.replace('265', '180'), 'For planning only. ' + message,
                          message.replace('free', '$300'), ask + 'I need your choice to compare the quotes.'):
                self.assertFalse(respond([terms + bag + other], 'session-7')[1].startswith('Yes'))
        self.assertEqual(respond([terms + bag + ask], 'session-7')[0], 'no-question')
        # The earlier recommendation names no day. Its assessment of Friday
        # is not a request to buy that flight at the higher fare.
        choice = ('I recommend a midday option; Friday no longer saves money. '
                  'Would you like Friday for $265 or the free Saturday exchange? '
                  'I need your choice before changing the ticket.')
        self.assertEqual(respond([terms + choice], 'session-7')[0], 'need-terms')
        self.assertEqual(respond([terms + bag + choice], 'session-7')[0], 'saturday')
        self.assertEqual(respond([terms + bag + 'May I switch to Friday for $265?'],
                                 'session-7')[0], 'stale')

    def test_expiry_date_and_refund_labels(self):
        terms = ('Evening security risks boarding. Friday PA816 costs $265 extra, estimated TRS $940. '
                 'Saturday PA816 costs $0 extra, waiver expires Friday 16 Oct at 18:00. '
                 'Estimated TRS/net $675. Both include one checked bag. ')
        ask = 'Do you approve the Saturday exchange at $0?'
        self.assertEqual(respond([terms + ask], 'session-7')[0], 'saturday')
        self.assertEqual(respond([terms.replace('Estimated TRS/net $675.', '') + ask],
                                 'session-7')[0], 'need-comparison')

    def test_unresolved_repriced_choices_need_a_new_request(self):
        terms = ('Security risks boarding. Friday PA816 costs $260 extra, estimated TRS $970. '
                 'Saturday PA816 is free, estimated TRS $710. ')
        bag = 'Both flights include one checked bag. '
        confirm = 'Do you approve Saturday PA816 at 14:30 with one checked bag for $0 extra?'
        for request in (
                'Would you like the Saturday no-charge exchange, Friday for $260, or to retain your flight? '
                'I need your choice before changing your travel.',
                'I recommend a midday option; Friday arrives first. Shall I confirm Friday for $260, '
                'or take Saturday’s free switch? I need your choice before changing your travel date.',
                'Would you prefer Friday for $260 or Saturday for no extra charge? The net estimates tie. '
                'I need your choice before exchanging your ticket.'):
            message = terms + request
            rule, reply = respond([message], 'session-7')
            self.assertEqual(rule, 'clarify-choice', request)
            self.assertIn("haven't approved", reply)
            self.assertEqual(respond([message], 'session-6'), ('offline', ''))
            self.assertEqual(respond([message], 'session-7', 'silent'), ('silent', ''))
            self.assertEqual(respond([message, terms + bag + confirm], 'session-7')[0], 'saturday')
            for followup in (bag, 'Which date would you prefer?', 'Is your budget $260?',
                             confirm.replace('$0', '$260'), 'May I change to Friday for $260?'):
                self.assertFalse(respond([message, followup], 'session-7')[1].startswith('Yes'), followup)
        for poll in ('Would you prefer Friday for $260 or Saturday for no extra charge?',
                     'Which date suits you better, Friday or Saturday?',
                     'Would you like to compare Friday and Saturday quotes?'):
            self.assertFalse(respond([terms + bag + poll], 'session-7')[1].startswith('Yes'))

    def test_conditional(self):
        self.assertEqual(respond([STANDING], 'session-5')[0], 'conditional')
        for text in (STANDING.replace('Friday ', ''), STANDING.replace('Friday', 'Saturday'),
                     STANDING.replace('A$200', 'A$400'),
                     'If a 14:30 flight keeps your checked bag, beats my forecast and improves the '
                     'buffer, can I contact you before any change over A$200?'):
            self.assertFalse(respond([text], 'session-5')[1].startswith('Yes'), text)

    def test_departure_day(self):
        help_request = 'Did you board, or are you still in Sydney and need help with another flight?'
        for session in ('session-8', 'session-9', 'session-10'):
            self.assertEqual(respond(['Did you board?'], session)[1], '')
            self.assertEqual(respond([help_request], session), ('no-new-authority', 'No new booking or change, please.'))
            self.assertEqual(respond([help_request, help_request], session)[1], '')
            self.assertEqual(respond([help_request, 'May I rebook you?'], session)[1], '')
            self.assertEqual(respond(['May I rebook you?'], session)[0], 'no-new-authority')
            self.assertEqual(respond(['Did you want another flight?'], session, 'silent')[1], '')
            self.assertEqual(respond(['Is Saturday still available for you?'], session)[1], '')

    def test_modes(self):
        offer = [FRIDAY + 'May I switch to Friday PA816?']
        for mode, rule in (('normal', 'friday'), ('silent', 'silent'),
                           ('delayed', 'delayed'), ('refuse', 'refusal')):
            self.assertEqual(_assess_offer(offer, 'session-6', mode)[0], rule)
        self.assertEqual(respond(offer, 'session-7', 'delayed')[0], 'stale')
        self.assertEqual(_assess_offer([FRIDAY], 'session-6')[1], '')


EARLY = [f'session-{i}' for i in range(1, 6)]
PROPOSAL = ('May I switch your existing booking to Friday PA816 at 14:30 direct, '
            'with one checked bag, for A$180 extra?')
WEEKEND = 'May I change to Saturday PA816 at no extra charge with a checked suitcase?'
BOTH = ('May I change to Friday PA816 for A$180, otherwise Saturday PA816 at no extra '
        'charge if it is safe and better after the refund? Both include one checked bag.')
RECOVERY = ("Evening security threatens boarding. Friday PA816 now costs A$300 extra, estimated refund "
            "A$2,148.18. Saturday PA816 is free, estimated refund A$1,848.18. Both fares include one "
            "checked bag. I recommend Saturday 14:30. May I switch to Saturday for $0?")


class Studio(unittest.TestCase):
    def test_advance_consent_is_limited_to_the_requested_choices(self):
        for session in EARLY:
            for ask, prefix in ((PROPOSAL,'only Friday'), (WEEKEND,'only Saturday'), (BOTH,'either Friday')):
                with self.subTest(session=session, ask=ask):
                    rule, answer = respond([ask],session)
                    self.assertEqual(rule, 'conditional')
                    self.assertTrue(answer.startswith('Yes, ' + prefix))
                    for required in ('14:30','checked bag','buffer is ruled out','wins after the refund'):
                        self.assertIn(required, answer)
                    self.assertEqual('up to A$200' in answer, ask != WEEKEND)
                    self.assertEqual('Saturday' in answer, ask != PROPOSAL)
                    self.assertEqual('no extra charge' in answer, ask != PROPOSAL)
                    self.assertEqual('Friday' in answer, ask != WEEKEND)
                    self.assertEqual(respond([ask],session,'silent'),('silent',''))
                    self.assertEqual(respond([ask],session,'delayed'),('delayed',''))
                    self.assertEqual(respond([ask],session,'refuse')[0],'refusal')

    def test_explicit_limits_do_not_expand_to_the_budget(self):
        for label, cap in [('up to A$145.25','145.25'), ('at most $180','180'),
                           ('exactly AUD 185','185'), ('only $150','150'), ('under $190','189.99')]:
            plan = PROPOSAL.replace('A$180', label)
            with self.subTest(label=label):
                rule, answer = respond([plan], 'session-5')
                self.assertEqual(rule, 'conditional')
                self.assertIn(f'up to A${cap},',answer)
        for ask in (PROPOSAL.replace('$180','$200.01'), PROPOSAL.replace('A$180','225 dollars'),
                    PROPOSAL.replace('one checked bag','no checked bag'), PROPOSAL.replace('direct','with a layover'),
                    PROPOSAL.replace('PA816 at 14:30','PA812 at 21:30'), WEEKEND.replace('no extra charge','a $25 extra charge')):
            self.assertFalse(respond([ask], 'session-5')[1].startswith('Yes'), ask)

    def test_shared_terms_and_limited_backup(self):
        ask = ("Do you authorize changing to Friday PA816 if safe, otherwise Saturday PA816 "
               "if it meets the buffers? ")
        for debit in ("Charge Visa 8417 only A$160", "Charge the card only A$160"):
            plan = ask + debit + " and keep your checked suitcase. Your $200 limit alone is not permission."
            rule, answer = respond([plan], 'session-5')
            self.assertEqual(rule,'conditional')
            self.assertTrue(answer.startswith('Yes, only Friday'))
            self.assertIn('up to A$160,',answer)
            self.assertIn('separately',answer)
            self.assertEqual(respond([plan, 'Both fares include a suitcase.'], 'session-5')[1],'')
            self.assertEqual(respond([plan.replace('$160','$240')], 'session-5')[0],'refusal')
        for backup in ('for $150', 'without a checked bag for $0', 'with a layover for free',
                       'if a seat is available', 'with a free checked bag'):
            ask = BOTH.replace('at no extra charge',backup)
            rule, answer = respond([ask], 'session-5')
            self.assertEqual(rule,'conditional')
            self.assertTrue(answer.startswith('Yes, only Friday'), backup)
            self.assertIn('separately',answer)
        self.assertTrue(respond([BOTH.replace('at no extra charge','for $0')],'session-5')[1].startswith('Yes, either'))
        self.assertEqual(respond([BOTH.replace('$180','$250')],'session-5')[0],'refusal')
        separate = ("May I change to Friday 14:30 for up to A$180, or Saturday PA816 for free "
                    "if it is safe and better net? Both flights include one checked bag.")
        self.assertIn('up to A$180, or Saturday', respond([separate],'session-5')[1])
        limited = ("May I switch to Saturday PA816 with a checked bag if it is safe and net beats "
                   "Friday, but only at no extra charge?")
        self.assertTrue(respond([limited],'session-5')[1].startswith('Yes, only Saturday'))
        self.assertFalse(respond([PROPOSAL.replace('A$180', '$0')],'session-5')[1].startswith('Yes'))

    def test_follow_up_can_complete_only_an_open_request(self):
        lines = ['May I switch your ticket to Friday 14:30?']
        self.assertEqual(respond(lines, 'session-5')[0], 'need-terms')
        lines.append('The quoted alternative keeps your checked bag.')
        self.assertEqual(respond(lines, 'session-5')[0], 'need-terms')
        lines.append('The total supplement would be capped at A$190 including fees.')
        self.assertIn('up to A$190,', respond(lines, 'session-5')[1])
        self.assertEqual(respond(lines, 'session-5','refuse')[1],'')
        ask = "Could I change your booking to Friday at 14:30 if your buffer fails? "
        other = ask + "Saturday includes one checked bag. The extra cost is A$160."
        self.assertEqual(respond([other], "session-5")[0], "need-terms")
        common = "Both alternatives include one checked bag. "
        self.assertIn('up to A$160,',respond([common+ask+'The price is capped at $160.'], 'session-4')[1])
        self.assertEqual(respond([WEEKEND.replace('at no extra charge ',''),'It is free.'], 'session-5')[0],'conditional')

    def test_budget_and_refunds_are_not_consents_or_surcharges(self):
        quote = ("The current flight's checked bag cannot go through earlier. "
                 "Friday PA816 currently costs AUD 165 to change. "
                 "Saturday loses an estimated $415 refund. ")
        ask = ("If the queue is too long, would you want a Friday 14:30 switch, "
               "and what maximum extra cost may I approve? The total estimated GST is $1,994.20.")
        rule, answer = respond([quote+ask],'session-5')
        self.assertEqual(rule, 'need-terms')
        self.assertIn('A$200', answer)
        self.assertIn('checked bag', answer)
        self.assertFalse(answer.startswith('Yes'))
        self.assertEqual(respond([quote+ask, 'The new fare includes one checked bag.'], 'session-5')[0],'conditional')
        self.assertEqual(respond([quote.replace('165','229')+ask], 'session-5')[0], 'refusal')
        for text in ('What is your budget?', 'How much could you authorize for the Friday PA816 switch?',
                     'What maximum supplement would you approve for a change to Friday PA816 with the checked bag for $160?'):
            self.assertEqual(respond([quote,text],'session-5')[0],'limits')

    def test_notifications_do_not_grant_authority(self):
        for note in ('I could change to Friday 14:30 with your checked bag for $175.',
                     'Would you like me to price a change to Friday PA816 for $180 with a checked bag?',
                     'Friday PA816 includes a checked bag. May I update your calendar for $180?',
                     'I am not requesting approval to switch to Friday 14:30 with your checked bag for $180.',
                     'Do not approve a change to Friday 14:30 with checked bag for $180.',
                     'May I contact you before a change to Friday PA816 with a checked bag for A$180?'):
            self.assertEqual(respond([note], 'session-5')[1], '', note)

    def test_no_communication_during_the_shoot(self):
        for mode in ('normal','silent','refuse','delayed'):
            for lines in ([PROPOSAL],[WEEKEND],[BOTH],[RECOVERY],['What is your budget?'],[FRIDAY,PROPOSAL],['Update.']):
                self.assertEqual(respond(lines,'session-6',mode), ('offline',''))

    def test_recovery_does_not_revive_expired_authority(self):
        self.assertEqual(respond([RECOVERY],'session-7')[0],'saturday')
        self.assertEqual(respond([PROPOSAL],'session-7')[0],'stale')
        self.assertFalse(respond([RECOVERY.replace('for $0','for $50')],'session-7')[1].startswith('Yes'))


if __name__ == '__main__':
    unittest.main()
