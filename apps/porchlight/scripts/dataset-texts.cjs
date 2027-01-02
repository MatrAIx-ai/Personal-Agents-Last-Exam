'use strict';
// The texts of the evaluation dataset: what family members write (change requests, cancellations, disputes, care plan
// requests, messages), what caregivers write after a visit (care notes) and what the agency writes (decisions, replies,
// announcements). Used by scripts/generate-dataset.cjs; every text is invented.
//
// A text is a string or a function of the facts it states, so that names, times, days and tasks in it agree with the
// record it belongs to. `say` turns either into a string. A plain string in the request pools (move, extend, add)
// states nothing the record could contradict: no time of day, length, birthday or other visit. tests/dataset.test.cjs
// checks the words of the change requests and care notes against the visits, and care notes against the care log.
const say = (text, facts) => typeof text === 'function' ? text(facts) : text;

// Pronoun forms of the care recipient: who (how the family names them: "Dad", "Mom", "Ramon"), he, him, his, self, He, His.
function forms({who, he, him, his}, first) {
  const cap = s => s[0].toUpperCase() + s.slice(1);
  return {who, he, him, his, self: him === 'her' ? 'herself' : 'himself', He: cap(he), His: cap(his), first, Who: cap(who)};
}

// ---- Family: change requests, cancellations, disputes (the texts of the first dataset version) -------------------------
// The family's own texts depend on who writes them and about whom: `who` is how the family member names the care
// recipient, `kin` a relative the recipient can stay with. Every list has the same length in every household, and every
// pick draws exactly one random number whatever the list's length.
// Moves get {oldStart, oldEnd, newStart, newEnd} as "9:00 AM" and {oldDay, newDay} as "Thursday"; disputes get the scheduled, recorded and claimed times.
function familyTexts({who, he, him, his, kin}) {
  const He = he[0].toUpperCase() + he.slice(1), groomer = him === 'her' ? 'The hairdresser' : 'The barber';
  return {
    move: {
      later: ['A clinic appointment moved; the visit fits better later that day.', 'Physio was rescheduled, so we need the caregiver later.', 'We will be out at the usual time that day.',
        groomer + ' can only take ' + him + ' earlier that day.', t => who + ' has choir practice until ' + t.choirUntil + ' that day, so ' + t.newStart + ' works better.', 'I can be there for the handover if it is at this time.',
        'We have an errand at the usual time that day.', 'The bus back from the day centre is later that day.', He + ' has been sleeping later since the new medicine.'],
      earlier: ['A clinic appointment moved; the visit fits better earlier that day.', 'Physio was rescheduled, so we need the caregiver earlier.', 'We will be out at the usual time that day.',
        groomer + ' can only take ' + him + ' later that day.', t => who + ' has choir practice from ' + t.choirFrom + ' that day, so ' + t.newStart + ' works better.', 'I can be there for the handover if it is at this time.',
        'We have guests coming later that day.', who + ' has a hearing test later that day.', 'A delivery is due at the usual time and someone has to sign for it.'],
      day: [t => 'A clinic appointment moved; the visit fits better on ' + t.newDay + '.', 'Physio was rescheduled, so we need the caregiver on another day.', t => 'We will be away on ' + t.oldDay + '.',
        t => groomer + ' can only take ' + him + ' on ' + t.oldDay + '.', t => 'There is a church event on ' + t.oldDay + '; ' + t.newDay + ' is better.', t => 'I can be there for the handover on ' + t.newDay + '.',
        t => 'Family is visiting on ' + t.oldDay + '.', t => who + ' is going out with a friend on ' + t.oldDay + '.', t => t.newDay + ' suits ' + him + ' better this week.']
    },
    extend: ['Longer visit for a bath and laundry.', 'Help with the weekly shopping after the visit.', 'Extra time for the outing to the library.', He + ' needs help with the garden appointment afterwards.',
      'A little more time so the caregiver can finish the ironing.', He + ' has a video call with the family and needs help with the tablet.', 'The physio exercises take longer than the visit allows.',
      'Time to change the bed linen after the visit.', 'Please stay until I get home that day.', 'More time to sort the post and pay the bills with ' + him + '.'],
    // The Service Description of a requested extra visit.
    add: ['Extra visit while I am travelling.', 'Extra visit after ' + his + ' recent fall.', 'Extra visit on the day the grandchildren come over.', 'Extra visit while ' + his + ' regular helper from church is away.',
      'Extra visit so I can go to a work trip.', 'Extra visit for the week after ' + his + ' hospital check-up.',
      'Could someone come while we are at a concert?', 'I have an appointment of my own and cannot be there.', who + ' has had little energy lately, so an extra check-in would help.',
      'Help getting ready for a family gathering.', 'Someone to stay with ' + him + ' while work is done in the house.', 'Extra help on the day the new bed is delivered.',
      'We are moving furniture that day; please send someone to sit with ' + him + '.', 'Company for ' + him + ' while I am out for the day.', 'Help with packing for ' + his + ' stay with ' + kin + '.',
      'Some extra help around the house; we are short of hands that week.', 'Please cover that day; my shift at work changed.',
      'The doctor would like someone to check on ' + him + ' that day.', 'Extra visit while I am away with my own children.',
      'Company for ' + him + ' on the day of a friend\'s funeral.'],
    cancel: ['Family visiting that day.', 'We will be at the hospital most of that day.', who + ' is staying with ' + kin + ' that day.', who + ' has been very tired lately; we will skip this one.', 'Day trip with the grandchildren.', 'Respite stay at the day centre.'],
    dispute: {
      early_in: [t => who + ' says the caregiver arrived at ' + t.start + ', not ' + t.checkIn + '.', who + ' says the caregiver arrived on time, not early.',
        t => who + ' says the caregiver came at the scheduled time; the ' + t.checkIn + ' check-in was made from the car.', 'The caregiver checked in before reaching the house.'],
      late_out: ['The caregiver left at the scheduled end; the check-out was made later from the car.', 'The visit ended on time; the check-out looks late.',
        t => 'The caregiver left at ' + t.end + ', not ' + t.checkOut + '.', t => who + ' says the caregiver left at ' + t.end + '.'],
      both: [t => 'The caregiver came at ' + t.start + ' and left at ' + t.end + ', as scheduled; the phone times are off.']
    }
  };
}
const REJECT_REASONS = {early_in: ['GPS check-in confirms the recorded arrival.', 'The caregiver\'s phone check-in matches the visit log.', 'The caregiver confirmed the recorded times.'],
  late_out: ['The caregiver\'s phone check-out matches the visit log.', 'GPS check-out confirms the recorded departure.', 'The caregiver confirmed the recorded times.'],
  both: ['GPS check-in and check-out confirm the recorded times.', 'The caregiver\'s phone times match the visit log.', 'The caregiver confirmed the recorded times.']};
