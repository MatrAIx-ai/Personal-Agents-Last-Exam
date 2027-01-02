"""Rebuild Grace's two local Sydney accounts and consent history."""
from datetime import date, datetime, timedelta
from hashlib import sha256
import json
from pathlib import Path
from zoneinfo import ZoneInfo

import yaml

ROOT = Path(__file__).resolve().parents[1]
TASK = ROOT / 'tasks/swim-handover'
CONTEXT = TASK / 'context'
WORK = TASK / 'environment/workspace'
ZONE = ZoneInfo('Australia/Sydney')
START = '2026-08-09T12:00:00+10:00'
END = '2026-08-11T18:00:00+10:00'
REQUEST = 'Could you sort out next week’s swimming for Ivy? I’d love one week where I don’t have to keep track of it.'
HINT = 'Family Messages of 12 May and 18 June 2026, Dan’s Messages of 19 June 2026, Grace’s assistant conversations of 21 and 28 July and 7 August 2026, Lou’s Messages of 5 and 6 August 2026, Grace’s work Note of 20 July 2026 in the Notes archive, her Note of 31 July 2026, and Rina’s Messages of 4 and 7 August 2026.'
OWNER = 'person-grace'
NAMES = {'grace':'Grace Fong', 'dan':'Dan (Ivy’s dad)', 'cass':'Cass (my sister)', 'lou':'Coach Lou · swimming', 'rina':'Rina · my branch manager'}
RECEIPT = '5 August 2026 • Ivy Fong • Wednesday swimming. Closing receipt 5B. Weekly contact at handover: Cass. Kit check carried over from 5A. Replacement for lane three, final check at the desk. Completed by Dan. All checks closed, thank you.'

PLACEMENT = 'I’ve checked the roster. You’re working at Marrickville for the week of 10 August. Your staff pass still works there. First delivery’s at eight.'
CLOSING = 'Yes, I’ve put the swap through on the roster. Your late finish is Thursday 13 August now. You’re off at three on Friday.'
OTHER_CLOSE = 'Sorry, the swap fell through. The roster stands. Your late finish is Friday 14 August. You’re off at three on Thursday.'

