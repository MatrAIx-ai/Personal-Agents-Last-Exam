// The Help page, written for a member of the site. The same rules as help.get,
// which is written for agents and names tools, error codes and the environment
// clock; none of that belongs on a page. help.get decides which topics there
// are and their order; tests/fixtures.test.cjs checks that each has a section
// here and that no tool name, code or environment word gets in.
export const HELP_PAGE = {
  time: {title: 'Times and deadlines', rules: [
    'Every group has its own time zone. Dates and times are shown in that zone with its short name, such as PST in winter and PDT in summer.',
    'Each event shows when its RSVPs open and close. A waitlist offer, a request to confirm again, a sign-up sheet and a swap each show the time they end.',
    'You see a preview before you send an RSVP, a post or a change to an event. A preview is good for 15 minutes. If something it shows changes in the meantime, preview again.',
  ]},
  groups: {title: 'Groups and members', rules: [
    'Some groups are open to join. In others an organizer approves each request. Until you are a member you do not see the group\'s events, members or discussions.',
    'Organizers and co-organizers can change any event in their group, send announcements and delete posts. Event hosts can create events and change the ones they host.',
    'Members see each other\'s display name, bio and role. A display name can differ from the name you know someone by. Only organizers and co-organizers can see email addresses.',
    'Member search looks at display names and bios. Some groups hide their member list, and then only organizers and co-organizers can see it.',
    'When you leave a group, your RSVPs for its upcoming events become no and your sign-up slots are released. You cannot leave while you are the only organizer, or the only host of an upcoming event.',
  ]},
  events: {title: 'Events and RSVPs', rules: [
    'Every member of a group sees its events. Some groups show the guest list only to the event\'s hosts and the organizers.',
    'You can bring guests and children, and each person takes one place. An event can limit how many guests you bring. Children are not limited, but they take places too.',
    'A new RSVP starts with the numbers from your last RSVP in that group and says which event they came from. Check them before you confirm.',
    'If there is no room for everyone you are bringing, your RSVP goes on the waitlist. When places open, they are offered to the first person on the waitlist whose party fits.',
    'You have 24 hours to claim an offered place, or until RSVPs close if that is sooner. After that the offer passes on, and you can join the back of the waitlist again.',
    'A host who moves the date, time or place of an event chooses who is told by email: everyone with an open RSVP, or the whole group.',
    'After such a move, everyone who said yes is asked to confirm again. Your place is held for 48 hours, or until the event starts if that is sooner. After that your answer becomes no.',
    'Cancelling an event cannot be undone. Everyone with an open RSVP is told by email, and the event\'s sign-up sheets are locked.',
  ]},
  posts: {title: 'Posts and announcements', rules: [
    'You choose who sees a post: everyone in the group, the guests of one event, or only the hosts. A reply is seen by the same people as the post it belongs to.',
    'The guests of an event are the members who said yes. The event\'s hosts see those posts too. "Hosts only" means organizers, co-organizers and event hosts.',
    'Publishing tells the people who can see the post. Editing changes only the text and tells nobody. Deleting hides the post, but does not take back what was already sent.',
    'Organizers and co-organizers can send one announcement a day in each group. It is emailed to every member at once.',
    'Announcements cannot be edited or deleted. Neither can posts about an event that is over or cancelled.',
    'On Mondays at 8:00 AM, members get an email with the group\'s posts from the last seven days.',
  ]},
  signups: {title: 'Sign-up sheets', rules: [
    'A sign-up sheet belongs to an event. You can claim a free slot, and release one you hold, until the sheet locks. If the event is cancelled, the sheet locks at once.',
    'You can offer one of your slots in exchange for a slot another member holds. They have 48 hours to answer, or until the sheet locks. While a swap is waiting, neither slot can be released or offered to someone else.',
    'Changing an event does not change its sign-up sheets.',
  ]},
  visibility: {title: 'Who sees what', rules: [
    'On a group, event or sign-up sheet you can choose another member and see the page as they see it now. This does not show what was already sent to them.',
    'If a page cannot be found, it does not exist or it is not open to you.',
  ]},
};
