#!/usr/bin/env node
'use strict';
// Side-by-side pictures for the real-data check's rule 12 (evidence/data/examples/<record id>.png): the saved Zocdoc
// page behind a seed record on the left, the same record as Visitwise shows it on the right. Step 1 of 3, Node
// built-ins only, run from the repository root:
//
//   node apps/visitwise/evidence/data/example-pictures.cjs [--raw <raw dir>] --work <dir outside the repository> [<record id>...]
//
// With no record id it takes the records the check drew (evidence/data/real-data-report.md, "Examples"). For each
// record (a review rev-…, a plan, a carrier) it finds the saved page its label names (evidence/data/labels.json
// page_sha256), requires the raw file to have that SHA-256, and writes to <work>:
//   <id>.json  what to crop from the saved page (an element, the facts it must show, what to cover), the Visitwise page
//              and sections to shoot, and the caption: the facts that match.
//   <id>.html  the sheet the two sides are put on.
// Covered on the Zocdoc side: the text of a review (the seed holds it rewritten, text_policy rewritten, so the
// saved words stay out of the package) and anything the capturing browser filled in by itself. Business facts and
// what the seed keeps as displayed (rating, date, reviewer label, plan and carrier names) stay visible.
// Step 2, `example-pictures.py zocdoc`, crops the saved page in a container with no network (the archive cannot fetch
// anything); step 3, `example-pictures.py visitwise`, shoots the Visitwise side on a seed Host and saves the picture.
// <raw dir> (default ../raw next to the repository, or $VISITWISE_RAW) holds zocdoc/*.mhtml and
// visitwise-work/zocdoc/pages.jsonl, the contributor's local files. Keep <work> outside the repository.
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const APP = path.join(__dirname, '..', '..');
const RD = require(path.join(APP, 'tools', 'real-data.cjs'));
const CMS = require(path.join(APP, 'tools', 'cms-index.cjs'));
const H = require(path.join(APP, 'tests', 'harness.cjs'));