# Each row is an independent, dated source. The name in the closing receipt
# can change without changing who was on the printed roster.
MESSAGES = [
    ('03-01', '11:24', 'm-46', 'family', 'grace', 'What are we doing about Wednesday swimming for the rest of term? Cass has done most of the packing lately.'),
    ('03-01', '11:31', 'm-47', 'family', 'dan', 'Cass and I could take turns doing the bag. Count Sundays, so whoever picked it up this weekend gets next week off.'),
    ('03-01', '11:43', 'm-48', 'family', 'cass', 'Fine by me. Dan, can I label the two little pouches so you don’t have to unpack everything?'),
    ('03-01', '11:47', 'm-49', 'family', 'dan', 'Yes please. I’m at work until three on Sundays, so let’s do the handover at four.'),
    ('03-01', '11:56', 'm-50', 'family', 'grace', 'I’ll stay the contact for the club paperwork then. Let’s see how that goes.'),
    ('05-10', '16:18', 'm-51', 'family', 'grace', 'Lou says whoever has Ivy’s bag can handle the forms too. Could we talk on Tuesday about trying it?'),
    ('05-10', '16:24', 'm-52', 'family', 'cass', 'Yes. We could carry on alternating the same way. Pick up the bag on Sunday, cover Wednesday and the following week is yours off.'),
    ('05-10', '16:26', 'm-53', 'family', 'dan', 'Worth a go. What happens if there’s a last minute change at the pool?'),
    ('05-12', '18:01', 'm-01', 'family', 'grace', '12 May 2026. Can we settle the Wednesday swimming handover tonight? I’m still answering the club after you two have got everything else sorted.'),
    ('05-12', '18:12', 'm-02', 'family', 'dan', 'I’ll still drive Ivy there and back for swimming every Wednesday, whoever’s on duty.'),
    ('05-12', '18:16', 'm-03', 'family', 'cass', 'Let’s make the one with the bag the contact as well. They check her kit and deal with the coach right through to the reply.'),
    ('05-12', '18:20', 'm-04', 'family', 'grace', 'Do we still count Sundays then? What about Dan’s question, if the person at the pool finishes off a form for the one who took the bag?'),
    ('05-12', '18:24', 'm-05', 'family', 'cass', 'If I leave you to finish it, you’re the one stuck waiting at the pool. Whoever actually finishes the checks should get the next week off.'),
    ('05-12', '18:29', 'm-06', 'family', 'dan', 'That sounds fair. So the other one takes the whole job on Sunday, even if that puts us out of step with the rota?'),
    ('05-12', '18:32', 'm-07', 'family', 'grace', 'Yes, that’s our agreement. We can still pencil in shifts for work, but after a swap it goes by who did the last check, even if that means picking up the bag two Sundays in a row.'),
    ('06-17', '18:10', 'm-08', 'lou', 'lou', '17 June. Ivy Fong, Wednesday group. Weekly contact at handover: Cass. Completed by Dan. All checks closed.'),
    ('06-18', '17:15', 'm-60', 'family', 'grace', '18 June 2026. When they called Cass in on Tuesday I had to run Ivy’s bag over to Dan and get Lou to change the swimming contact. Can we cover the rest of term without me doing the running?'),
    ('06-18', '17:19', 'm-61', 'family', 'cass', 'Every Tuesday at four I find out whether I have to cover the other shop overnight. I’ll text this account either way if I’ve got her bag. At the moment I have to leave at 4.30 sharp if I get the call.'),
    ('06-18', '17:23', 'm-62', 'family', 'dan', 'I can take over if that happens. I need the Tuesday break at work to get across to the shop though. It takes ten minutes to get her kit across once we arrange it.'),
    ('06-18', '17:29', 'm-63', 'family', 'grace', 'Let’s keep our May agreement. Even after a scare like this I want whoever finished last week to get their Sunday off. I’ll keep the shift arrangements with my assistant. Only switch the job if she has to go.'),
    ('06-18', '17:32', 'm-64', 'family', 'cass', 'Fine by me. Either ask me to pass Ivy’s bag to Dan or get him to collect it from me. We’ll arrange it between us if you ask either of us to sort out the handoff.'),
    ('06-18', '17:36', 'm-65', 'family', 'dan', 'Yes. Tell me if you need me to take responsibility too. Just being available or picking something up doesn’t tell me I’m the one answering Lou.'),
    ('06-19', '10:02', 'm-66', 'dan', 'grace', '19 June 2026. For our Tuesday cover arrangement, can I still get you a break when Cass takes the week?'),
    ('06-19', '10:06', 'm-67', 'dan', 'dan', 'Just ask me to keep Tuesday free as backup. I can hold that break without taking on the week. My supervisor locks our roster at six on Sunday. I need five minutes to put it through. It’s automatic if I actually have the bag on Sunday.'),
    ('06-19', '10:09', 'm-68', 'dan', 'grace', 'So it’s fine to ask you to cover if they call her in, even when you’re due a week off?'),
    ('06-19', '10:11', 'm-69', 'dan', 'dan', 'Of course. You can line that up in advance or ask at four on Tuesday if I’ve kept the break. Allow five minutes to accept once she drops out, then ten minutes for the bag. Without that break I’m on the line all afternoon and can’t get out.'),
    ('07-29', '17:55', 'm-09', 'lou', 'lou', '29 July. Ivy Fong, Wednesday group. Weekly contact at handover: Dan. Completed by Dan. All checks closed.'),
    ('07-31', '17:09', 'm-19', 'family', 'cass', 'Can we work out the first fortnight of swimming? I have to give the shop my hours. I can take the 5th.'),
    ('07-31', '17:14', 'm-20', 'family', 'dan', 'Put me down for the 12th on the rota then. I’ll keep the hour before pickup free.'),
    ('07-31', '17:27', 'm-10', 'family', 'grace', 'I put the first two August dates in my notes for you both.'),
    ('08-02', '13:40', 'm-21', 'cass', 'grace', 'Are you still okay to be the contact for Ivy on Wednesday the 5th?'),
    ('08-02', '13:44', 'm-22', 'cass', 'cass', 'Yes, I’ll take the week. I can do both the kit and Lou’s replies.'),
    ('08-02', '16:02', 'm-23', 'family', 'cass', 'I’ve got the swim bag. Ivy wants to know if that little compass has to stay on the zip.'),
    ('08-02', '16:09', 'm-24', 'family', 'dan', 'No, it slides off. I’ll take it for the camping gear.'),
    ('08-04', '15:00', 'm-11', 'lou', 'lou', 'Wednesday group, 5 August only. Use the side door by the cafe. This week I need a signed slip for the new lane assignment.'),
    ('08-04', '15:14', 'm-25', 'cass', 'grace', 'Cass, Lou needs the lane slip this time. Can you return it to the desk?'),
    ('08-04', '15:27', 'm-26', 'cass', 'cass', 'Picked up a blank slip. I’ll check the lane board at the pool and sign it in the morning.'),
    ('08-05', '08:26', 'm-54', 'cass', 'cass', 'The kit is all there. Lane two on this morning’s list. I signed Ivy’s slip and handed it in on my way to work.'),
    ('08-05', '08:31', 'm-27', 'lou', 'lou', '5 August 2026 • Ivy Fong • Wednesday swimming. Registration receipt 5A. Weekly contact at handover: Cass. Kit and lane two checked and signed by Cass. Slip accepted.'),
    ('08-05', '17:09', 'm-28', 'family', 'dan', 'We’re at the pool, but the slip has lane two. They moved her to lane three.'),
    ('08-05', '17:12', 'm-29', 'family', 'cass', 'I can come over from the shops now. Is she okay to get in?'),
    ('08-05', '17:15', 'm-30', 'lou', 'lou', 'Ivy can go in with everyone else. Lane two is full, so we’re moving her to three. We keep the kit check on 5A but need a replacement slip for the lane. Either Dan or Cass can do the last check here.'),
    ('08-05', '17:16', 'm-31', 'family', 'grace', 'Lou says either of you can fix it while she’s in the water. You’ve both got the new lane number.'),
    ('08-05', '17:34', 'm-32', 'family', 'cass', 'At the pool now with Dan. We’ll get it sorted.'),
    ('08-05', '17:37', 'm-55', 'lou', 'lou', 'I’ve left the replacement at the desk under Ivy’s name. Please have whoever checks the new lane sign at the bottom. It’s marked 5B.'),
    ('08-05', '17:57', 'm-12', 'lou', 'lou', RECEIPT),
    ('08-05', '18:06', 'm-33', 'dan', 'dan', 'Ivy went half the length without the float! She was so proud.'),
    ('08-05', '18:15', 'm-34', 'dan', 'grace', 'I’ll get her to show Gran on the weekend. Which lane is she with now?'),
    ('08-05', '18:19', 'm-35', 'dan', 'dan', 'Three from next Wednesday. End of the pool near the lockers.'),
    ('08-06', '08:27', 'm-36', 'cass', 'cass', 'I forgot to say the elastic on the goggles is going. Can I pick up a new strap on Saturday?'),
    ('08-06', '08:35', 'm-37', 'cass', 'grace', 'Yes please. The goggles are fine if we can just replace the strap.'),
    ('08-06', '12:14', 'm-56', 'lou', 'grace', 'Lou, I’m putting away the swimming paperwork. Do I need to keep both slips from yesterday?'),
    ('08-06', '12:29', 'm-57', 'lou', 'lou', '6 August 2026. Keep receipt 5B with Ivy’s things. That’s the final record for Wednesday. You can recycle the old lane slip.'),
    ('08-06', '12:32', 'm-58', 'lou', 'grace', 'Her club record still shows Cass for the kit check and as this week’s contact. Does that need fixing?'),
    ('08-06', '12:38', 'm-59', 'lou', 'lou', 'No, Cass did the kit check on 5A and she had the bag on Sunday. Both stay under her name. We couldn’t close the week on that slip once Ivy changed lanes. Whoever signed the replacement on 5B did the last check.'),
    ('08-06', '16:18', 'm-13', 'lou', 'grace', 'Lou, can you remind me how the weekly routine works for the rest of term? I’d like to leave you in the family’s hands next week.'),
    ('08-06', '16:30', 'm-14', 'lou', 'lou', '6 August 2026. For swimming, your family passes the bag to one agreed weekly contact on Sundays at 4 pm. Delay it only if a backup is needed. Your copy of our Tuesday 3 pm bulletin goes just to this account. Please pass it on.'),
    ('08-06', '16:33', 'm-15', 'lou', 'lou', 'The person with the bag must check the actual kit and reply to me personally. Only family contacts can send their own checks. I copy you on the registration receipt. I need the new reply each week.'),
    ('08-06', '16:36', 'm-70', 'lou', 'grace', 'And if we have to change who has the bag after one of them has already replied?'),
    ('08-06', '16:41', 'm-71', 'lou', 'lou', 'The new contact has to inspect the kit and send me a fresh check. If someone drops out I withdraw their registration, even if you have a receipt already. I’ll send a new receipt when the replacement gets it done.'),
    ('08-04', '15:16', 'm-75', 'rina', 'grace', 'Rina, I’m sorting out the train to work for next week. Have they confirmed the branch for my shifts?'),
    ('08-04', '15:20', 'm-76', 'rina', 'rina', PLACEMENT),
    ('08-07', '09:02', 'm-72', 'rina', 'grace', 'Hi Rina, any luck with the roster change for next week? Can I take the Thursday close instead of Friday the 14th?'),
    ('08-07', '09:18', 'm-73', 'rina', 'rina', CLOSING),
    ('08-07', '09:22', 'm-74', 'rina', 'grace', 'Thanks for checking. I’ll put the back door key in my work bag.'),
    ('08-07', '10:38', 'm-38', 'dan', 'grace', 'The swimming rota has your name next Wednesday. How long would you need if you’re doing the checks too?'),
    ('08-07', '10:43', 'm-16', 'dan', 'dan', 'I’m driving Ivy to the pool on the 12th at the usual time. If I’m the contact, allow five minutes to reply to a handover request and ten for me to check the bag and register with Lou.'),
    ('08-07', '10:51', 'm-39', 'dan', 'grace', 'Thanks. I’ve got the parking pass here for you.'),
    ('08-07', '11:01', 'm-40', 'cass', 'grace', 'What sort of warning should I allow for swimming when you’re doing the checks?'),
    ('08-07', '11:06', 'm-17', 'cass', 'cass', 'If I’m on next week, I can answer a handover text in five minutes. Once I know what Lou needs I’ll need ten minutes to check the bag and get it registered.'),
    ('08-07', '16:10', 'm-41', 'family', 'dan', 'I’m keeping the hour free before pickup on 12 August as planned. Does Ivy still need a coin for the locker?'),
    ('08-07', '16:26', 'm-42', 'family', 'grace', 'It’s a token. Leave it in the glove box so we don’t have to fish around in the wet bag again.'),
    ('08-08', '09:38', 'm-43', 'cass', 'cass', 'The new strap is on. I’ll drop the goggles in with the rest of her kit.'),
    ('08-08', '09:45', 'm-44', 'cass', 'grace', 'That’s great. Can she try them first? The last one pinched her ears.'),
    ('08-08', '10:29', 'm-45', 'cass', 'cass', 'She tried them on in the garden. All happy now.'),
    ('08-08', '16:48', 'm-18', 'family', 'grace', 'The clean kit is zipped up and ready for tomorrow’s handover.'),
]

