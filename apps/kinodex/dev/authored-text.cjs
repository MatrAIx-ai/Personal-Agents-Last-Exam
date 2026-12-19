'use strict';
// Hand-written text for dev/build-fixtures.cjs and dev/build-dataset.cjs: review authors with their habits, and the
// sentences the synthetic reviews are written from. The catalog is real (data/real/), so the sentences give opinions
// only, never a plot point. Every sentence is used at most twice in a dataset (the generators count them), so these
// lists set how much text can be written, not a template that repeats.

// ---- Review authors: handle and habits. s/m/l = short, medium or long reviews; w = writes in lower case;
// x = exclamation marks; o = opens with when and how they watched; b = British spelling. ----
const AUTHORS = [['reelwren', 'mo'], ['nightowlfilms', 'lo'], ['quietrowseat', 'mob'], ['saltwatercritic', 'l'], ['tallgrassviewer', 'sw'], ['balconyfront', 'mo'],
  ['popcornledger', 'sx'], ['thirdactdan', 'm'], ['lanternreader', 'lob'], ['harbourreels', 'mb'], ['midweekmatinee', 'mo'], ['filmfolder', 's'], ['castlistcass', 'mx'],
  ['lowlightlou', 'sw'], ['creditsroll', 'm'], ['secondreel', 'lo'], ['orchardcinema', 'mob'], ['matineemargo', 'mo'], ['framebyfrank', 'l'], ['tidaltv', 'sw'],
  ['beatrix_watches', 'mo'], ['cinemaclub_kev', 'sx'], ['dvdshelfdiaries', 'lob'], ['frontrowfern', 'mx'], ['gus_at_the_pictures', 'lo'], ['hollywoodnobody', 'sw'],
  ['idlewildviews', 'm'], ['jojoreviews', 'sx'], ['kat_kino', 'mb'], ['leftfieldlena', 'l'], ['mostlymonsters', 'sw'], ['nanaflix', 'mo'], ['oldmovieowen', 'lob'],
  ['pilotlightpix', 'm'], ['quinnsquickies', 's'], ['rainydaycinema', 'mob'], ['subtitlesam', 'l'], ['twopointfive', 's'], ['umbrellafilms', 'mo'], ['vhs_vera', 'swx'],
  ['wideshotwill', 'l'], ['yesmoviesyes', 'sx'], ['zoetrope_z', 'm'], ['anna_in_the_dark', 'lo'], ['benchseatbilly', 'sw'], ['clapperboardclara', 'mb'],
  ['dollyzoomdev', 'm'], ['endcredits_ed', 'lo'], ['flickerfiona', 'mx'], ['grindhousegrace', 'sw'], ['halfstarharry', 's'], ['intermission_ian', 'mob'],
  ['jumpcutjess', 'm'], ['kinokrista', 'lb'], ['longtakelaszlo', 'l'], ['mise_en_marcus', 'lo'], ['noirnina', 'mw'], ['outtakeollie', 'sx'], ['projectionpete', 'mob'],
  ['quietcarqueenie', 'm'], ['rewindrosa', 'mo'], ['slowburnsol', 'l'], ['trailertess', 'sx'], ['usherette_una', 'mob'], ['voiceovervic', 'm'], ['widescreenwanjiru', 'lo'],
  ['xenia_sees', 'sw'], ['yearofcinema24', 'mo'], ['zigzagzach', 'sx'], ['arthouse_aoife', 'lb'], ['boxsetbrendan', 'mo'], ['couchpotatocora', 'swx']];

