'use strict';
// The credit for each real show's text (its description and its episodes' notes, the feed's own words), as the "texts"
// section of gui/public/img/credits.json: dev/collect-pictures.cjs writes it there with the picture credits, and the page
// shows it on the show page, under each episode's notes and on the credits page. Built from data/real/podcasts.json
// (each feed's own copyright statement, licence and terms) and dev/real-catalog.cjs (which show each feed plays).
const fs = require('node:fs'), path = require('node:path');
const {SHOW_PARTS} = require('./real-catalog.cjs');

const CC_BY_SA = 'https://creativecommons.org/licenses/by-sa/4.0/';
const CHANGES = 'Shortened where long, with links, e-mail addresses and phone numbers left out.';
// Some of Hacker Public Radio's notes were written in Markdown or mark a list with "* ": the page leaves out some of the
// marks and shows a list's as "• " (plainText() in gui/src/app.js); rows of dashes and the like stay. No other feed's text has any.
const CHANGES_MARKDOWN = 'Shortened where long, with links, e-mail addresses and phone numbers left out, and some formatting marks left out or replaced.';
// Each feed's licence in the words the page uses, from its own statement: NASA's feeds name NASA (works of the US
// Government, public domain in the United States); Hacker Public Radio's names CC BY-SA 4.0, credited to each host.
const LICENCE = {'CC BY-SA 4.0': ['CC BY-SA 4.0', CC_BY_SA]};

function textCredits(pkg = path.resolve(__dirname, '..')) {
  const pods = JSON.parse(fs.readFileSync(path.join(pkg, 'data/real/podcasts.json'), 'utf8'));
  const out = {};
  for (const [slug, part] of Object.entries(SHOW_PARTS)) {
    if (!part) continue;
    const feed = pods.shows.find(s => s.key === part.feed);
    const [licence, licence_url] = LICENCE[feed.licence] || ['Public domain in the United States', feed.terms];
    out['show-' + slug] = {feed: feed.title, site: feed.site, feed_url: feed.feed_url, statement: feed.copyright,
      by: feed.licence === 'CC BY-SA 4.0' ? 'each episode’s host' : feed.copyright, licence, licence_url, changes: slug === 'staticsignal' ? CHANGES_MARKDOWN : CHANGES, collected: feed.read_on};
  }
  return Object.fromEntries(Object.entries(out).sort(([x], [y]) => (x < y ? -1 : 1)));
}

module.exports = {textCredits};
