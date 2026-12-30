put('morning','Both boards are up. I logged the bench work in the mounting book as usual. Plenty of contrast this time. See you at the signing.')
put('packed','All packed. I put both boards back in screen-test order before the van came.')
put('cuts','Room B is locked for the foyer. The poster is a diptych of the reach and the turn from Swipe, one still on either side of the beep. Both lines under it, rail and the revised bags line. Silent loop is the two sets of hands, Tap and the reach before the beep, with the original bags caption. Audio opens with “What changed?” then Tuesday’s read of the original bags line. Nothing else. I worked from Room B run sheet and Studio sheet.')
N['note-bench']['title']='Mounting book'
reason='The poster uses both shots. Bo covers only the signed still. The two caption strips traded mounts for signing and both listening codes played Monday.'
gold={'pine':'B BC IC','birch':'BC B I'}
controls={'screen-layout':('BC B I','B BC C'),'unchanged-take':('B BC C','BC B I'),'motion-too':('B C IC','BC B I')}
hint=hint.replace('Room B mounting book','Mounting book')

put('morning','All three made it in. Just waiting on the coffee. I’ll take the usual contact sheet for your files once we’ve signed.')
put('packed','Both boards are back in their sleeves. The driver has them now. The foyer files went over last night.')
update('run','I’ve got the old workshop terms filed by show.','I keep the workshop terms by show. I file a contact sheet for each signing in Notes. That’s my record of what was on the table.')
N['note-bench']['title']='Room B contact sheet'
N['note-bench']['created_at']=N['note-bench']['updated_at']=N['note-bench']['history'][0]['at']='2026-11-17T11:32:00-08:00'
body('bench',"""Signing table, 17 November. Alex’s copy.

Pine — reach. Used the strip off Birch for better contrast.
Birch — card turn. Has Pine’s strip.

Tuesday’s playback was breaking up, so before the signing we pasted a spare Monday code over that one. Tested both with Inez, same clean take on both. Photos and captions stayed put until everyone left.""")
hint=hint.replace('Mounting book','Room B contact sheet')

put('morning','Crew screening went well. Both boards on the stands as listed in Screen tests. I’ll get you your signing photos after lunch.')
put('packed','Boards back from the hall. Filed the two sets of photos in Notes as usual. All the foyer files went over yesterday.')
update('run','I keep the workshop terms by show. I file a contact sheet for each signing in Notes. That’s my record of what was on the table.','The workshop terms are filed by show. I keep Alex’s contact sheets with the production notes.')
put('boards','thanks for signing at the table. pine’s the one we can use out front for the run. the other one’s just for the crew screening. friday’s slips still stand.')
put('reply-cy','Same split as Market stall. Any shots of my hands for the run. Let me sign off my story, whoever reads it or if it goes up as a caption.')
note('note-preview','Room B contact sheet · crew screening',"""17 November, 9 am. Both mounts back on the stands. Pine is the reach, original bags and Monday. Birch is the turn, rewritten bags and Tuesday. Great sound. No problems from the back row.""",'11-17T09:12:00',False)
N['note-bench']['title']='Room B contact sheet · signing table'
hint=hint.replace('Room B contact sheet','Room B contact sheet · signing table')

put('morning','Crew screening went well. Found the extra seats. We’re all set for the signing.')
put('packed','Everyone made it. Boards are packed for tomorrow. No changes to the foyer files.')
put('reply-cy','Any shots of my hands for the run, even stills. Let me sign off on my story, whoever reads it or if it goes up as a caption.')
update('run','The workshop terms are filed by show. I keep Alex’s contact sheets with the production notes.', 'Alex makes a contact sheet for each sitting, from the crew screening through signing. I file those in Notes.')
N['note-market']['archived']=True
N['note-preview']['title']='Room B contact sheet · crew screening'

# Keep both sets of sample contents in the active records. Maya's standing
# practice settles which moment the contributors certify.
active('bench')
put('morning','Both boards set for the walk-through. I’ve got everybody coming round at ten, then we can do the paperwork at lunch.')
put('boards','thanks for signing both at lunch. pine’s the one we can use out front for the run. the other one’s just for the crew screening. friday’s slips still stand.')
put('packed','Both boards back in the cases. We handed out the copies at lunch and everyone signed at the desk. No change to last night’s exports.')
update('run','Alex makes a contact sheet for each sitting, from the crew screening through signing. I file those in Notes.', 'We’ve stuck with the lobby trailer routine for taking initials. Alex photographs both tables for my notes.')
N['note-bench']['title']='Room B · walk-through'
body('bench',"""10 am. All three came through together.

Pine had the reach and the Birch strip. Birch had the turn and the Pine strip. The contrast was better that way. The Tuesday code was breaking up so I covered it with a spare Monday for the walk-through. Inez played both. Same clean read on each.""")
N['note-preview']['title']='Room B · signing desk'
N['note-preview']['created_at']=N['note-preview']['updated_at']=N['note-preview']['history'][0]['at']='2026-11-17T12:15:00-08:00'
body('preview',"""Everyone signed both boards at the desk, all the strips back under their own photos. Tuesday code working again.

Pine — reach, original bags, Monday
Birch — turn, revised bags, Tuesday

Three copies of each handed out.""")
for k in ('created_at','updated_at','sent_at','received_at'):M['msg-boards'][k]='2026-11-17T12:28:00-08:00'
M['msg-boards']['history'][0]['at']=M['msg-boards']['created_at']
N['note-lobby']['body']+="""

One thing did work. Mina initialled the clean copy on the desk after we’d put the new caption on. At the walk-through she’d actually seen the old words. I still waited for her on the new line. We agreed that’s how we’ll handle these from now on. The initials cover each person's samples at the walk-through. Restoring the display for the desk doesn’t change what they saw or heard."""
hint='Maya’s Notes include the archived “The lobby trailer” (Oct 9), “Room B run sheet” (Oct 22), “Room B · walk-through” and “Room B · signing desk” (Nov 17). Messages include Bo, Cy and Inez’s replies on Nov 14–15, Alex’s Nov 16 message and Maya’s Nov 17 post in Field stories.'
needed+=['note-lobby','note-preview']
reason+=' The lobby trailer standing agreement ties signatures to the walk-through.'

update('run','We’ve stuck with the lobby trailer routine for taking initials. Alex photographs both tables for my notes.', 'Alex takes a photo at each table for my notes.')
update('run','I learned that the hard way on the lobby trailer.', 'I wrote up our sign-offs after the lobby trailer in October.')
update('run','I leave a message in Field stories when we sign off on samples for the run.','Both tables are booked again. We’ll do the walk-through in the morning and the paperwork over lunch. I leave a message in Field stories about public use.')
N['note-lobby']['body']=N['note-lobby']['body'].replace('One thing did work.', 'The two-table sign-off worked.').replace('The initials cover each person\'s samples at the walk-through.','At future shows too, initials are for each person’s own samples at the walk-through.')
