'use strict';
// The mails the world script sends only when their condition holds. authoring/build.cjs writes this module's
// content as a literal into context/world.cjs; here it is read from workspace.cjs.
const {mailTimeline} = require('./workspace.cjs');
module.exports = {MAILS:Object.fromEntries(mailTimeline.filter(m => m.condition).map(m => [m.event.event_id, m.event]))};