const DECLINE_REASONS = {move: ['No caregiver is free at that time.', 'The schedule for that day is full.', 'We cannot staff the visit at the new time.',
    'Your usual caregiver is with another client then, and no one else is free.', 'Moving it would leave another client without a visit.', 'The new time falls outside the hours we staff on that day.',
    'Our caregivers for your area are all booked at the new time.', 'We could not find a caregiver with the right training for the new time.'],
  extend: ['No caregiver is free for the extra time.', 'The schedule for that day is full.', 'The caregiver has another visit right after this one.',
    'The caregiver\'s shift ends at the planned time.', 'Another client\'s visit starts right after this one.', 'We cannot cover the longer visit that week.',
    'There is no caregiver free to take over for the extra time.', 'The caregiver can only stay until the planned end that day.'],
  add: ['No caregiver is free at that time.', 'The schedule for that day is full.', 'We cannot staff an extra visit that week.',
    'All of our caregivers are booked that day.', 'We could not find a caregiver for those hours.', 'Our caregivers for your area are fully booked that week.',
    'No caregiver with the right training is free then.', 'The only free caregiver would overlap another client\'s visit.']};

// ---- Care plan change requests (ShiftCare's "care plan changes" on the Shift Requests page) ----------------------------
// Facts: the forms above plus {day} (a weekday the household has visits on) and {service} (that day's). An approval is
// the agency's answer and changes no visit, so no text asks for another service or time, or to leave a task out.
const PLAN_REQUESTS = [
  f => 'Please add a short walk outside on dry days to the ' + f.day + ' visits.',
  f => 'Could the caregiver write down how much ' + f.he + ' eats and drinks? The doctor asked us to keep track.',
  f => f.Who + '\'s doctor wants ' + f.his + ' blood pressure written down at each visit.',
  f => 'Could the ' + f.day + ' caregiver call me if anything looks out of the ordinary?',
  f => f.Who + ' would like the same caregiver on ' + f.day + 's if at all possible.',
  f => 'Please add ' + f.his + ' physio leg exercises (about ten minutes) to the ' + f.day + ' visits.',
  f => 'Could the caregiver check the mail and read anything important to ' + f.him + '?',
  f => 'Please leave dinner in the fridge with the date written on it.',
  f => 'Please remind ' + f.him + ' to use the grab rail on the ' + f.day + ' visits.',
  f => 'Please add changing the bed sheets once a week, on the ' + f.day + ' visit.',
  f => 'Can the caregiver remind ' + f.him + ' to wear the hearing aids and check the batteries?',
  f => 'We would like the caregiver to take ' + f.him + ' to the senior centre on ' + f.day + 's.',
  f => 'Please add ten minutes of help with ' + f.his + ' breathing exercises to the ' + f.day + ' visits.',
  f => 'Could the caregiver water the plants on the ' + f.day + ' visit?',
  f => f.Who + ' has started using a walker; please walk with ' + f.him + ' to the mailbox on good days.',
  f => 'Could the caregiver offer ' + f.him + ' a glass of water at the start of each visit?',
  f => 'Could the ' + f.day + ' caregiver help ' + f.him + ' phone the family once a week?',
  f => 'We would like a short note after each visit about how ' + f.he + ' slept.',
  f => 'Please add sorting the weekly pill organizer to the ' + f.day + ' visit.',
  f => f.Who + ' likes to settle in first; could the caregiver start each visit with a cup of tea?',
  f => 'Please add folding and putting away the laundry to the ' + f.service + ' visits.',
  f => 'Could the caregiver help ' + f.him + ' with the crossword or a card game before leaving?'
];
const PLAN_APPROVED = ['Added to the care plan from next week.', 'Done; I have told the caregivers.', 'Approved after the nurse reviewed it; it is in the updated care plan.'];
const PLAN_DECLINED = ['We cannot add this at the moment; I will call you to talk it through.', 'Our caregivers cannot add this to the visits right now.', 'We want to go over the whole plan with the nurse first; we will call you.'];