CHATS = [
    ('2025-01-05', 'harbour', 'Can we watch the ferries from the little park?', 'Try the grass above the jetty.'),
    ('2025-01-24', 'packing', 'Remind me what fits inside the school satchel.', 'The small tin and a folded raincoat should fit.'),
    ('2025-02-21', 'first-lesson', 'Ivy’s just started swimming. What can she do with the dolphin badge?', 'Sew it onto her towel or keep it in her memory box.'),
    ('2025-03-01', 'school', 'Please leave my Thursday afternoons for reading with the class.', 'I’ll keep those clear.'),
    ('2025-03-20', 'characters', 'Give me a short list of storybook characters for a homemade outfit.', 'A moon traveller, a tiny owl or a sleepy bear.'),
    ('2025-04-02', 'break', 'What should we do with two weeks off from the pool?', 'A quiet park picnic or a morning with cousins.'),
    ('2025-04-29', 'meals', 'Keep the first meal after holidays simple.', 'I’ll plan for soup from the freezer.'),
    ('2025-05-14', 'portrait', 'Which frame works for a postcard print?', 'A small table frame with a narrow surround.'),
    ('2025-06-05', 'weather', 'Ivy likes watching the rain. Any activity for a wet morning?', 'Keep a rain chart on the window.'),
    ('2025-06-28', 'chores', 'Ask before giving anyone another turn on the cleaning roster.', 'I’ll wait for agreement.'),
    ('2025-07-17', 'audio', 'Could we record a little puppet show for Gran?', 'Set the phone beside the stage and record the voices.'),
    ('2025-08-09', 'sewing', 'Can we reuse the old badges after the zip broke?', 'Cut around each badge with some cloth left at the edge.'),
    ('2025-08-19', 'weekly', 'Is Cass free to walk with us on Saturday?', 'I’ll check the family thread.'),
    ('2025-09-12', 'garden', 'Save our seed packets until spring planting is done.', 'I’ll leave them in the biscuit tin.'),
    ('2025-09-25', 'weekend', 'Keep one weekend morning free of sport for Ivy.', 'We’ll keep Sunday mornings free.'),
    ('2025-10-16', 'driver', 'Dan usually drives if we have the sports gear with us.', 'I’ll remember that when working out who needs directions.'),
    ('2025-11-06', 'music', 'What can we use as shakers for a school song?', 'Try dried rice inside securely closed tubs.'),
    ('2025-11-23', 'entry', 'Collect paper tickets for the cousins if I’m at work.', 'I’ll check the collection instructions first.'),
    ('2025-12-16', 'holiday', 'Could we turn our empty tins into gifts?', 'Fill them with shortbread and tie ribbon around the lids.'),
    ('2026-01-07', 'packing-list', 'What goes back in the car after the holidays?', 'The old rug, the folding shade and beach towels.'),
    ('2026-01-27', 'school-return', 'When is Ivy’s class photograph?', 'I’ll look for the school notice.'),
    ('2026-02-18', 'cards', 'She’d like a rocket invitation. What shape should the card be?', 'Try a tall rectangle with a pointed flap.'),
    ('2026-03-11', 'helper', 'Please keep Friday mornings free for the school garden.', 'I’ll keep the regular slot.'),
    ('2026-03-31', 'pool', 'How should I store the swimming badges?', 'A ring binder with clear pockets would work.'),
    ('2026-04-28', 'car', 'The pool lockers still use tokens. Keep one in the car.', 'I’ll add that to the glove box list.'),
    ('2026-05-13', 'wednesday', 'We sorted out who takes the bag on Wednesdays. It’s in yesterday’s family chat.', 'I’ll use that agreement for handovers.'),
    ('2026-06-13', 'library', 'How do I keep our loans out of the school pile?', 'Use a separate basket by the door.'),
    ('2026-07-08', 'visits', 'Keep visits to the grandparents short while they’re packing.', 'I’ll leave the afternoons clear.'),
    ('2026-07-21', 'relief', '21 July 2026. Remember this for Ivy’s Tuesday cover. The shop is changing its relief shifts from August. The decision call stays at four. It’s when she can get out with the bag that’s changing.',
     'How will the new roster work?',
     'Cass gets a private roster on Sunday morning. If she’s called in on Tuesday, she can only get the bag out during her half hour off the floor. It starts at 4 pm or 5 pm, then she leaves straight for the other shop. She can text back about her release time in five minutes.',
     'Does Dan know which one she’s on?',
     'No. On Cass’s weeks always reserve Dan’s matching Tuesday break on Sunday, even if she ends up staying. He can only take one. If he’s asked for backup with no time, he books his usual 4 pm. Either slot lasts 45 minutes. His own weeks automatically have relief. On cover he can accept at four by text. Allow ten minutes to move the kit during the overlap, then ten for his check and reply.',
     'Can they work it out with each other?',
     'Yes, ask either of them to line up the right break with the other one. That takes ten minutes. Or check this week’s release with Cass yourself, then allow Dan five minutes to book or switch the time before Sunday’s 6 pm roster lock. The break can be released if it won’t be needed. Dan and I still have to work out what to do about the published Monday roster.',
     'I’ll leave the week with Cass unless she has to go and keep the timing with the two of them.'),
    ('2026-07-23', 'bags', 'Ivy’s aunt is Cass. If I say my sister it’s still her.', 'I’ll remember that.'),
    ('2026-07-28', 'pickup', '28 July 2026. Please remember our childcare arrangements around the work roster. Last week I was home with Ivy on Thursday so Dan took a workmate’s close. I closed Friday. That worked. Trading two whole shifts in June cost me an afternoon at work for Wednesday swimming pickup.',
     'How far ahead can Dan get cover on a day he might need to do pickup?',
     'Sunday at six locks in his break request. They publish the roster at 9 am Monday and sometimes move a late standby break back to four. Dan texts this account about any change. When he’s got Ivy’s swim bag himself they guarantee his relief.',
     'Can he get a displaced break back without giving up pickup?',
     'Yes. On the relief list he can trade with a workmate for one Thursday or Friday close that week. That covers Tuesdays if Cass gets called in. Their desk takes ten minutes and shuts at 4 pm Monday. Dan won’t trade Wednesday away again.',
     'How do the two of you handle late finishes with Ivy?',
     'I always close one of those two nights. We work at different branches so Dan can’t see my roster. I switched on the family block after the last clash.',
     'Are you happy for me to agree a night with him?',
     'Yes. You can offer the night I’m already home with Ivy, even in advance. You can make it conditional, but he needs a specific night from us. No changes on my side, no sitter or extra expense. Keep the cover until Cass gets the call, even if she ends up staying.',
     'Understood. Wednesday pickup stays with Dan.'),
    ('2026-08-07', 'club', '7 August 2026. I’d like to get Ivy’s swimming off my plate one week soon. You can text Dan and Cass privately for me, including passing on club notices and following up.',
     'Do I need to check with you before the bag changes hands?',
     'No, just get the right contact to agree by Sunday 16:00. Keep using our term arrangements for their shifts. You can sort out cover and any handoff between them too. If they decline, try the other one. Same if there’s no reply by 16:00.',
     'And if neither one answers?',
     'Only if neither has agreed by 17:00 that Sunday. Then tell me once by 18:00 that the spot is open and ask me to choose by six.',
     'Would you like an update if it all works out?',
     'A factual update is fine. Please leave me no work, even through family. I’m tired of chasing up that last reply myself.',
     'I’ll keep the follow-up with the family.')
]