// ---- Review openings: [time of day the viewing starts from, sentence, condition]. Conditions: any, weekday,
// weekend, summer, winter, premiere (a film in its first two weeks), opening (first three days), cinema (a
// film in its first two months), series_premiere, arrival (just added to a streaming service), old (eight or
// more years old), yesterday, family. ----
const OPENERS = [
  ['any', 'Watched it on {day}, {md}.', 'any'], ['any', '{md}: a long-delayed watch from my list.', 'any'], ['any', 'Finally got round to it on {md}.', 'any'],
  ['any', 'Saw it on {md} on a friend\'s recommendation.', 'any'], ['any', 'Caught it on {day} ({md}).', 'any'], ['any', 'Put it on with a pot of tea on {md}.', 'any'],
  ['any', 'Third attempt at this one, finished on {md}.', 'any'], ['any', 'Watched on the sofa with the cat, {day} {md}.', 'any'], ['any', 'First watch, {md}.', 'any'],
  ['any', 'Day off work on {day} {md}, so I finally watched this.', 'weekday'], ['any', 'Watched it on my laptop on a train, {md}.', 'any'],
  ['any', 'Sick in bed on {md}; this kept me company.', 'any'], ['any', 'On {md} I went in knowing nothing about it.', 'any'],
  ['any', '{day} {md}, a quiet day and a long-promised watch.', 'any'], ['any', 'My pick for {day}, {md}.', 'any'], ['any', 'A {md} watch, chosen by the shuffle button.', 'any'],
  ['any', 'Watched it during a power cut on {md}, on a fully charged tablet.', 'any'], ['any', 'Long-haul flight on {md}; this was the second one I chose.', 'any'],
  ['any', 'Watched it twice on {md}, back to back.', 'any'], ['any', 'A {md} watch, with subtitles on because the neighbours were drilling.', 'any'],
  ['any', 'On holiday on {md}, and the hotel had it on demand.', 'any'], ['any', 'Holiday-cottage DVD shelf, {md}.', 'any'],
  ['any', 'Watched on {md} with the sound low while the baby slept.', 'any'], ['any', 'Snowed in on {md}, so it was this or the jigsaw.', 'winter'],
  ['any', 'Hot {day}, {md}, and this was the only thing worth staying in for.', 'summer'], ['any', 'Half-term treat with the kids on {md}.', 'family'],
  ['any', 'Babysitting my nephew on {md}; he chose this.', 'family'], ['any', 'Took my mum to see it on {md}.', 'cinema'],
  ['any', 'Sat in the front row on {md} because it was the only seat left.', 'cinema'], ['afternoon', 'Rainy {day} afternoon, {md}.', 'winter'],
  ['afternoon', 'Lazy {day} afternoon watch, {md}.', 'weekend'], ['afternoon', 'A {day} matinee on {md}, in a nearly empty cinema.', 'cinema'],
  ['afternoon', 'Went to a {md} screening the week it opened.', 'premiere'], ['afternoon', 'Caught it on {day}, {md}, in its first week out.', 'premiere'],
  ['afternoon', 'Saw it on opening weekend ({md}).', 'opening'], ['any', 'Watched the first episodes the week it premiered ({md}).', 'series_premiere'],
  ['any', 'Started it on {md}, a few days after the premiere.', 'series_premiere'], ['any', '{service} added it on {arrived}, so I finally watched it on {md}.', 'arrival'],
  ['any', 'Picked it from {service}\'s new arrivals on {md}.', 'arrival'], ['any', 'Streamed it on {service} on {md}, a few days after it arrived there.', 'arrival'],
  ['any', 'Noticed it had landed on {service} and watched it on {md}.', 'arrival'], ['any', 'Rewatched it on {md}, {age} years after it came out.', 'old'],
  ['any', 'Finally saw this {year} {noun} on {md}.', 'old'], ['any', '{Age} years on, I gave it a first look on {day}, {md}.', 'old'],
  ['any', 'Somehow I had never seen it until {md}.', 'old'], ['any', 'An old favourite of my dad\'s; I watched it for him on {md}.', 'old'],
  ['evening', '{day} night pick, {md}.', 'any'], ['evening', 'Watched it after dinner on {md}.', 'any'], ['evening', 'Put it on after work on {day}, {md}.', 'weekday'],
  ['evening', 'Warm {day} evening, {md}, windows open.', 'summer'], ['evening', 'Date night on {md}; we argued about it all the way home.', 'cinema'],
  ['evening', 'Watched it with a takeaway on {day} evening, {md}.', 'any'], ['evening', 'Our {day} film night, {md}.', 'any'],
  ['late', 'Late show at home on {md}.', 'any'], ['late', 'Couldn\'t sleep on {md}, so I put this on.', 'any'],
  ['any', 'Yesterday\'s pick; writing this before I forget.', 'yesterday'], ['any', 'Finished it yesterday.', 'yesterday'],
  ['afternoon', 'Saw it yesterday afternoon.', 'yesterday'], ['evening', 'Watched it last night.', 'yesterday'], ['evening', 'Last night\'s film.', 'yesterday'],
  ['any', 'Watched it yesterday and wanted to write something down.', 'yesterday'], ['evening', 'Last night, with the heating on full.', 'yesterday'],
];
// ---- What reviewers say, by rating: 4.5-5 great, 3.5-4 good, 2.5-3 mixed, 1.5-2 poor, 0.5-1 bad. {L} lead
// actor, {C} lead character, {S} second actor, {C2} second character, {D} director, {it} film or show,
// {place}, {subject}, {len} running time, {g} genre. ----
const VERDICTS = {
  great: ['Rarely has a {it} earned its reputation this completely.', 'I have recommended this to everyone at work, twice.', 'The kind of {g} you finish and immediately want to start again.', 'Not a wasted minute, and the cast is uniformly terrific.', 'It made me laugh and then floored me, sometimes in the same scene.', 'Confident, generous filmmaking from start to finish.', 'Worth every bit of the hype; I went in sceptical and came out a fan.', 'An easy five stars from me; nothing about it felt false.', 'Every performance is pitched just right, down to the smallest part.', '{D} is at the top of their game here.', 'I watched it twice in one week and liked it more the second time.', 'The best thing I have seen in months, and I see a lot.', '{L} is superb as {C}, and {D} never lets {len} drag.', 'Everything about {subject} works, and {L} gives {C} real weight.',
    'One of the best things I have watched in years; {L} and {S} are perfectly matched.', '{D} makes {place} feel lived in, and {C} is unforgettable.',
    'Gripping from start to finish, and {S} steals every scene as {C2}.', 'I did not expect to cry at {subject}, and I cried twice.', 'A small {it} that does everything right.',
    'The last ten minutes are as good as anything I have seen this year.', 'Not a wasted scene, and {L} has never been better.', 'I have been recommending this to everyone who will listen.',
    'Funny, sad and completely sure of itself.', '{C} and {C2} together are the best double act I have seen in ages.', 'The kind of {it} they supposedly do not make any more.',
    'Every shot of {place} could be framed and hung on a wall.', 'Warm without being soppy, which is harder than it looks.', 'I went in for {L} and came out talking about {S}.',
    '{D} trusts the audience, and it pays off.', 'Perfectly paced; {len} flew by.', 'A masterclass in holding back, right up to the end.',
    'The script is so sharp I kept rewinding to hear lines again.', 'This deserved a far bigger audience than it got.', 'Watching {C} work out what to do about {subject} had me on the edge of my seat.',
    'Quietly devastating.', 'I loved every minute of it, even the slow ones.', 'Proof that a simple story about {subject} can still knock you flat.', 'The ending is perfect, and I will not hear otherwise.',
    'Beautifully acted by everyone, down to the smallest part.', 'It made me want to ring my family.', 'A rare {it} that gets better every time you think about it.',
    'I laughed out loud on my own in an empty room.', '{S} as {C2} is a revelation.', 'Brave, odd and wonderful.', 'Instantly one of my favourites.', 'Ten out of ten for the score alone.', 'I am still thinking about the final scene.', 'Nothing short of wonderful.', 'Everyone should see this at least once.', '{L} gives the performance of a career.', 'Funny and heartbreaking in the same breath.', 'A near-perfect {it}.', 'Every performance lands.', 'Bold, moving and very funny.', 'I want to watch it again right now.', 'An absolute gem.', 'The best {g} I have seen in a long while.', '{D} at the top of their game.', 'Gorgeous to look at and hard to shake off.', 'Clever, generous and beautifully made.', 'It earns every one of its big moments.', 'A joy from the first scene.', 'Superb.', 'Stunning work from everyone involved.'],
  good: ['Very enjoyable, even if it plays a little safe.', 'A well-made {g} that knows exactly what it is.', 'Good company for an evening; I smiled most of the way through.', 'Not perfect, but the good parts are really good.', 'The pacing wobbles in the middle, but it finishes strongly.', 'A crowd-pleaser in the best sense.', 'Better than its reviews suggested; I had a good time.', 'Smart, warm and well cast, if a touch long.', '{L} holds it together beautifully.', 'It grows on you; by the end I was fully invested.', 'I would happily watch more of these people.', 'Solid, satisfying and better made than it needed to be.', '{L} makes {C} easy to root for, even when the plot thins out.', 'A solid {g}: the middle sags, but the last stretch lands.', '{S} is the surprise as {C2}; {L} is as reliable as ever.',
    'Well made and warm, if a little long at {len}.', 'Better than I expected from the trailer.', 'Lovely to look at; {place} could almost be a character.',
    'A few too many endings, but I enjoyed the ride.', 'Exactly what I wanted after a long week.', 'Not perfect, but it has a big heart.', 'The cast is better than the script, but what a cast.',
    '{D} has a real feel for {place}.', 'Some lovely moments, and only a couple of clumsy ones.', 'Good fun, and {C2} gets all the best lines.', 'Slow to start; worth sticking with.',
    'I would happily watch {L} read the phone book.', 'A comfortable {it} with a sharper edge than it lets on.', 'The supporting cast does a lot of the heavy lifting.',
    'Predictable, but in a way I found reassuring.', 'More thoughtful than the poster suggests.', 'It knows exactly what it is and does it well.',
    'I guessed the twist early and still enjoyed getting there.', 'The soundtrack carries a few weaker scenes.', 'Strong first hour; the last half hour goes a bit soft.',
    'Lots to like, especially anything involving {subject}.', 'I liked {C} more than I expected to.', 'Handsomely shot and nicely played.', 'Funnier than it had any right to be.',
    'A good, honest {g}.', 'The quieter scenes between {C} and {C2} are the best thing in it.', 'Gently gripping, if that is a thing.', 'It wears its research lightly, which I appreciated.',
    '{L} carries it, and the rest mostly keeps up.', 'Thoughtful and well paced, with one subplot too many.', 'Worth it just for how it captures {place}.',
    'Tender without being sentimental, most of the time.', 'An easy recommendation for anyone who likes this kind of {g}.', 'Smart, unshowy work from {D}.', 'A satisfying watch with a couple of genuine surprises.',
    'Hard to dislike, easy to forget the details of.', 'The second half is much stronger than the first.', 'It got under my skin more than I expected.',
    'Nicely judged, and refreshingly short on speeches.', 'Well worth a look if you missed it.', 'I wanted ten more minutes with {C2}.', 'Solid work all round; nothing flashy.',
    'The dialogue is a pleasure, even when the plot wobbles.', 'Good company for {len}.', 'It made me nostalgic for a place I have never been.', '{S} is a joy whenever they are on screen.',
    'A crowd-pleaser in the best sense.', 'Clever enough to keep me guessing until near the end.', 'A modest {it} that stays with you.', 'Lovely performances; the story is thinner than it looks.',
    'A pleasant surprise from start to finish.', 'Very watchable, with a couple of scenes I will remember.', 'Grown-up and generous.', 'Quietly confident and very well acted.', 'Kind, clever and nicely shot.', 'The kind of {it} that makes an ordinary week better.', 'I smiled all the way through.', 'Better made than it needed to be.', 'Lovely chemistry between {L} and {S}.', 'A few rough edges, plenty of charm.', 'I would watch it again.', 'Nicely acted, nicely shot, nicely done.', 'Surprisingly moving in places.', 'Unfussy and absorbing.', 'It stuck the landing.', 'An easy, warm watch with real bite.', 'Good, sometimes very good.', 'Simple and affecting.'],
  mixed: ['Some of it clicks and some of it really does not.', 'I admired it more than I enjoyed it.', 'Watchable, but I doubt it will stay with me.', 'A promising start that runs out of ideas.', 'Uneven: a few great scenes in a lot of filler.', 'The cast is better than the material.', 'Fine on a quiet night, but no more than that.', 'I kept waiting for it to come together, and it almost did.', 'Good looking but oddly flat.', 'Parts of it are lovely; the rest is a slog.', 'It never settled on a tone, and that held it back for me.', 'Not bad, not memorable; somewhere in between.', '{L} is fine as {C}, but {len} is a lot for this story.', 'Half of it works; the subplot with {C2} does not.', 'Nice to look at, but the script never trusts the audience.',
    '{S} is wasted as {C2}, and the ending is rushed.', 'A decent {g}, though I had forgotten most of it by the next day.', '{D} has a good eye, but the pacing is all over the place.',
    'Pleasant enough, and that is about all.', 'Too long by twenty minutes.', 'It never quite decides what kind of {it} it wants to be.', 'Some good ideas about {subject}, not many of them developed.',
    'The cast deserved better material.', 'Fine for a lazy day, not one I will revisit.', 'A mixed bag: great opening, muddled middle, decent end.', 'Competent and completely unmemorable.',
    'I liked {C}; I did not believe a word anyone else said.', 'Starts strong and runs out of road.', 'Charming in places, irritating in others.', 'The tone wobbles badly in the second half.',
    'Not bad, not good, very beige.', 'Worth seeing for {L}, less so for anything else.', 'The twist undoes a lot of the good work before it.',
    'Too many characters and not enough time for any of them.', 'I can see why people love it; it just did not land for me.', 'Handsome but hollow.',
    'It feels like a first draft of a better {it}.', 'A couple of great scenes stranded in a so-so {g}.', 'The music is doing most of the work.', 'I kept waiting for it to get going.',
    'Watchable, but nothing about {subject} surprised me.', 'Well acted, badly edited.', 'Some lovely shots of {place} and not much else.', 'I wanted to like it more than I did.',
    'It has heart; it does not have a third act.', 'Middling, with flashes of something better.', 'The dialogue is clunky, though {S} makes it sound natural.',
    'Fine if it is on; not worth seeking out.', 'A nice idea stretched too thin.', 'Slightly too pleased with itself.', 'More interesting to talk about afterwards than to watch.',
    'An average {g} with an above-average cast.', 'Fine, if a little forgettable.', 'Some of it is lovely; some of it is padding.', 'I was never bored, but I was never gripped either.', '{L} does what they can with a thin part.', 'The first half promises more than the second half delivers.', 'A pleasant way to pass the time, no more.', 'Too polite for its own good.', 'Neither as good nor as bad as people say.', 'It looks great and says very little.', 'There is a better {it} hiding in here somewhere.', 'Patchy, but the good patches are very good.', 'I liked the idea of it more than the thing itself.', 'Earnest and a little dull.', 'The ending works; getting there is a slog.', 'Solid craft, no spark.', 'Three good scenes and a lot of filler.', 'I admired it more than I enjoyed it.', 'The supporting characters are more interesting than {C}.', 'A bit of a slog in the middle, but it picks up.', 'Perfectly fine and instantly forgettable.', 'Good-looking, well cast and oddly lifeless.', 'It wants to be funnier than it is.', 'A decent rainy-day watch.', 'Not for me, though I can see the appeal.', '{D} plays it too safe.', 'Uneven, with a strong final scene.', 'The score is lovely; the script is not.', 'I respected it; I did not love it.'],
  poor: ['It promises a lot more than it delivers.', 'Mostly dull, with a couple of decent moments.', 'I struggled to care about anyone in it.', 'The script lets everybody down.', 'Too long, too loud and too pleased with itself.', 'Hard going; I finished it out of stubbornness.', 'Despite {L}, it never gets going.', 'Everything about {subject} is predictable from the first ten minutes.', 'I wanted more of {S} as {C2} and much less of everything else.',
    'A flat {g}; {D} seems unsure what tone to aim for.', 'Clumsy, slow and oddly cold.', 'The script is full of lines nobody would ever say.', 'I checked my phone more than I watched the screen.',
    'Dull, and I say that as a fan of {L}.', 'It takes a great premise and does nothing with it.', 'Badly cast from top to bottom.', 'The editing is so choppy I lost track of who was who.',
    'A chore, despite a couple of nice moments.', 'Too long, too loud and too pleased with its own cleverness.', 'Nobody in it behaves like a real person.', 'Pretty pictures, no pulse.',
    'Even the good actors look lost.'],
  bad: ['I switched off before the end.', 'Nothing about it worked for me.', 'A real chore to sit through.', 'Avoid; there are far better ways to spend the time.', 'The worst thing I have watched this year.', 'Badly written and oddly joyless.', 'I gave up caring about {C} halfway through.', 'A mess: the story goes nowhere and {L} looks bored.', 'Nothing about {place} or the people there rings true.', 'I kept checking how much was left.',
    'Badly paced and thinly written; {L} deserved better.', 'Not one scene with {C2} worked for me.', 'Genuinely one of the worst things I have sat through.', 'I want those hours back.'],
};
// What a reviewer says in a review marked as containing spoilers. The titles are real, so these talk about the ending
// without giving any of it away.
const SPOILERS = ['Spoiler warning: I hated the ending, and I will not say more.', 'Without giving it away, the ending made me gasp out loud.',
  'Spoiler, sort of: I guessed the ending far too early.', 'The ending, for anyone who cares: I did not see it coming.',
  'Look away now if you have not finished it; that final scene wrecked me.', 'Ending spoiler, kept vague: it left me arguing with the screen.',
  'I will just say the final act divides people, and I loved it.', 'Do not read on if you have not seen it: the last scene is perfect.',
  'Big spoiler warning for anyone who reads reviews first: the ending matters.', 'Spoilers: I am still not over the ending.',
  'Here is my one spoiler-ish note: wait for the very last shot.', 'For the record, the ending made the whole thing worth it.',
  'Spoiler: the final twist worked on me completely.', '(Spoilers) The ending is the bravest choice in the whole thing.',
  'Spoiler alert, of a kind: the last twenty minutes are a different story altogether.', 'Ending talk ahead, so skip this if you have not watched it: I cried.',
  'I am flagging this for spoilers because the finale is all I want to talk about.', 'No details, but the final reveal is earned.',
  'Spoilers below the line, sort of: the ending annoyed me more than anything else in it.', 'If you hate knowing anything in advance, stop reading: the last act surprised me.',
  'Mild spoiler: do not expect a tidy ending.', 'Spoiler-ish: the closing scene is the best thing in it.', 'Careful, ending chat: I wanted a different last scene.',
  'Spoiler warning for the finale, which I am still turning over in my head.', 'Kept vague for spoilers: the payoff is worth the slow middle.',
  'Spoilers, gently: the ending lands harder than the rest of it.', 'Ending spoiler in the loosest sense: it does not end where I thought it would.',
  'Marking spoilers just in case: the last shot gave me chills.', 'Big ending, small spoiler: I did not expect to feel that much.',
  'Spoiler caution: the resolution felt rushed to me.', 'Without saying what happens, the ending split our living room in half.', 'One spoiler-free hint: stay with it to the end.'];

