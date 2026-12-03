'use strict';
// Captures the reference side of the GUI comparison (plan section 4, "Reference comparison plan") as real
// screenshots of Zendesk's public pages, and records what could not be captured and why. It needs the network
// (support.zendesk.com, www.zendesk.com and the documentation image bucket the articles load), so it is not part
// of `npm run evidence`; run it on purpose and commit what it writes:
//   node apps/counterline/scripts/reference-capture.cjs      (or `npm run evidence:reference` in apps/counterline)
// Writes evidence/reference/zendesk-*.jpg and evidence/reference/capture.json (URL, capture date, viewport, the
// element captured, what was redacted, size and SHA-256 of each file). scripts/reference-pairs.cjs then composes
// the side-by-side pairs from these files without the network, so `npm run evidence` stays reproducible.
//
// Rules this script keeps: public pages only, no sign-in, nothing typed or sent; only paths robots.txt allows
// (support.zendesk.com disallows /hc/*/search and /hc/*/requests/ except /requests/new); requests spaced apart;
// no bot challenge is solved: a page that answers with one is recorded as such. People's names and pictures
// (article authors, commenters) are blurred before the screenshot. The screenshots are Zendesk's property, not
// covered by this package's MIT license (see evidence/reference/NOTICE), and are kept only as review evidence.
const fs = require('node:fs'), path = require('node:path'), crypto = require('node:crypto'), {spawnSync} = require('node:child_process');
const OUT = path.resolve(__dirname, '../evidence/reference');
const sha = b => crypto.createHash('sha256').update(b).digest('hex');
const sleep = ms => new Promise(r => setTimeout(r, ms));
const SPACING = 8000;

const HC = 'https://support.zendesk.com/hc/en-us/articles/';
const ARTICLE_GUIDE = HC + '4408837910426-Help-center-guide-for-end-users';
const ARTICLE_REQUESTS = HC + '4408846805530-Submitting-and-tracking-requests-in-the-help-center-Customer-Portal';
const ARTICLE_MESSAGES = HC + '4408831142554-Using-structured-messages-in-Zendesk-Chat';
// People's names and pictures on a help-center page: authors, commenters and their avatars.
const PEOPLE = ['a[href*="/profiles/"]', 'img[src*="gravatar"]', 'img[src*="/system/photos/"]', 'img[alt*="avatar" i]', '[class*="avatar" i]'];