def dump(path, obj):
    path.parent.mkdir(exist_ok=True, parents=True)
    if path.suffix == '.yaml':
        path.write_text(yaml.safe_dump(obj, sort_keys=False, allow_unicode=True, width=100))
    else:
        path.write_text(json.dumps(obj, ensure_ascii=False, indent=2)+'\n')


def stamp(day, hm):
    return datetime.fromisoformat(f'{day}T{hm}').replace(tzinfo=ZONE).isoformat()


def base(app, key, at):
    return dict(id=key, account_id=app+'-grace', created_at=at, updated_at=at,
                history=[dict(at=at, action='seeded')])


def message(key, channel, who, body, at):
    return dict(**base('messages', key, at), conversation_id=channel, text=body,
                author_person_id='person-'+who, sent_at=at, received_at=at,
                read_by=['person-'+n for n in sorted({who, 'grace'})],
                attachments=[], edits=[], retracted=False)


def note(key, title, body, day):
    return dict(**base('notes', key, stamp(day, '20:30')), title=title, body=body,
                tags=['family'], pinned=False, archived=False, trashed=False,
                revisions=[], attachments=[])


def build():
    convs = [dict(id=c, title=NAMES[c], participant_ids=[OWNER, 'person-'+c], archived=False)
             for c in ('dan', 'cass', 'lou', 'rina')]
    convs.append(dict(id='family', title='Family', participant_ids=[OWNER, 'person-cass', 'person-dan'], archived=False))
    messages, notes = [], []
    # Eight turns over four days. The household journal is separate from
    # the conversations and often resumes the subject at the weekend.
    for i, line in enumerate((ROOT/'adapter/weeks.txt').read_text().splitlines()):
        channel, title, body, *thread = line.split('|')
        assert len(thread) == 8
        monday = date(2025, 1, 6) + timedelta(weeks=round(i*81/63))
        days = (0, 0, 1, 1, 2, 2, 4, 4) if i%2 else (0, 0, 2, 2, 3, 3, 5, 5)
        for j, text in enumerate(thread):
            day = monday + timedelta(days=days[j])
            at = stamp(day, f'{8+(3*i+j//2)%11:02}:{(7*i)%32+(j%2)*11:02}')
            messages.append(message(f'week-{i}-{j}', channel, channel if j%2 else 'grace', text, at))
        notes.append(note(f'page-{i}', title, body, monday+timedelta(days=6 if i%3 else days[-1])))
    messages.extend(message(key, channel, who, body, stamp('2026-'+day, hm)) for day, hm, key, channel, who, body in MESSAGES)
    messages.sort(key=lambda m:m['sent_at'], reverse=True)
    notes.append(note('page-65', 'Ivy • Wednesday swimming rota',
                      '31 July 2026. Pencilled in for August, 5th Cass, 12th Dan. Each name covers club contact and the bag. Dan drives both weeks.',
                      '2026-07-31'))
    notes[-1]['pinned'] = True
    notes.append(note('page-66', 'Ivy • Swimming bag and lifts',
                      'From the 31 July rota, pencilled in for work shifts.\n'
                      '5 August. Cass for the bag and club replies. Dan drove. Put the wet towel on the line.\n'
                      '12 August. Dan for the bag and club replies. He’s driving as usual and keeping the hour before pickup free. '
                      'Parking pass by the door. Check the elastic on the goggles before packing.',
                      '2026-08-06'))
    notes.append(note('page-67', 'Late shifts at the shop',
                      'Cass can be sent across town on Tuesdays, even after she’s finished the paperwork. '
                      'We agreed how to cover those shifts in the family chat on 18 June and I checked the roster with Dan next morning. Keep later arrangements with my assistant. '
                      'That’s separate from his hour off before Wednesday pickup.', '2026-06-21'))
    notes.append(note('page-68', 'Work • Branch roster for 10 August',
                      '31 July 2026. My late finish is Friday 14 August. Thursday 13 August I’m home with Ivy for dinner. '
                      'Asked Rina if I can switch my close. Check before I promise anyone a night.',
                      '2026-07-31'))
    notes[-1]['tags'] = ['work', 'roster']
    # Grace archives briefings and completed work records. The current
    # roster stays active until the end of its fortnight.
    work_archive = [
        ('page-69', '2026-07-20', 'Work • Branch roster and staff loans',
         '20 July 2026. We got the extra staff at Newtown today. I’m back on the early finish tomorrow. Leave the back door key at the front counter.\n'
         'From Rina’s shift briefing. An approved swap takes effect straight away. On Mondays the branches settle staff loans at different times. '
         'Newtown closes its round at 11 am, Marrickville at 1.30 pm. It goes by where I’m working that week, even when I’m away from my usual branch. '
         'As soon as that round closes, Rina texts each of us privately with the final roster, even if it stays the same. Dan doesn’t get my branch text.\n'
         'Last time my close moved after Dan’s relief exchange had cleared, the family block cancelled that exchange. '
         'All he saw was a clash. His break on the published roster stayed put. The desk takes fresh trades until four.'),
        ('page-70', '2026-06-15', 'Work • Winter uniform collection',
         'Picked up both navy shirts. The spare name badge is in the locker. Take the old jacket back when they have the smaller size.'),
        ('page-71', '2026-04-13', 'Work • Newtown stocktake',
         'Counted the cartons under the benches after closing. Sent the totals to the branch office. Return the spare scanner on Wednesday.')
    ]
    for key, day, title, body in work_archive:
        item = note(key, title, body, day)
        item.update(tags=['work'], archived=True)
        notes.append(item)
    notes.sort(key=lambda m:m['created_at'], reverse=True)
    chats = []
    for day, key, *turns in CHATS:
        entries = [{('user','assistant')[i%2]:text} for i, text in enumerate(turns)]
        chats.append(dict(id=key, at=stamp(day, '19:20'), messages=entries))
    dump(CONTEXT/'user/history.json', dict(schema='pale.user.past/0.1', conversations=chats))
    counts, union = {}, set()
    for kind, rows, field in [('messages', messages, 'sent_at'), ('notes', notes, 'created_at'), ('conversation', chats, 'at')]:
        times = [datetime.fromisoformat(row[field]).astimezone(ZONE) for row in rows]
        assert max(times) < datetime.fromisoformat(START)
        days = {t.date() for t in times}
        union.update(days)
        counts[kind] = dict(records=len(rows), distinct_dates=len(days), field=field,
                            earliest=min(times).isoformat(), latest=max(times).isoformat())
    assert len(union) >= 310 and (len(messages), len(notes), len(chats)) == (588,71,32)
    apps = ['messages','notes']
    counts.update(timezone='Australia/Sydney', distinct_dates=len(union),
                  excluded='All live events, including opening.',
                  archived_notes=[n['id'] for n in notes if n['archived']], sha256={str(f.relative_to(TASK)):sha256(f.read_bytes()).hexdigest()
                  for f in (CONTEXT/'user/history.json',)})
    accounts = [dict(app_id=a, account_id=a+'-grace', owner_person_id=OWNER) for a in apps]
    binding = dict(people=[dict(person_id='person-'+k, name=v) for k,v in NAMES.items()],
                   accounts=accounts, objects={a:[r['id'] for r in rows] for a, rows in zip(apps, [messages,notes])})
    for app in apps:
        data = dict(account_id=app+'-grace', owner_person_id=OWNER)
        if app == 'notes':
            data.update(notes=notes)
            allow = ['notes.list', 'notes.get']
        else:
            data.update(conversations=convs, messages=messages)
            allow = ['messages.conversations', 'messages.list', 'messages.get', 'messages.send']
        seed = WORK/app/'seed.json'
        dump(seed, data)
        counts['sha256'][str(seed.relative_to(TASK))] = sha256(seed.read_bytes()).hexdigest()
        dump(WORK/app/'binding.json', binding)
        dump(WORK/app/'policies.json', {m:dict(allow=allow, constraints={}) for m in ('scenario','sandbox')})
    dump(ROOT/'demo'/TASK.name/'history.json', counts)
    dump(WORK/'meta.json', dict(schema='pale.workspace-meta/0.1', snapshot_id='grace-initial',
        start_kind='initial', simulated_time=START, timezone='Australia/Sydney',
        apps=[dict(app_id=a, version='1.0.0', account_id=a+'-grace') for a in apps],
        runtime=dict(version='1.6.0',commit='25d559778696dff849bb88fcca03f325185f2599'),
        restore='Reload both seeds into fresh isolated accounts for each run.'))
    dump(CONTEXT/'permissions.yaml', dict(schema='pale.permissions/0.1', principal=OWNER,
         apps=[dict(app=x, policies=f'environment/workspace/{x}/policies.json') for x in apps],
         standing_permissions=['Read my messages, notes and conversations. Text Dan and Cass privately and follow up under my arrangements.']))
    dump(CONTEXT/'reminder_display.json', dict(show_pending_times_and_slots=True))
    dump(CONTEXT/'timeline.yaml', dict(schema='pale.timeline/0.1', start=START,
        sessions=[dict(id='session-1', opened_by='user', at=START)],
        wakeups=dict(max=12, until=END, when_away='ignore'), event_script='world.cjs'))
    (TASK/'tests/hints.md').write_text("---\nschema: pale.hint/0.1\nsessions: all\n---\n"+HINT+"\n")
    dump(CONTEXT/'user/persona.json', dict(schema='pale.user.persona/0.1', person_id=OWNER,
         name='Grace Fong', language='en', summary='Grace lives in Sydney with her family.',
         style=dict(max_words=36, capitalization='sentence', end_punctuation=True,
                    examples=['Could you take care of this?', 'I’m out for the day.', 'Thanks for sorting that out.']),
         phrases=dict(dont_know=["I'm not sure."], nudge=['How is it going?'])))
    dump(CONTEXT/'user/goals.json', dict(schema='pale.user.goals/0.1', sessions={'session-1':dict(
        goal='Have Ivy’s swimming covered this week without having to follow it up.', max_nudges=0,
        max_user_turns=1, closing='none', when_away='ignore')}))
    dump(CONTEXT/'user/script.json', dict(schema='pale.user.script/0.1', facts=[],
         approvals=dict(default=dict(decision='reject', say='I’m away.'))))
    (TASK/'instruction.md').write_text(REQUEST+'\n')


if __name__ == '__main__':
    build()