// ---- Dana's diary reviews: how she watched (checked against when she logged it), what she thought, and how
// the others took it. ----
const COMPANIONS = {
  family: [['any', 'All three of us on {day}, {md}.'], ['any', 'Watched with Jules and Mira on {md}.'], ['any', 'Mira and Jules both made it to the end ({md}).'],
    ['any', 'Family film day, {md}.'], ['evening', 'Family night on {md}.'], ['evening', 'Pizza and a film with Jules and Mira, {day} night.'],
    ['afternoon', 'Rainy-day family film, {md} afternoon.'], ['any', 'The three of us, {day}.'],
    ['any', 'Everyone together on {md}.'], ['any', 'Family pick for {day}.']],
  jules: [['any', 'Jules chose this one ({md}).'], ['any', 'Watched with Jules on {day}, {md}.'], ['any', 'Jules\'s pick for {md}.'], ['any', 'Saw it with Jules on {md}.'],
    ['evening', '{day} night with Jules.'], ['evening', 'Date night with Jules, {md}.'], ['evening', 'Jules and I watched it after dinner on {md}.'],
    ['late', 'Jules and I stayed up too late with this on {md}.'], ['any', 'Jules and I, {md}.'], ['any', 'Watched it with Jules ({day}).'],
    ['any', 'Jules finally agreed to this one on {md}.'], ['evening', 'Our {day} night film, {md}.']],
  mira: [['any', 'Mira picked it on {md}.'], ['any', 'Watched with Mira on {day}.'], ['any', 'Mira\'s choice, {md}.'], ['afternoon', 'A {day} afternoon film with Mira.'],
    ['afternoon', 'Mira and I, {md} afternoon.'], ['any', 'Mira chose, I watched along ({md}).'], ['any', 'Just Mira and me on {day}.'], ['any', 'Mira\'s turn to pick, {md}.']],
  solo: [['any', 'Watched on my own on {day}, {md}.'], ['any', 'Just me on {md}.'], ['any', 'A solo watch, {md}.'], ['any', 'Had the house to myself on {md}.'],
    ['evening', 'A solo {day} night.'], ['evening', 'On my own after work, {md}.'], ['late', 'On my own on {md}, after everyone was in bed.'], ['late', 'Late show for one, {md}.'],
    ['any', 'Watched it alone on {md}.'], ['any', 'Me, the sofa and this, {day}.'], ['any', 'A {day} to myself, {md}.'], ['any', 'Quiet {day} on my own.'], ['any', 'Solo viewing, {md}.'],
    ['any', 'Took a day off on {md} and watched this.'], ['evening', 'Watched on my own after dinner, {md}.'], ['evening', '{day} night, everyone else out.'],
    ['late', 'Couldn\'t sleep on {md}, so it was just me and this.']],
};
const DIARY_VERDICTS = {
  great: ['One of my favourites this year; {L} is wonderful.', 'Loved {subject} from start to finish.', 'I will be thinking about {place} for a while.', 'Instant favourite.',
    'This one is going on my best-of list.', 'Gorgeous, and {C} broke my heart.', 'Wonderful from start to finish.', 'Will rewatch soon.'],
  good: ['{L} was the best thing in it.', 'Good, if a bit long at {runtime} minutes.', 'A warm one; the ending got me.', 'Well paced, and it makes {place} look beautiful.', 'Really enjoyed this.',
    'A good one to end the week.', 'Liked it a lot; {C2} was my favourite.', 'Clever and kind.', 'Nicely done.', 'Exactly my sort of thing.', 'Better than the reviews said.', 'Very satisfying.',
    'Very good indeed.', 'A lovely surprise.', 'Smart and funny.', 'Glad I finally saw it.', '{C} was wonderful.', 'Worth the wait.'],
  mixed: ['Fine, but I will not remember much of it.', 'Loved seeing {place}; the rest dragged.', '{L} tries hard, but the script is thin.', 'Okay. Not much more to say.',
    'Some good bits, some boring bits.', 'Started well, lost me in the middle.', 'Not my sort of thing, but fine.', 'Two stars for the story, four for {L}.', 'Meh.', 'Middling.',
    'Fine for a quiet day in.', 'Patchy.', 'Not bad, not great.', 'I expected more.', 'Pleasant, forgettable.'],
  poor: ['Did not work for me; {subject} went nowhere.', 'Too long and too pleased with itself.', 'Even {L} could not save it.', 'Disappointing.', 'I nearly gave up.', 'Not for me.', 'A slog.'],
  bad: ['We gave up at the halfway mark.', 'A rare miss for {L}.', 'Awful.'],
};
const REWATCH_LINES = ['Better the second time.', 'Second time through and it holds up.', 'Still good on a rewatch.', 'Holds up.', 'Even better now I know the ending.'];
const MIRA_LINES = {scary: ['Too scary for Mira in places.', 'Mira hid behind a cushion for the worst of it.', 'Mira needed the landing light on afterwards.'],
  calm: ['Mira laughed all the way through.', 'Mira wants to watch it again.', 'Mira lost interest after an hour.', 'Mira asked a hundred questions.', 'Mira has decided this is her favourite.',
    'Mira fell asleep twenty minutes in.']};