// What is captured. `page`: the viewport of a live public page. `figure`: one product screenshot that Zendesk
// publishes inside a public help article, captured as the page renders it (element screenshot).
const CAPTURES = [
  {id: 'zendesk-hc-article-1280', kind: 'page', url: ARTICLE_GUIDE, viewport: [1280, 800], workflow: 'W1 Help center article',
    shows: 'Zendesk\'s own help center (support.zendesk.com, built on Zendesk Guide): header, search box, breadcrumbs and the top of an article.'},
  {id: 'zendesk-hc-article-390', kind: 'page', url: ARTICLE_GUIDE, viewport: [390, 844], workflow: 'W1 Help center article (phone width)',
    shows: 'The same help-center article at phone width.'},
  // `blur`: boxes (fractions of the figure: left, top, right, bottom) over people's names, photos and addresses.
  {id: 'zendesk-hc-search-results', kind: 'figure', url: ARTICLE_GUIDE, selector: 'img[src*="guide-content-tag-search-results"]', viewport: [1280, 800], workflow: 'W1 Help center search',
    blur: [[0.755, 0.215, 0.855, 0.275], [0.755, 0.415, 0.855, 0.475], [0.755, 0.61, 0.855, 0.67], [0.755, 0.81, 0.855, 0.87]],
    shows: 'Help-center search results as documented by Zendesk (figure in "Help center guide for end users"). The live search page is disallowed by robots.txt (/hc/*/search), so the documented screenshot is used.'},
  {id: 'zendesk-request-form', kind: 'figure', url: ARTICLE_REQUESTS, selector: 'img[src*="hc_request_form"]', viewport: [1280, 800], workflow: 'W1 Case intake',
    blur: [[0.01, 0.10, 0.32, 0.165]],
    shows: 'The "Submit a request" form as documented by Zendesk. The live form (/hc/en-us/requests/new) answered with a Cloudflare challenge, which is not solved.'},
  {id: 'zendesk-messaging-quick-replies', kind: 'figure', url: ARTICLE_MESSAGES, selector: 'img[src*="chat_quick_replies"]', viewport: [1280, 800], workflow: 'W2 Conversation with quick replies',
    blur: [[0.04, 0.42, 0.19, 0.52], [0.22, 0.372, 0.40, 0.418]],
    shows: 'A customer chat with quick-reply buttons as documented by Zendesk ("Using structured messages in Zendesk Chat").'},
  {id: 'zendesk-messaging-buttons', kind: 'figure', url: ARTICLE_MESSAGES, selector: 'img[src*="chat_button_template"]', viewport: [1280, 800], workflow: 'W3 Offer with actions',
    shows: 'A chat message with action buttons (button template) as documented by Zendesk; the nearest public counterpart of an offer card with Accept and Decline.'},
  {id: 'zendesk-request-list', kind: 'figure', url: ARTICLE_REQUESTS, selector: 'img[src*="knw-requests"]', viewport: [1280, 800], workflow: 'W4 Case list with status',
    shows: 'The customer\'s "My requests" list with a status per request, as documented by Zendesk. The live list needs sign-in and /hc/*/requests/ is disallowed by robots.txt.'},
  {id: 'zendesk-request-view', kind: 'figure', url: ARTICLE_REQUESTS, selector: 'img[src*="Guide-Request-EU-View"]', viewport: [1280, 800], workflow: 'W4 Case view with status',
    blur: [[0.83, 0.02, 0.99, 0.075], [0.01, 0.375, 0.23, 0.45], [0.80, 0.37, 0.97, 0.42]],
    shows: 'One request with its conversation and its status, as documented by Zendesk. The live view needs sign-in.'}
];
// Hosts probed with curl (no redirects followed), and the robots.txt each publishes.
const PROBES = ['https://support.zendesk.com/robots.txt', 'https://support.zendesk.com/hc/en-us/requests/new', 'https://www.zendesk.com/robots.txt', 'https://www.zendesk.com/service/messaging/',
  'https://web-assets.zendesk.com/', 'https://zen-marketing-documentation.s3.amazonaws.com/docs/en/chat_quick_replies.png'];

function curlProbe(url) {
  const r = spawnSync('curl', ['-sS', '-o', '/dev/null', '-D', '-', '-w', '\n%{http_code}', '--max-time', '20', url], {encoding: 'utf8'});
  const lines = (r.stdout || '').trim().split('\n'), status = Number(lines.pop()) || null, headers = lines.join('\n').toLowerCase();
  const outcome = !status ? (/CONNECT tunnel failed, response 403/.test(r.stderr || '') ? 'refused by the network proxy (host not allowed in this environment)' : 'no answer') : /cf-mitigated: challenge/.test(headers) ? 'bot challenge (Cloudflare); not solved'
    : status >= 300 && status < 400 ? 'redirect' : status < 400 ? 'reachable' : 'refused by the site';
  return {url, client: 'curl', http_status: status, outcome};
}

// Blurs people's names and pictures on the page (and inside a figure's surroundings) before a screenshot.
async function redact(page) {
  return page.evaluate(selectors => {
    const hit = [...document.querySelectorAll(selectors.join(','))].filter(n => { const r = n.getBoundingClientRect(); return r.width > 0 && r.height > 0; });
    for (const n of hit) n.style.setProperty('filter', 'blur(7px)', 'important');
    return hit.length;
  }, PEOPLE);
}

// Blurs the given boxes (fractions of the element) by laying a blurring overlay over them.
async function blurBoxes(target, boxes) {
  if (!boxes?.length) return 0;
  await target.evaluate((node, boxes) => {
    const r = node.getBoundingClientRect();
    for (const [x0, y0, x1, y1] of boxes) {
      const d = document.createElement('div');
      Object.assign(d.style, {position: 'absolute', left: `${r.left + scrollX + x0 * r.width}px`, top: `${r.top + scrollY + y0 * r.height}px`, width: `${(x1 - x0) * r.width}px`, height: `${(y1 - y0) * r.height}px`,
        backdropFilter: 'blur(5px)', background: 'rgba(255,255,255,.2)', zIndex: '2147483647', pointerEvents: 'none'});
      document.body.append(d);
    }
  }, boxes);
  return boxes.length;
}