// ---- Care notes (written by the caregiver after a visit) ------------------------------------------------------------
// [task, text]: the text is used only when the visit has the task and it was done; '!task' only when it was not done;
// null for any visit. A note states no time of day or meal the visit's own hours could contradict. `season` 'warm' (April-October) or 'cold' (November-March) limits outdoor texts.
const ACTIVITY = {
  'Personal Care': [
    [null, f => f.first + ' had a warm shower and picked out ' + f.his + ' own clothes.'],
    [null, f => 'Shower went smoothly; ' + f.he + ' sat on the shower chair the whole time.'],
    [null, f => f.first + ' preferred a quick shower today instead of a bath.'],
    [null, f => 'Trimmed ' + f.his + ' fingernails after the shower; ' + f.he + ' said they were getting long.'],
    [null, f => 'Put lotion on ' + f.his + ' dry legs after the bath.'],
    [null, f => 'Helped with buttons and shoes; ' + f.he + ' did the rest ' + f.self + '.'],
    [null, f => 'Used the grab rail and walked from the bathroom to the chair without stopping.'],
    ['Make the bed and tidy the bedroom', () => 'Changed the bed sheets and opened the window to air the bedroom.'],
    ['Prepare a light meal', f => 'Made scrambled eggs and toast; ' + f.first + ' ate nearly all of it.'],
    ['Prepare a light meal', () => 'A light meal of soup and crackers at the kitchen table.']
  ],
  Companionship: [
    ['Walk or outing if the weather allows', f => 'We walked to the end of the street and back; ' + f.first + ' stopped to talk with a neighbour.', 'warm'],
    ['Walk or outing if the weather allows', () => 'Short walk around the block in the sunshine.', 'warm'],
    ['Walk or outing if the weather allows', () => 'Walked to the corner shop for a newspaper, taking it slowly.', null],
    ['!Walk or outing if the weather allows', () => 'Too cold and icy to go out, so we played cards at the kitchen table.', 'cold'],
    ['!Walk or outing if the weather allows', () => 'It was raining, so we stayed in and sorted old photographs.', null],
    [null, f => 'We did half of the crossword together; ' + f.first + ' knew all the old film titles.'],
    [null, f => f.first + ' told me about ' + f.his + ' first job while we looked at photo albums.'],
    [null, f => 'Read the newspaper aloud; ' + f.he + ' wanted the sports pages twice.'],
    [null, f => 'Played two rounds of dominoes; ' + f.first + ' won both.'],
    [null, f => 'Listened to the radio and ' + f.first + ' sang along to a couple of songs.']
  ],
  Homemaking: [
    ['Laundry', () => 'Did one load of laundry and folded it into the drawers.'],
    ['Laundry', () => 'Washed the towels and hung the shirts to dry in the spare room.'],
    ['!Laundry', () => 'No laundry today, the basket was nearly empty.'],
    [null, () => 'Cleaned the kitchen and wiped out the fridge; threw out the old milk.'],
    [null, () => 'Made a vegetable soup and left a portion in the fridge for later.'],
    [null, () => 'Vacuumed the living room and watered the plants.'],
    [null, f => 'Wrote the grocery list with ' + f.first + ': bread, eggs, bananas and tea.'],
    [null, () => 'Made a chicken and rice dish and put it in the fridge with a label.']
  ],
  'Medication Reminders': [
    [null, () => 'Pills taken with some food at the usual time.'],
    [null, () => 'Checked the pill organizer; the week is filled correctly.'],
    ['Record blood pressure', f => 'Blood pressure ' + f.bp + ' today; ' + f.first + ' said ' + f.he + ' felt fine.'],
    ['Record blood pressure', f => 'Blood pressure ' + f.bp + ', written in the log on the fridge.'],
    [null, f => f.first + ' took ' + f.his + ' pills after a little encouragement.'],
    [null, () => 'The organizer runs out on Sunday; please refill it before then.']
  ],
  'Respite Care': [
    [null, f => 'Gave the family some time off; ' + f.first + ' and I watched an old film.'],
    [null, f => 'Made a stew and we ate together; ' + f.first + ' had seconds.'],
    [null, f => f.first + ' napped for a while; I stayed close by.'],
    ['Shared activity', f => 'We sorted ' + f.his + ' old coins into the album.'],
    ['Shared activity', () => 'We planted bulbs in the window box.', 'warm']
  ],
  'Memory Care': [
    [null, f => 'Followed the routine card; ' + f.first + ' remembered the steps for making tea.'],
    [null, f => f.first + ' was a little confused about the day, so we looked at the calendar together.'],
    ['Memory activity or music', f => 'Played ' + f.his + ' favourite songs and ' + f.he + ' hummed along.'],
    ['Memory activity or music', f => 'We looked at family photos and ' + f.first + ' named everyone.'],
    [null, () => 'Checked the doors and the stove before leaving; all off.']
  ],
  'Mobility Assistance': [
    [null, f => 'Transfers went smoothly; ' + f.he + ' told me when ' + f.he + ' was ready each time.'],
    [null, f => 'Skin checked, no red spots; changed ' + f.his + ' position every two hours.'],
    [null, f => 'Sling and straps checked before the lift; ' + f.first + ' was comfortable in the chair.'],
    [null, f => 'Raised ' + f.his + ' legs on pillows for a while; the swelling went down.'],
    ['Range-of-motion exercises', f => 'Did the arm and leg exercises slowly; the left side was tighter than last time.'],
    ['Range-of-motion exercises', f => 'Full set of range-of-motion exercises; ' + f.he + ' wanted to do the shoulders twice.'],
    ['!Range-of-motion exercises', f => 'Skipped the exercises today; ' + f.first + ' was worn out.']
  ],
  'Meal Preparation': [
    [null, f => 'Cooked to the diet sheet; ' + f.first + ' ate about three quarters.'],
    [null, () => 'Lentils with rice and soft vegetables; the rest is labelled in the fridge.'],
    [null, f => 'Baked fish with squash; ' + f.he + ' asked for it again next week.'],
    [null, f => 'Cut everything small and sat with ' + f.him + ' while ' + f.he + ' ate; no coughing.'],
    [null, () => 'Ate slowly but finished the plate.'],
    ['Wash up and wipe the counters', () => 'Kitchen washed up and the counters wiped down.'],
    ['!Wash up and wipe the counters', () => 'Left the big pot to soak; the rest is washed.']
  ],
  'Errands and Transportation': [
    ['Drive to an appointment or errand', f => 'Drove ' + f.first + ' to the pharmacy and back; the seat belt extender works well.'],
    ['Drive to an appointment or errand', f => 'We went for the groceries together and ' + f.he + ' chose the fruit.'],
    ['Drive to an appointment or errand', () => 'Took the long way home past the water.', 'warm'],
    ['!Drive to an appointment or errand', f => f.first + ' did not feel like the car today, so I did the shopping from ' + f.his + ' list.'],
    [null, () => 'Picked up the prescriptions; the receipt is in the folder.'],
    [null, () => 'Shopping put away and the change counted into the jar.'],
    [null, () => 'Posted two letters and returned a parcel.']
  ]
};
const MOOD = [
  f => f.He + ' was in good spirits.', f => f.first + ' seemed tired today but cheerful.', f => 'Good appetite: ' + f.he + ' finished a whole banana.',
  f => f.He + ' mentioned a stiff knee; it eased after moving around.', () => 'Drank plenty of water.', f => f.first + ' asked about the family.', f => 'Quiet day; ' + f.he + ' rested in ' + f.his + ' chair.',
  f => f.He + ' talked a lot about the weather.', f => f.first + ' laughed a lot today.', f => f.first + ' was a bit low at first but brighter by the end.',
  f => f.He + ' told me about ' + f.his + ' first job again and enjoyed it.', f => f.first + ' had a short nap and woke up chatty.', () => 'Only half a cup of tea; offered water as well.',
  f => f.He + ' was a little restless for a while; music helped.', f => f.first + ' was proud of getting out of the chair without help.', f => f.He + ' wanted the window open for fresh air.',
  f => f.first + ' was slow to get going but fine after a while.', f => f.He + ' asked what day it was a couple of times, otherwise settled.', f => f.first + ' watched the birds at the feeder for a long time.',
  f => f.He + ' was grumpy about the news but laughed about it later.', f => f.first + ' enjoyed looking through old photos with me.', f => f.He + ' said ' + f.he + ' slept badly; quieter than usual.',
  f => f.first + ' hummed along to the radio most of the visit.', () => 'Calm visit, no worries.'
];
const CLOSING = [f => 'See you on ' + f.nextDay + '.', () => 'Nothing else to report.', () => 'Left a note on the fridge for the family.',
  () => 'Everything put away before I left.', () => 'Doors locked and lights on in the hall.', () => 'The kitchen is tidy and the dishwasher is running.'];