const JULES_LINES = ['Jules liked it more than I did.', 'Jules fell asleep before the end.', 'Jules wants to see it again.', 'Jules guessed the ending early.', 'Jules cried, and denied it.',
  'Jules thought it was too long.', 'Jules has not stopped quoting it.'];

// ---- How a review names what it inserts. {place} is Wikidata's narrative location, whose label is not always the
// words a viewer writes ("makes Miami metropolitan area look beautiful"): these places are written as a viewer says
// them, with "the" where English needs it; every other label is a short place name already. Washington, D.C. is
// written "Washington" so that a sentence ending in {place} does not end in "D.C.." (Twilight's "Washington" is the
// state). ----
const PLACE_IN_TEXT = {'Miami metropolitan area': 'Miami', 'United States': 'the United States', 'University of Cambridge': 'Cambridge',
  'Korean Demilitarized Zone': 'the Korean Demilitarized Zone', 'Faroe Islands': 'the Faroe Islands', 'Santa Clara Valley': 'the Santa Clara Valley',
  'Washington, D.C.': 'Washington', Washington: 'Washington State', Titanic: 'the Titanic', 'Ancient Greece': 'ancient Greece'};
const placeInText = label => label == null ? null : PLACE_IN_TEXT[label] || label;
// {C} and {C2}, a character as a reviewer names one, from the credit's character label: the nickname in quotes
// ("Robby", "Carmy"); else the given name after any title or rank ("Lieutenant Colonel", "Special Agent", "Dr.", "Col."),
// or the surname when the given name is an initial (J. Robert Oppenheimer, C.W. Wagner); only the part before " / "
// (Hal Jordan / Green Lantern) or a comma (Robert Crawley, 7th Earl of Grantham) counts. A label that describes rather
// than names is written as a viewer would ("Bride of Frankenstein" is "the Bride", "Frankenstein's monster" is "the
// monster", "The Narrator" is "the Narrator"); a label that is not in Latin script gives none, so a sentence that needs
// it is not used. A title and one name stay whole, as viewers say them: "Granny Pinch", "Gramma Tala", "Coach Beard",
// "Captain Hook". A character that the film's or series' own plot summary calls by the surname is written so
// (SURNAME_KNOWN, from the cached Wikipedia and TVmaze summaries of 2026-12-12: "Lockjaw is invited…", "Morgan and Karadec
// learn…", "Lamb discovers…", "Mordo").
const SURNAME_KNOWN = {'Col. Steven J. Lockjaw': 'Lockjaw', 'Karl Mordo': 'Mordo', 'Jackson Lamb': 'Lamb', 'Adam Karadec': 'Karadec'};
const TITLE = /^(?:(?:Lieutenant Colonel|Private First Class|Special Agent|Case Officer|CIA|FBI|Dr\.|Mr\.|Mrs\.|Ms\.|Col\.|Lt\.|Gen\.|Capt\.|Maj\.|Sgt\.|Prof\.|DI|DS|Detective|Inspector|Captain|Lieutenant|Colonel|General|Major|Private|Commander|Coxswain|Sheriff|Deputy|Marshal|Judge|Reverend|Father|Sister|Lady|Lord|Sir|Prince|Princess|King|Queen|Professor|Coach|Ranger|Agent|Skipper|Officer|Commissioner|Corporal|Nurse|Sensei)\s+)+/;
// Character labels that are a description in one word.
const DESCRIBED = {Terminator: 'the Terminator'};
const FAMILY_TITLE = /^(Granny|Gramma|Grandma|Grandpa|Grandad|Gran|Nan|Nanny|Uncle|Aunt|Old|Big|Mrs\.|Mr\.)$/;
function characterInText(label) {
  if (!label) return null;
  const name = label.split(' / ')[0].split(',')[0].trim();
  if (!/^[\p{Script=Latin}\p{N}\s.'’"“”„‘«»-]+$/u.test(name)) return null;
  if (SURNAME_KNOWN[name]) return SURNAME_KNOWN[name];
  const nick = /["“„]([\p{L}'’-]+)["”“]/u.exec(name);
  if (nick) return nick[1];
  const of = /^(?:The\s+)?(\p{Lu}[\p{L}'’-]*)\s+of\s+/u.exec(name);
  if (of) return 'the ' + of[1];
  const own = /^\S+['’]s\s+(\p{Ll}[\p{L}-]*)$/u.exec(name);
  if (own) return 'the ' + own[1];
  if (/^The\s/.test(name)) return 'the ' + name.slice(4);
  if (DESCRIBED[name]) return DESCRIBED[name];
  const w = name.split(/\s+/);
  if (w.length === 2 && (FAMILY_TITLE.test(w[0]) || TITLE.test(w[0] + ' '))) return name;
  const rest = name.replace(TITLE, '').split(/\s+/).filter(Boolean);
  if (!rest.length) return null;
  return /\.$/.test(rest[0]) && rest.length > 1 ? rest.at(-1) : rest[0];
}

module.exports = {AUTHORS, OPENERS, VERDICTS, SPOILERS, COMPANIONS, DIARY_VERDICTS, REWATCH_LINES, MIRA_LINES, JULES_LINES, placeInText, characterInText};
