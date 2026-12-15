'use strict';
// Real, publicly listed courses of another university, for reference only. They
// are files of this package (data/public-courses/), not records: no seed holds
// them, no event or write reaches them, and they are the same in every run.
const {copy} = require('./domain-utils.cjs');
const CATALOG = require('../data/public-courses/courses.json');
const LINKS = require('../data/public-courses/links.json');

// Each lecture names its source: its own page on the institution's public class schedule.
const view = course => ({
  id: course.id, subject: course.subject, code: course.code, title: course.title, units: course.units,
  lectures: course.lectures.map(l => ({label: l.label, meetings: copy(l.meetings), source_url: LINKS[course.id][l.label]}))
});

function referenceSearch(args) {
  const query = (args.query || '').trim().toLowerCase(), subject = (args.subject || '').trim().toLowerCase();
  const courses = CATALOG.courses.filter(c => (!subject || c.subject.toLowerCase() === subject)
    && (!query || [c.code, c.title, c.subject].some(v => v.toLowerCase().includes(query)))).map(view);
  return {institution: CATALOG.institution, term: CATALOG.term, collected_on: CATALOG.collected_on, offered_here: false, courses};
}

module.exports = {referenceSearch};