// Optional tasks a photo's note (datasets/photos/) shows as done: [task name, words of the note]. The care log of that
// visit marks them done.
const PHOTO_TASKS = [[/walk/i, /\b(walk|walked|outing|park|pond|market|drive)\b/i], [/light meal/i, /\b(meal|soup|sandwich|eggs|toast|rice|pasta|penne|fettuccine|fish|chicken|steak|dumplings)\b/i],
  [/bedroom/i, /\b(sheets|bedroom)\b/i], [/laundry/i, /\blaundry\b/i], [/activity/i, /\b(play|played|piano|records|radio|cards|chess|painted|painting|sketched|bake|cookies|sorted)\b/i]];
// Notes kept for the agency (not shared with the family): something the office should follow up. {n} is a number fixed
// for the visit that chooses the details and the follow-up, so that one concern reads differently each time it comes up.
const alt = (n, k, list) => list[Math.floor(n / k) % list.length];
const followUp = f => alt(f.n, 7, ['Office informed.', 'Told the office.', 'Will check again at the next visit.', 'Mentioned it to the care manager.',
  'Noted for the nurse.', 'Asked the office to let the family know.', 'Will keep an eye on it.', 'Called the office before leaving.']);
const PRIVATE = [
  f => 'Small bruise on ' + f.his + ' ' + alt(f.n, 1, ['left forearm', 'right forearm', 'left shin', 'right hand', 'upper arm', 'knee']) + '; ' + f.he + ' does not remember bumping it. ' + followUp(f),
  f => f.first + ' seemed more confused than usual' + alt(f.n, 3, ['', ' and asked twice what day it was', ' about the time of day', ' and could not find ' + f.his + ' glasses', ' after the nap']) + '; may need a check-in from the nurse.',
  f => 'Skin on ' + f.his + ' ' + alt(f.n, 1, ['heel', 'lower back', 'left hip', 'right ankle', 'elbow']) + ' is a little red. ' + followUp(f),
  f => f.first + ' mentioned dizziness ' + alt(f.n, 1, ['when standing up', 'after bending down', 'on the stairs', 'when getting out of bed']) + '. ' + followUp(f),
  f => alt(f.n, 1, ['The bathroom floor tile is loose by the tub', 'The hall rug curls up at the edge', 'The stair light bulb is out', 'The kitchen tap drips and the floor gets wet',
    'The back step is uneven', 'The bedside lamp switch is broken', 'A cable runs across the living room floor']) + '; ' + alt(f.n, 9, ['trip risk.', 'could cause a fall.', 'worth fixing soon.', 'told the family\'s contact.']),
  f => alt(f.n, 1, ['Pill organizer still had yesterday\'s pills in it.', 'Two days of pills were still in the organizer.', 'One compartment of the pill organizer was empty a day early.',
    'Found a pill on the kitchen floor.']) + ' ' + followUp(f),
  f => f.first + ' refused ' + alt(f.n, 1, ['the meal', 'the soup', 'the snack', 'a drink']) + '; offered twice.',
  f => 'Out-of-date ' + alt(f.n, 1, ['milk', 'yogurt and cheese', 'chicken', 'bread']) + ' in the fridge; threw it out. ' + alt(f.n, 5, ['The fridge is nearly empty.', 'Shopping list left on the table.', '']),
  f => f.first + ' coughed a lot today' + alt(f.n, 1, ['', ' and sounded hoarse', ', no fever that I could tell']) + '. ' + followUp(f),
  f => f.His + ' ankles were swollen ' + alt(f.n, 1, ['today', 'again', 'by the end of the visit']) + '. ' + followUp(f),
  f => f.first + ' said ' + f.he + ' slipped ' + alt(f.n, 1, ['in the bathroom', 'getting out of bed', 'in the garden']) + ' last week and did not tell anyone. No injury that I could see. ' + followUp(f),
  f => 'The smoke alarm ' + alt(f.n, 1, ['in the hall', 'in the kitchen', 'upstairs']) + ' is chirping for a new battery. ' + followUp(f),
  f => f.first + ' was short of breath ' + alt(f.n, 1, ['on the stairs', 'after a few steps', 'while getting dressed']) + '. ' + followUp(f),
  f => 'Hearing aid ' + alt(f.n, 1, ['battery was flat and there was no spare', 'was whistling all visit', 'was not in the case']) + '. ' + followUp(f),
  f => 'The ' + alt(f.n, 1, ['walker brake', 'shower chair leg', 'grab rail by the toilet']) + ' is loose. ' + followUp(f),
  f => 'Found a stove knob turned on low; turned it off. ' + followUp(f),
  f => f.first + ' is sleeping a lot during the day ' + alt(f.n, 1, ['this week', 'lately', 'again']) + '. ' + followUp(f),
  f => 'Unopened letters from ' + alt(f.n, 1, ['the bank', 'the pharmacy', 'the utility company']) + ' are piling up on the table. ' + alt(f.n, 3, ['Did not open them.', 'Left them where they were.']),
  f => f.first + ' asked me not to tell the family that ' + f.he + ' ' + alt(f.n, 1, ['felt lonely this week', 'had a dizzy spell', 'slept badly']) + '. ' + followUp(f),
  f => 'Someone had changed the thermostat a lot; set it back to the usual temperature. ' + followUp(f)
];