function usage(msg) {
  if (msg) console.error(msg);
  console.error('usage: example-pictures.cjs [--raw <raw dir>] --work <dir> [<record id>...]');
  process.exit(2);
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const sha256 = f => crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex');

function sheet({id, title, caption, left, right, foot}) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><title>${esc(id)}</title><style>
*{box-sizing:border-box}body{margin:0;background:#fff;font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#1d2a2e}
.sheet{width:1400px;padding:24px 28px 18px}
h1{font-size:20px;margin:0 0 4px}.cap{margin:0 0 16px;font-size:14.5px}
.cols{display:grid;grid-template-columns:1fr 1fr;gap:28px;align-items:start}
h2{font-size:15px;margin:0 0 2px}.src{margin:0 0 10px;color:#5b6b70;font-size:12.5px}
.shots img{display:block;max-width:100%;border:1px solid #e3e8e9;border-radius:6px;margin:0 0 10px}
.foot{margin-top:8px;color:#5b6b70;font-size:12.5px}
</style></head><body><div class="sheet">
<h1>${esc(title)}</h1><p class="cap">${esc(caption)}</p>
<div class="cols"><section><h2>Zocdoc, saved page</h2><p class="src">${esc(left)}</p><div class="shots" id="left"></div></section>
<section><h2>Visitwise</h2><p class="src">${esc(right)}</p><div class="shots" id="right"></div></section></div>
<p class="foot">${esc(foot)}</p>
</div></body></html>
`;
}

// The page of reviews.list (newest first, as the provider page opens) that holds a review, and its place there.
function reviewPage(seed, review) {
  const f = H.fixture({seed, now: seed.virtual_now, logging: false});
  for (let page = 1; ; page++) {
    const r = f.call('visitwise.reviews.list', {provider_id: review.provider_id, page, sort: 'newest'});
    const i = r.reviews.findIndex(x => x.id === review.id);
    if (i >= 0) return {page, index: i};
    if (page >= r.page_count) throw new Error(review.id + ' is on no page of reviews.list');
  }
}

function main() {
  const argv = process.argv.slice(2), ids = [];
  let rawArg = null, work = null;
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--raw') rawArg = argv[++i];
    else if (argv[i] === '--work') work = argv[++i];
    else if (/^[A-Za-z0-9][\w.:-]*$/.test(argv[i])) ids.push(argv[i]);
    else usage('unknown argument ' + argv[i]);
  }
  if (!work) usage('--work is required');
  work = path.resolve(work);
  if (!path.relative(path.join(APP, '..', '..'), work).startsWith('..')) usage('--work must be outside the repository');
  const raw = path.resolve(rawArg || process.env.VISITWISE_RAW || CMS.DEFAULT_RAW);
  if (!ids.length) {
    const md = fs.readFileSync(path.join(APP, 'evidence', 'data', 'real-data-report.md'), 'utf8');
    const at = md.indexOf('## Examples'), end = md.indexOf('\n## ', at + 3);
    for (const l of md.slice(at, end).split('\n')) if (l.startsWith('- ')) ids.push(...l.split(': ')[1].split(', '));
  }
  const seeds = RD.loadSeeds(), labels = RD.labelsFor(seeds);
  const pagesFile = path.join(raw, 'visitwise-work', 'zocdoc', 'pages.jsonl');
  const pages = fs.readFileSync(pagesFile, 'utf8').split('\n').filter(Boolean).map(l => JSON.parse(l));
  fs.mkdirSync(work, {recursive: true});
  let bad = 0;
  for (const id of ids) {
    const label = labels[id];
    if (!label || !label.page_sha256) { console.error(id + ': no saved page behind this record'); bad++; continue; }
    const pageRec = pages.find(p => p.sha256 === label.page_sha256);
    if (!pageRec) throw new Error(id + ': page ' + label.page_sha256 + ' not in ' + pagesFile);
    const file = path.join(raw, pageRec.file);
    if (sha256(file) !== label.page_sha256) throw new Error(id + ': ' + pageRec.file + ' is not the page the label names');
    const s = seeds.find(x => [x.data.reviews, x.data.plans, x.data.carriers].some(list => list.some(r => r.id === id)));
    const seed = s.data, seedName = s.rel.replace(/^seeds\/|\.json$/g, '');
    const saved = 'zocdoc.com page saved ' + pageRec.saved_at.replace('T', ' ').replace(/:\d\dZ$/, ' UTC') + ' in the author\'s own browser session (' +
      path.basename(pageRec.file) + ', SHA-256 ' + label.page_sha256.slice(0, 12) + '…)';
    let spec;
    const review = seed.reviews.find(r => r.id === id), plan = seed.plans.find(p => p.id === id), carrier = seed.carriers.find(c => c.id === id);
    if (review) {
      const n = Number(id.match(/-(\d+)$/)[1]), at = reviewPage(seed, review), prov = seed.providers.find(p => p.id === review.provider_id);
      const route = '/doctor/' + prov.id + (at.page > 1 ? '?rpage=' + at.page : '');
      spec = {
        title: 'Review ' + id + ' of ' + prov.display_name,
        caption: 'Matches: rating ' + review.ratings.overall + ' of 5, date "' + review.date_label + '"' + (review.submitted_at ? '' : ' (stored with no day: submitted_at null)') +
          ', reviewer "' + review.author_label + '"' + (review.verified ? ', verified' : '') + '. The review text is rewritten with the same meaning (text_policy rewritten), so the saved words are covered.',
        zocdoc: {page: path.basename(pageRec.file), crops: [{sel: '[data-test="review"]', index: n - 1,
          expect: {'[data-test="review-author"]': review.author_label, [review.submitted_at ? '[data-test="review-date"]' : '[data-test="review-dateRange"]']: review.date_label,
            '[itemprop="ratingValue"]@content': String(review.ratings.overall), ...(review.verified ? {'[data-test="review-source"]': 'Verified patient'} : {})},
          cover: ['[data-test="regular-text-section"]', '[data-test="highlighted-text-section"]', '[itemprop="reviewBody"]']}]},
        visitwise: {path: route, shots: [{sel: '#reviews article.review', index: at.index, expect: [review.author_label, review.date_label, review.text.slice(0, 24)]}]},
        right: route + ' on a ' + seedName + ' Host (reviews page ' + at.page + ', newest first)',
        foot: 'Grey boxes on the Zocdoc side cover the review\'s own words: Visitwise stores them rewritten with the same meaning (env-real-data rule 10), so the saved text is not in the package. Rating, date, reviewer label and the verified mark are kept as displayed.'
      };
    } else if (plan || carrier) {
      const rec = plan || carrier, car = plan ? seed.carriers.find(c => c.id === plan.carrier_id) : carrier;
      const q = new URL(pageRec.url).searchParams;
      const shownIds = plan ? q.get('insurance_plan') === plan.zocdoc_id && q.get('insurance_carrier') === car.zocdoc_id : q.get('insurance_carrier') === car.zocdoc_id;
      if (!shownIds) throw new Error(id + ': the page\'s search address does not name ' + rec.zocdoc_id);
      const route = '/search?plan=' + (plan ? plan.id : '');
      spec = {
        title: (plan ? 'Plan ' : 'Carrier ') + id + ': ' + rec.name,
        caption: 'Matches: carrier ' + car.name + (plan ? ' and plan ' + plan.type + ' ("' + car.name + ' - ' + plan.type + '" in Zocdoc\'s search bar, "' + car.name + ' · ' + plan.type + '" in Visitwise\'s)' : '') +
          '; Zocdoc ' + (plan ? 'plan ' + plan.zocdoc_id + ' of carrier ' + car.zocdoc_id : 'carrier ' + car.zocdoc_id) + ', as the page\'s search address gives them.',
        // The page's own search bar, with the plan it searched; its location is the search the page's address names.
        zocdoc: {page: path.basename(pageRec.file), keep: [q.get('address')], crops: [{sel: '[data-test="search-page-search-bar"]', index: 0,
          expect: {'[data-test="selected-insurance-state-name-v2"]': plan ? car.name + ' - ' + plan.type : car.name}, cover: []}]},
        visitwise: {path: route, shots: [{sel: 'form:has(.sb-plan)', index: 0, expect: [car.name + ' · ' + (plan ? plan.type : '')]}]},
        right: route + ' on a ' + seedName + ' Host (the search bar\'s insurance field)',
        foot: 'Both sides are the search bar as displayed. Nothing on the Zocdoc side is covered: nothing in it is personal (the location is the search the page\'s address names).'
      };
    } else { console.error(id + ': no picture recipe for this kind of record'); bad++; continue; }
    fs.writeFileSync(path.join(work, id + '.html'), sheet({id, title: spec.title, caption: spec.caption, left: saved, right: spec.right, foot: spec.foot}));
    fs.writeFileSync(path.join(work, id + '.json'), JSON.stringify({id, zocdoc: spec.zocdoc, visitwise: spec.visitwise, caption: spec.caption}, null, 1) + '\n');
    console.log(id + ': ' + spec.caption);
  }
  if (bad) process.exit(1);
}

main();