async function main() {
  let chromium;
  try { ({chromium} = require(require.resolve('playwright', {paths: [path.resolve(__dirname, '../../..')]}))); } catch { ({chromium} = require('playwright')); }
  fs.mkdirSync(OUT, {recursive: true});
  const probes = PROBES.map(curlProbe);
  const proxy = process.env.HTTPS_PROXY || process.env.https_proxy;
  const browser = await chromium.launch({headless: true, ...(proxy ? {proxy: {server: proxy}} : {})});
  const captures = [];
  try {
    // The live request form, opened once in the browser too: it answers with a challenge, recorded and left alone.
    {
      const context = await browser.newContext({viewport: {width: 1280, height: 800}, deviceScaleFactor: 1, locale: 'en-US'});
      const page = await context.newPage();
      const res = await page.goto('https://support.zendesk.com/hc/en-us/requests/new', {waitUntil: 'load', timeout: 60000}).catch(() => null);
      probes.push({url: 'https://support.zendesk.com/hc/en-us/requests/new', client: 'Chromium', http_status: res?.status() ?? null, title: await page.title().catch(() => null),
        outcome: res && res.status() === 403 && /moment|verif/i.test(await page.title().catch(() => '')) ? 'bot challenge (Cloudflare); not solved' : res ? 'answered' : 'no answer'});
      // The product page loads in a browser (curl gets a Cloudflare refusal), but its product images come from
      // web-assets.zendesk.com, which this environment's network does not allow; recorded, not worked around.
      const product = await context.newPage();
      const pr = await product.goto('https://www.zendesk.com/service/messaging/', {waitUntil: 'load', timeout: 60000}).catch(() => null);
      for (let at = 0; at < 2000; at += 500) { await product.evaluate(v => window.scrollTo(0, v), at).catch(() => {}); await product.waitForTimeout(300); }
      await product.waitForTimeout(2000);
      const broken = await product.evaluate(() => [...document.querySelectorAll('img[src*="web-assets.zendesk.com"]')].map(i => ({alt: i.alt, loaded: i.complete && i.naturalWidth > 0})).filter(i => i.alt)).catch(() => []);
      probes.push({url: 'https://www.zendesk.com/service/messaging/', client: 'Chromium', http_status: pr?.status() ?? null, title: await product.title().catch(() => null),
        outcome: `page loads; ${broken.filter(i => !i.loaded).length} of ${broken.length} product images from web-assets.zendesk.com did not load (host refused by the network proxy)`});
      await context.close();
    }
    for (const [n, spec] of CAPTURES.entries()) {
      await sleep(n ? SPACING : SPACING / 2);
      console.error('capturing ' + spec.id);
      const context = await browser.newContext({viewport: {width: spec.viewport[0], height: spec.viewport[1]}, deviceScaleFactor: 1, locale: 'en-US', reducedMotion: 'reduce'});
      const page = await context.newPage();
      const res = await page.goto(spec.url, {waitUntil: 'load', timeout: 60000});
      await page.waitForTimeout(3000);
      const entry = {id: spec.id, workflow: spec.workflow, kind: spec.kind, url: spec.url, http_status: res.status(), page_title: await page.title(), shows: spec.shows,
        viewport: `${spec.viewport[0]}x${spec.viewport[1]}`, device_scale_factor: 1, element: spec.selector || null};
      let buf;
      if (spec.kind === 'figure') {
        const target = page.locator(spec.selector).first();
        // Lazy images load as the page is scrolled towards them, as a reader would.
        const y = await target.evaluate(n => n.getBoundingClientRect().top + scrollY);
        for (let at = 0; at < y; at += 500) { await page.evaluate(v => window.scrollTo(0, v), at); await page.waitForTimeout(250); }
        await target.scrollIntoViewIfNeeded();
        await page.waitForFunction(img => img.complete && img.naturalWidth > 0 && !/^data:/.test(img.currentSrc || img.src), await target.elementHandle(), {timeout: 30000});
        await page.waitForTimeout(800);
        entry.image_url = await target.evaluate(img => img.currentSrc || img.src);
        entry.redacted_elements = await redact(page);
        entry.redacted_boxes = spec.blur || [];
        await blurBoxes(target, spec.blur);
        await page.waitForTimeout(300);
        buf = await target.screenshot({type: 'jpeg', quality: 80, animations: 'disabled'});
      } else {
        await page.evaluate(() => window.scrollTo(0, 0));
        entry.redacted_elements = await redact(page);
        await page.waitForTimeout(500);
        buf = await page.screenshot({type: 'jpeg', quality: 75, animations: 'disabled'});
      }
      const file = spec.id + '.jpg';
      fs.writeFileSync(path.join(OUT, file), buf);
      const dims = await page.evaluate(b64 => new Promise(r => { const i = new Image(); i.onload = () => r([i.naturalWidth, i.naturalHeight]); i.src = 'data:image/jpeg;base64,' + b64; }), buf.toString('base64'));
      Object.assign(entry, {file: 'reference/' + file, width: dims[0], height: dims[1], bytes: buf.length, sha256: sha(buf)});
      captures.push(entry);
      await context.close();
    }
  } finally { await browser.close(); }

  const capture = {
    schema: 'counterline.reference-capture.v1',
    captured_on: new Date().toISOString().slice(0, 10),
    method: 'Playwright Chromium (headless) through the environment\'s HTTPS proxy, deviceScaleFactor 1, locale en-US; a live page is captured as its first screen at the stated viewport, a documentation figure as the element the article page renders; JPEG; requests spaced 8 s apart. Host probes with curl.',
    redaction: 'Before each screenshot, people\'s names and pictures on the page (links to user profiles, avatars) are blurred in the page. The documentation figures show Zendesk\'s sample data.',
    robots: 'support.zendesk.com/robots.txt disallows /hc/*/search and /hc/*/requests/ (allows /hc/*/requests/new); www.zendesk.com/robots.txt (read in Chromium; curl gets a Cloudflare 403) allows /service/. Only allowed paths are opened.',
    rights: 'The screenshots are Zendesk\'s property (pages and product screenshots from Zendesk\'s public help center and documentation); they are not covered by this package\'s MIT license and are kept only as review evidence for a workflow comparison. See NOTICE.',
    probes, captures,
    not_captured: [
      {view: 'Live help-center search results', reason: 'support.zendesk.com/robots.txt disallows /hc/*/search.', alternative: 'zendesk-hc-search-results.jpg, Zendesk\'s documented screenshot of the same page.'},
      {view: 'Live "Submit a request" form', reason: 'support.zendesk.com/hc/en-us/requests/new answers with a Cloudflare challenge (HTTP 403), which is not solved.', alternative: 'zendesk-request-form.jpg, the documented form.'},
      {view: 'Live request list and request view with status', reason: 'They need a signed-in customer and /hc/*/requests/ is disallowed by robots.txt.', alternative: 'zendesk-request-list.jpg and zendesk-request-view.jpg, the documented views.'},
      {view: 'Zendesk product page images (www.zendesk.com/service/messaging/)', reason: 'The page loads, but its product images are served from web-assets.zendesk.com, which this environment\'s network proxy refuses; not worked around.', alternative: 'The documented conversation views from support.zendesk.com below.'},
      {view: 'A live messaging conversation', reason: 'A real conversation would mean writing to Zendesk\'s own support team or AI agent; nothing is sent.', alternative: 'zendesk-messaging-quick-replies.jpg and zendesk-messaging-buttons.jpg, the documented conversation views.'},
      {view: 'Identity checks and retention offers inside a signed-in issuer chat', reason: 'Not publicly documented by Zendesk or any issuer (the approved plan says so).', alternative: 'Described in evidence/parity.md with reproduction steps; no image is invented.'}
    ]
  };
  fs.writeFileSync(path.join(OUT, 'capture.json'), JSON.stringify(capture, null, 2) + '\n');
  return capture;
}
if (require.main === module) main().then(c => { for (const p of c.probes) console.log(`${p.client} ${p.url}: ${p.outcome} (${p.http_status})`); for (const x of c.captures) console.log(`${x.id}: ${x.http_status} ${x.width}x${x.height} ${x.bytes} bytes, ${x.redacted_elements} redacted`); })
  .catch(e => { console.error(e); process.exit(1); });
module.exports = {main};