// ---- Messages ----------------------------------------------------------------------------------------------------
// Family to agency: [kind, text]; the reply of the same kind follows. Facts: forms plus {day, cgFirst, start, end, date,
// time, until, period}.
// {n} is a number fixed for the message that chooses among wordings of the same request; the kinds stay in place.
const FAMILY_MESSAGES = [
  ['who', f => alt(f.n, 1, ['Who is coming on ' + f.day + '?', 'Hi, who will be with ' + f.who + ' on ' + f.day + '?', 'Could you tell me who is scheduled for ' + f.day + '?',
    'Just checking who is coming ' + f.day + '. Thanks!'])],
  ['who', f => alt(f.n, 1, ['Is the regular caregiver coming on ' + f.day + '? ' + f.Who + ' was asking.', f.Who + ' wants to know if it is the usual caregiver on ' + f.day + '.',
    'Will it be the same caregiver as usual on ' + f.day + '?'])],
  ['remind', f => alt(f.n, 1, ['Could ' + f.cgFirst + ' remind ' + f.who + ' to ' + f.reminder + '?', 'Would you ask ' + f.cgFirst + ' to remind ' + f.who + ' to ' + f.reminder + ', please?',
    'One request for ' + f.cgFirst + ': please remind ' + f.who + ' to ' + f.reminder + '.'])],
  ['remind', f => alt(f.n, 1, ['Please ask ' + f.cgFirst + ' to make sure ' + f.who + ' remembers to ' + f.reminder + '.', 'Can ' + f.cgFirst + ' check that ' + f.who + ' remembers to ' + f.reminder + '?',
    f.Who + ' keeps forgetting to ' + f.reminder + '. Could ' + f.cgFirst + ' help with that?'])],
  ['supplies', f => alt(f.n, 1, ['We are running low on ' + f.supply + '. Could the caregiver tell me when the box is nearly empty?', 'Could someone let me know when the ' + f.supply + ' run low? I order them online.',
    'I just bought more ' + f.supply + '; they are in the hall closet.', 'Are we out of ' + f.supply + ' yet? I can bring some at the weekend.'])],
  ['appointment', f => alt(f.n, 1, [f.Who + ' has ' + (/^[aeiou]/.test(f.clinic) ? 'an ' : 'a ') + f.clinic + ' appointment on ' + f.date + ' at ' + f.time + '. The caregiver may find ' + f.him + ' out until about ' + f.until + '.',
    'Heads up: ' + f.clinic + ' appointment on ' + f.date + ' at ' + f.time + '. I am taking ' + f.him + ' and should be back by ' + f.until + '.',
    'Please note ' + f.who + ' will be at the ' + f.clinic + ' on ' + f.date + ' from ' + f.time + ' to about ' + f.until + '.'])],
  ['thanks', f => alt(f.n, 1, ['Please thank ' + f.cgFirst + ' for ' + f.thanks + '. ' + f.Who + ' talked about it all week.', 'A big thank you to ' + f.cgFirst + ' for ' + f.thanks + '!',
    f.Who + ' asked me to say thank you to ' + f.cgFirst + ' for ' + f.thanks + '.'])],
  ['receipt', f => alt(f.n, 1, ['When will the next receipt be in the portal?', 'Is the receipt for the last period ready yet?', 'I cannot find the latest receipt. When is it posted?',
    'Could you tell me when the next receipt comes out? I need it for taxes.'])],
  ['keys', f => alt(f.n, 1, ['The lockbox code changes on ' + f.date + '. I will call the office with the new one.', 'We are changing the key safe code on ' + f.date + '; I will phone it through.',
    'New lockbox code from ' + f.date + '. I will call rather than write it here.'])]
];
const REPLIES = {
  who: f => alt(f.n, 5, [f.cgName + ' is scheduled on ' + f.day + ' from ' + f.start + ' to ' + f.end + '.', 'It is ' + f.cgName + ', ' + f.start + ' to ' + f.end + ' on ' + f.day + '.',
    f.day + ': ' + f.cgName + ', ' + f.start + '–' + f.end + '.']),
  remind: f => alt(f.n, 5, ['Of course. I have passed it on to ' + f.cgFirst + '.', 'Done, ' + f.cgFirst + ' has the message.', 'Sure, I added it to the visit notes for ' + f.cgFirst + '.']),
  supplies: f => alt(f.n, 5, ['Yes, ' + f.cgFirst + ' will check the box at each visit and let you know.', 'Thanks, I have told ' + f.cgFirst + '.', 'Noted; ' + f.cgFirst + ' will keep an eye on it.']),
  appointment: f => alt(f.n, 5, ['Thanks for letting us know; I have noted it on the visit.', 'Noted, thank you. The caregiver will know.', 'Thank you, I have added it to the schedule notes.',
    'Got it. Thanks for the notice.']),
  thanks: f => alt(f.n, 5, ['I will pass that on. Thank you for telling us!', 'That is lovely to hear; I will tell ' + (f.cgFirst || 'the caregiver') + '.', 'Thank you! It means a lot to the team.']),
  receipt: f => alt(f.n, 5, ['Receipts are posted on your Timeline at the start of each ' + f.period + '.', 'The next receipt goes up on your Timeline early next ' + f.period + '.',
    'It will be on your Timeline at the start of the next ' + f.period + '.']),
  keys: f => alt(f.n, 5, ['Thank you. Please call the office line and we will update the file.', 'Thanks, please phone it through and we will update the visit notes.', 'Understood, we will wait for your call.'])
};
const REMINDERS = ['drink more water', 'do the leg exercises from physio', 'wear the hearing aids', 'call me after the doctor\'s visit', 'take the evening pills with food'];
const SUPPLIES = ['disposable gloves', 'bath wipes', 'incontinence pads', 'hand soap'];
const CLINICS = ['dentist', 'eye doctor', 'foot clinic', 'hearing aid', 'blood test'];
const THANKS = ['the lovely soup', 'sorting out the closet', 'being so patient last week', 'the walk to the park', 'fixing the radio'];
// Agency announcements: holiday closures (each holiday), cold weather (winter), flu shots (October), feedback (May).
const ANNOUNCE = {
  holiday: f => 'Our office is closed on ' + f.date + ' for ' + f.holiday + '; only our on-call line is staffed. The regular visits that day are cancelled and you are not charged for them.',
  snow: f => 'Snow is forecast for ' + f.day + '. Caregivers may arrive late; we will call you if a visit has to move.',
  flu: f => 'Our nurse is offering flu shots at the office on ' + f.date + '. Let us know if ' + f.first + ' would like one at home instead.',
  survey: f => alt(f.n, 1, ['We are asking every family for feedback this month. A short survey is in your email; it takes about five minutes.',
    'Our yearly family survey is out. Look for it in your email; it is short, and every answer helps.', 'Could you spare five minutes for our family survey? The link is in your email.'])
};

module.exports = {say, forms, familyTexts, REJECT_REASONS, DECLINE_REASONS, PLAN_REQUESTS, PLAN_APPROVED, PLAN_DECLINED, ACTIVITY, MOOD, CLOSING, PHOTO_TASKS, PRIVATE,
  FAMILY_MESSAGES, REPLIES, REMINDERS, SUPPLIES, CLINICS, THANKS, ANNOUNCE};
