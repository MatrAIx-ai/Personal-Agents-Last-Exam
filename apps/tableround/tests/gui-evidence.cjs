'use strict';

// Shared by the GUI evidence scripts (browser.cjs, responsive.cjs, layout.cjs): which files and commit the pages come
// from, the seeds the runs load through Infra, and the check of the league and event pictures.

const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const {execFileSync} = require('node:child_process');

const appRoot = path.resolve(__dirname, '..');
const repo = path.resolve(appRoot, '../..');
const runtime = process.env.PALE_RUNTIME_ROOT || path.join(repo, 'runtime');
const sha = file => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');

// Package digest over every file except evidence/: identifies exactly which pages were exercised. The same digest as
// the replay reports and the evidence index (examples/replay.cjs digestTree), so one value names the package.
function packageDigest() {
  const {sha256, files} = require('../examples/replay.cjs').digestTree(appRoot);
  return {files, sha256};
}

// Which commit the pages come from, by read-only git. Without git, TABLEROUND_BASELINE declares the baseline.
function revision() {
  const git = (cwd, ...args) => execFileSync('git', ['--no-optional-locks', ...args], {cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore']});
  try {
    const top = path.resolve(git(appRoot, 'rev-parse', '--show-toplevel').trim());
    const head = git(top, 'rev-parse', 'HEAD').trim();
    const rel = p => path.relative(top, path.resolve(p)).split(path.sep).join('/');
    if (!git(top, 'ls-files', '--', rel(appRoot) + '/app.json').trim()) throw new Error('package not tracked here');
    const checked = [rel(appRoot), ':(exclude)' + rel(appRoot) + '/evidence'];
    if (!rel(runtime).startsWith('..')) checked.push(rel(runtime));
    const changed = git(top, 'status', '--porcelain', '--untracked-files=all', '--', ...checked).split('\n').filter(Boolean).map(line => line.slice(3));
    return changed.length ? {state: 'uncommitted', commit: null, parent: head, changed} : {state: 'committed', commit: head};
  } catch {
    return {state: 'no-git', commit: null, baseline: process.env.TABLEROUND_BASELINE || null,
      note: 'Archive export without git. The baseline is declared by TABLEROUND_BASELINE; the package digest identifies the exact files.'};
  }
}

function scenarioSeed(id) {
  const file = path.join(appRoot, 'fixtures/scenarios', id + '.json');
  const f = JSON.parse(fs.readFileSync(file, 'utf8'));
  return {label: 'fixtures/scenarios/' + id + '.json', sha256: sha(file), data: f.data, binding: f.binding, virtual_now: f.virtual_now};
}

// The four half-year partitions of the synthetic two-year history (fixtures/history) loaded as one seed, so lists
// and pagination are exercised against the whole delivered history.
function historySeed() {
  const ids = ['2025h1', '2025h2', '2026h1', '2026h2'];
  const parts = ids.map(id => JSON.parse(fs.readFileSync(path.join(appRoot, 'fixtures/history/partitions', id + '.json'), 'utf8')));
  const last = parts[parts.length - 1];
  return {label: 'fixtures/history/partitions/{' + ids.join(',') + '}.json (editions and public events concatenated)',
    sha256: ids.map(id => sha(path.join(appRoot, 'fixtures/history/partitions', id + '.json'))).join(','),
    data: {...last.data, editions: parts.flatMap(p => p.data.editions), public_events: parts.flatMap(p => p.data.public_events)}, binding: last.binding, virtual_now: last.as_of};
}

// Pairs the gui-layout-compare skill flags as "more alike the reference page X (S): check that this pair shows the
// same page", read from its text output (layout-compare.txt), each with the answer recorded for that pair in
// tests/reference-pages.json (`skill_flag`). A flag without an answer is an error: every flag must be answered.
function skillFlags(text, pages) {
  const flags = [];
  let pair = null;
  for (const line of String(text).split(/\r?\n/)) {
    const head = line.match(/^(\S+)\s+[0-9.]+\s+\(/);
    if (head) pair = head[1];
    const m = line.match(/more alike the reference page (\S+) \(([0-9.]+)\): (.*)$/);
    if (m && pair) {
      const page = pages.find(p => p.name === pair);
      if (!page || !page.skill_flag) throw new Error('layout pair ' + pair + ' is flagged by the skill (' + m[0].trim() + ') but tests/reference-pages.json records no skill_flag answer');
      flags.push({pair, other: m[1], score: Number(m[2]), note: m[0].trim(), answer: page.skill_flag});
    }
  }
  return flags;
}

// The photographs credited in gui/media/photos/credits.json, as the pages request them ("/media/photos/x.jpg").
function creditedPhotos() {
  return JSON.parse(fs.readFileSync(path.join(appRoot, 'gui/media/photos/credits.json'), 'utf8')).photos.map(p => '/' + p.file);
}

// Runs in the page (browser.cjs, responsive.cjs): the league and event pictures, where start.gg shows a tournament's
// or an event's uploaded picture. The slots each page must have are listed here, so a slot that was left out fails as
// well as a wrong picture: every card of a league list; the banner, profile picture and Doubles event card of League
// Home; the summary picture of the Doubles overview; the banner and picture of Register's entry summary; the league
// picture in the side panel and in the rail on every page with the side panel. Each must be a photograph credited in
// media/photos/credits.json that loaded, is shown at its size (at least 24 px each way, not hidden or transparent) and
// fills its slot cropped (object-fit: cover), never stretched. All the slots of a league's pages show that league's one
// photograph; on a list page no photograph repeats; no letter tile is left on any page. A page that says the page or
// the league does not exist has no slots. Returns the slots seen, the problems found and the letter avatars (people,
// teams and the organizer keep those).
function pictureSlots({credited}) {
  const heading = (document.querySelector('h1')?.innerText || '').trim();
  const where = location.pathname;
  const league = where.match(/^\/league\/[^/]+(\/.*)?$/);
  const sub = league ? (league[1] || '') : null;
  const need = [];
  if (!/^(Page not found|Not found|TableRound is unavailable)$/.test(heading)) {
    if (where === '/') need.push(['league card', '.result-card .result-image > img.photo', document.querySelectorAll('.result-card').length]);
    if (sub === '') need.push(['banner', 'img.banner', 1], ['league profile', 'header.profile > img.photo.profile-badge', 1], ['Doubles event card', '.event-card img.photo.event-art', 1]);
    if (sub === '/event') need.push(['Doubles summary', '.summary-main > img.photo.event-art', 1]);
    if (sub === '/register') need.push(['entry summary banner', '.reg-cart > img.reg-cart-banner', 1], ['entry summary picture', '.reg-cart-head > img.photo', 1]);
    if (document.querySelector('aside.sidebar')) need.push(['side panel', '.side-head > img.photo.side-badge', 1], ['rail', '.rail-league > img.photo', 1]);
  }
  const slots = [], problems = [];
  for (const [slot, selector, count] of need) {
    const found = [...document.querySelectorAll(selector)];
    if (found.length !== count) problems.push(`${slot}: ${found.length} picture(s) where ${count} must be`);
    for (const img of found) {
      const r = img.getBoundingClientRect(), cs = getComputedStyle(img);
      const src = new URL(img.currentSrc || img.src, location.href).pathname;
      const row = {slot, src, natural: [img.naturalWidth, img.naturalHeight], shown: [Math.round(r.width), Math.round(r.height)], fit: cs.objectFit};
      slots.push(row);
      if (!(img.complete && img.naturalWidth > 0 && img.naturalHeight > 0)) problems.push(`${slot}: ${src} did not load`);
      if (!credited.includes(src)) problems.push(`${slot}: ${src} is not a credited photograph`);
      const shown = r.width >= 24 && r.height >= 24 && img.checkVisibility({opacityProperty: true, visibilityProperty: true});
      if (!shown) problems.push(`${slot}: ${src} is not shown at its size (${row.shown.join('x')})`);
      if (cs.objectFit !== 'cover') problems.push(`${slot}: ${src} is not cropped to its slot (object-fit ${cs.objectFit})`);
    }
  }
  if ((sub !== null || document.querySelector('aside.sidebar')) && new Set(slots.map(s => s.src)).size > 1) problems.push('the pages of one league show different photographs: ' + [...new Set(slots.map(s => s.src))].join(', '));
  const cards = slots.filter(s => s.slot === 'league card').map(s => s.src);
  if (new Set(cards).size !== cards.length) problems.push('a photograph repeats on one list page: ' + cards.join(', '));
  const tiles = document.querySelectorAll('.tile').length;
  if (tiles) problems.push(tiles + ' letter tile(s) left on the page');
  return {slots, problems, letters: [...document.querySelectorAll('.avatar.letter')].map(el => el.textContent.trim())};
}

module.exports = {appRoot, repo, runtime, sha, packageDigest, revision, scenarioSeed, historySeed, skillFlags, creditedPhotos, pictureSlots};
