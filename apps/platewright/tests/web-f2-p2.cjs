'use strict';
// Browser checks of the recipe page and editor: header, round buttons, menu, comments, timeline, I Made This, cook mode, JSON, image (group P2).
// Each entry: async (s) => [ok, detail], s being the session of tests/web-session.cjs (page, mcp, go, press, twice,
// nav, idle, status, forms, event, phone). Run with: node tests/web-f2.cjs --group p2
const zlib = require('node:zlib');
const {sleep, WAIT, P} = require('./web-session.cjs');

// A press on a control that may be below the fold: scrolled into view first, as a person would.
const tap = async (s, loc) => { await loc.scrollIntoViewIfNeeded(); await s.press(loc); };
const recipe = async (s, id) => (await s.mcp.call(P + 'recipes.get', {id})).recipe;
const version = async s => (await s.mcp.call(P + 'household.get', {})).version;
// The page's state settles: no write queued, no read running.
const settle = async s => { await sleep(400); await s.idle(); await sleep(300); };
const openMenu = async s => { await tap(s, s.page.locator('.pw-rp-menu > button')); await s.page.waitForSelector('.pw-rp-menu .pw-kmenu', WAIT); };
const menuItem = (s, label) => s.page.locator(`.pw-rp-menu [role=menuitem]:has-text("${label}")`);
const pageError = s => s.page.locator('.pw-formpage .form-error');
// A 1 x 1 PNG made here (no picture file in the repository).
function png() {
  const crc = b => { let c, t = []; for (let n = 0; n < 256; n++) { c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; }
    let x = 0xffffffff; for (const v of b) x = t[(x ^ v) & 0xff] ^ (x >>> 8); return (x ^ 0xffffffff) >>> 0; };
  const chunk = (type, data) => { const len = Buffer.alloc(4); len.writeUInt32BE(data.length); const td = Buffer.concat([Buffer.from(type), data]); const c = Buffer.alloc(4); c.writeUInt32BE(crc(td)); return Buffer.concat([len, td, c]); };
  const ihdr = Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', zlib.deflateSync(Buffer.from([0, 46, 125, 87]))), chunk('IEND', Buffer.alloc(0))]);
}

const CHECKS = {
  async 'R1 the recipe page opens as Mealie\'s: header order, picture half, four round buttons, the menu, Platewright\'s parts below'(s) {
    const requests = []; s.page.on('request', r => requests.push(r.url()));
    await s.go('#/recipes/rec-baked-fish');
    const r = await recipe(s, 'rec-baked-fish');
    const y = sel => s.page.locator(sel).first().evaluate(e => { const b = e.getBoundingClientRect(); return {x: Math.round(b.left), y: Math.round(b.top + scrollY), w: Math.round(b.width), h: Math.round(b.height)}; });
    const order = ['.pw-rhead .left h2', '.pw-rp-stars', '.pw-rp-owner', '.pw-rp-desc', '.pw-rp-facts', '.pw-lastmade'];
    const ys = []; for (const sel of order) ys.push((await y(sel)).y);
    const inOrder = ys.every((v, i) => !i || v > ys[i - 1]);
    const head = await s.page.locator('.pw-rhead .left').innerText(), hero = await y('.pw-rhead .pw-thumb.hero'), left = await y('.pw-rhead .left'), art = await y('.pw-recipe');
    const yieldBox = await y('.pw-rp-yield'), times = await y('.pw-rp-times');
    const layout = s.phone ? hero.y < left.y && hero.w >= 380 : hero.x > left.x && hero.w >= 0.45 * art.w && times.x > yieldBox.x;
    const buttons = await s.page.locator('.pw-rp-buttons > button, .pw-rp-buttons > .pw-kebab > button').evaluateAll(bs => bs.map(b => b.getAttribute('aria-label')));
    await openMenu(s);
    const menu = await s.page.locator('.pw-rp-menu [role=menuitem]').allInnerTexts();
    await s.page.keyboard.press('Escape');
    const link = await s.page.locator('a.pw-rp-url').evaluate(a => ({href: a.getAttribute('href'), rel: a.rel, target: a.target}));
    const comments = (await y('.pw-rp-commentsect')).y, own = [];
    for (const h of ['Nutrition', 'Allergens', 'Check for the table', 'Revisions']) own.push((await y(`h3.pw-sect:has-text("${h}")`)).y);
    const cols = (await y('.pw-rcols')).y;
    // Real-data truths: the picture is a photo that covers its half; a line's published note is shown; nothing reads null/undefined/NaN.
    const img = await s.page.locator('.pw-rhead .pw-thumb.hero img').evaluate(i => ({src: i.getAttribute('src'), fit: getComputedStyle(i).objectFit, w: Math.round(i.getBoundingClientRect().width), box: Math.round(i.parentElement.getBoundingClientRect().width)}));
    const body = await s.page.locator('.pw-recipe').innerText();
    const truths = !img.src.includes('no-picture') && img.fit === 'cover' && img.w >= img.box - 2 && body.includes(r.lines[0].note) && !/null|undefined|NaN/.test(body);
    const ok = truths && inOrder && layout && /Nora/.test(head) && head.includes(r.description) && /Yield[\s\S]*6 servings/.test(head) && /Total time[\s\S]*35 min/.test(head) && /Last Made/.test(head) &&
      JSON.stringify(buttons) === JSON.stringify(['Favorite', 'Timeline', 'Edit recipe', 'More actions']) &&
      JSON.stringify(menu) === JSON.stringify(['Plan this', 'Add to List', 'Swap ingredients', 'Print', 'Archive']) &&
      link.href === r.original_url && /noopener/.test(link.rel) && link.target === '_blank' && !requests.some(u => u.startsWith(r.original_url.slice(0, 20))) &&
      comments > cols && own.every(v => v > comments) && own.every((v, i) => !i || v > own[i - 1]);
    return [ok, {img, truths, ys, layout, hero, left, buttons, menu, link, comments, own, head: head.slice(0, 200)}];
  },
  async 'R2 a recipe without a picture, a description or times shows the drawing and no empty rows; a new recipe made through the tools'(s) {
    const v = await version(s);
    const made = await s.mcp.call(P + 'recipes.create', {title: 'Plain rice with a very long title that runs over two lines on a phone', servings: 2, method_tags: ['simmer'], tags: [],
      lines: [{ingredient_id: 'ing-basmati-rice', quantity: 200, unit: 'g'}], steps: ['Rinse the rice, then simmer it covered in twice its volume of water until the water is gone and the grains are tender, about twelve minutes; rest it off the heat for five minutes before serving.'],
      active_minutes: null, total_minutes: null, expected_version: v, request_id: 'p2-r2-create'});
    await s.go('#/recipes/' + made.id);
    const head = await s.page.locator('.pw-rhead').innerText(), src = await s.page.locator('.pw-rhead .pw-thumb.hero img').getAttribute('src');
    const overflow = await s.page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    const empties = await s.page.locator('.pw-rp-desc, .pw-rp-times, a.pw-rp-url').count(), shownText = await s.page.locator('.pw-recipe').innerText();
    // A real variant (found from the data) has no web address of its own: no Original URL link, nothing reads null.
    let variantId = null;
    for (let off = 0; off !== null && !variantId;) { const pg = await s.mcp.call(P + 'recipes.search', {limit: 20, offset: off}); variantId = pg.items.find(x => x.variant_of)?.id || null; off = pg.next_offset; }
    await s.go('#/recipes/' + variantId);
    const variant = {id: variantId, links: await s.page.locator('a.pw-rp-url').count(), text: await s.page.locator('.pw-recipe').innerText()};
    const variantOk = !!variantId && variant.links === 0 && !/Original URL|null|undefined|NaN/.test(variant.text);
    const ok = variantOk && src.includes('no-picture') && !empties && /Serves 2/.test(head) && /Never/.test(head) &&
      /Household recipe|Nora/.test(head) && overflow <= 0 && !/null|undefined|NaN/.test(shownText);
    return [ok, {variant: {id: variant.id, links: variant.links}, src, head, overflow}];
  },
  async 'R3 stars and the heart are saved at once, every press counted, and the page stays on the recipe'(s) {
    await s.go('#/recipes/rec-curried-squash-stew');
    await tap(s, s.page.locator('.pw-rp-stars button[aria-label="Rate 3 stars"]')); await settle(s);
    const three = (await recipe(s, 'rec-curried-squash-stew')).my_rating;
    await tap(s, s.page.locator('.pw-rp-stars button[aria-label="Rate 3 stars"]')); await settle(s);
    const cleared = (await recipe(s, 'rec-curried-squash-stew')).my_rating;
    await tap(s, s.page.locator('.pw-rp-buttons button[aria-label=Favorite]')); await settle(s);
    const off = (await recipe(s, 'rec-curried-squash-stew')).favourite;
    await s.page.locator('.pw-rp-buttons button[aria-label=Favorite]').scrollIntoViewIfNeeded(); await s.twice(s.page.locator('.pw-rp-buttons button[aria-label=Favorite]'), 150); await sleep(800); await settle(s);
    const back = await recipe(s, 'rec-curried-squash-stew');
    const title = await s.page.locator('.pw-rhead h2').innerText(), pressed = await s.page.locator('.pw-rp-buttons button[aria-label=Favorite]').getAttribute('aria-pressed');
    const st = await s.status();
    return [three === 3 && cleared === null && off === false && back.favourite === false && pressed === 'false' && title === 'Curried Squash Stew' && !st.error,
      {three, cleared, off, after: back.favourite, pressed, title, st}];
  },
  async 'R4 comments: add, edit and delete your own (MCP), others\' have no menu, a blank comment is stopped and keeps the text'(s) {
    await s.go('#/recipes/rec-curried-squash-stew');
    const box = s.page.locator('.pw-rp-newcomment textarea');
    await box.fill('   '); await tap(s, s.page.locator('.pw-rp-submit')); await sleep(300);
    const blank = {msg: await s.page.locator('.pw-rp-newcomment .form-error').textContent(), code: await s.page.locator('.pw-rp-newcomment .form-error').getAttribute('data-code'), kept: await box.inputValue()};
    await box.fill('Lovely with jasmine rice.'); await tap(s, s.page.locator('.pw-rp-submit')); await settle(s);
    let r = await recipe(s, 'rec-curried-squash-stew'); const added = r.comments.find(c => c.text === 'Lovely with jasmine rice.');
    const afterAdd = {empty: await box.inputValue() === '', focus: await s.page.evaluate(() => document.activeElement?.getAttribute('aria-label')), shown: await s.page.locator('.pw-rp-comments').innerText()};
    const evanMenu = await s.page.locator('[data-comment-id="cmt-0001"] .pw-kebab').count();
    await tap(s, s.page.locator(`[data-comment-id="${added.id}"] .pw-kebab > button`)); await tap(s, s.page.locator('.pw-rp-cmenu [role=menuitem]:has-text("Edit")'));
    const d = s.page.locator('dialog[open][data-operation="platewright.recipes.comment.update"]'); await d.waitFor(WAIT);
    await d.locator('textarea').fill('Lovely with jasmine rice and lime.'); await tap(s, d.locator('button[type=submit]')); await d.waitFor({state: 'detached', ...WAIT}); await settle(s);
    r = await recipe(s, 'rec-curried-squash-stew'); const edited = r.comments.find(c => c.id === added.id);
    const editedShown = await s.page.locator(`[data-comment-id="${added.id}"]`).innerText();
    await tap(s, s.page.locator(`[data-comment-id="${added.id}"] .pw-kebab > button`)); await tap(s, s.page.locator('.pw-rp-cmenu [role=menuitem]:has-text("Delete")'));
    const c = s.page.locator('dialog[open][data-operation="platewright.recipes.comment.remove"]'); await c.waitFor(WAIT);
    const ask = await c.locator('h2').innerText();
    await tap(s, c.locator('button[type=submit]')); await c.waitFor({state: 'detached', ...WAIT}); await settle(s);
    r = await recipe(s, 'rec-curried-squash-stew');
    const ok = blank.msg === 'Write a comment first.' && blank.code === 'form_check' && blank.kept === '   ' && added && added.own && afterAdd.empty && afterAdd.focus === 'Join the conversation' &&
      afterAdd.shown.includes('Lovely with jasmine rice.') && evanMenu === 0 && edited.text === 'Lovely with jasmine rice and lime.' && editedShown.includes('Lovely with jasmine rice and lime.') &&
      ask === 'Delete your comment?' && !r.comments.some(x => x.id === added.id) && !(await s.page.locator(`[data-comment-id="${added.id}"]`).count());
    return [ok, {blank, added, afterAdd, evanMenu, edited, editedShown, ask}];
  },
  async 'R5 the Timeline dialog lists the recipe\'s timeline newest first; I Made This records the day and the note (MCP)'(s) {
    await s.go('#/recipes/rec-curried-squash-stew');
    const before = await recipe(s, 'rec-curried-squash-stew');
    await tap(s, s.page.locator('.pw-rp-buttons button[aria-label=Timeline]'));
    const tl = s.page.locator('dialog[open].pw-rp-tl'); await tl.waitFor(WAIT);
    const rows = await tl.locator('.pw-rp-tlist > li').count(), first = await tl.locator('.pw-rp-tlist > li').first().innerText();
    const newest = [...before.timeline].sort((a, b) => b.at.localeCompare(a.at))[0];
    await tap(s, tl.locator('button:has-text("Close")')); await tl.waitFor({state: 'detached', ...WAIT});
    await tap(s, s.page.locator('.pw-lastmade button'));
    const d = s.page.locator('dialog[open][data-operation="platewright.recipes.made"]'); await d.waitFor(WAIT);
    const single = (await s.forms()).length === 1;
    await d.locator('input[type=date]').fill('2026-11-01'); await d.locator('textarea').fill('Made it with squash.');
    await tap(s, d.locator('button[type=submit]')); await d.waitFor({state: 'detached', ...WAIT}); await settle(s);
    const after = await recipe(s, 'rec-curried-squash-stew'), entry = after.timeline.find(t => t.message === 'Made it with squash.');
    const pill = await s.page.locator('.pw-lastmade').innerText();
    const ok = rows === before.timeline.length && first.includes(newest.subject) && single && entry && entry.at.startsWith('2026-11-01') && after.last_made.startsWith('2026-11-01') &&
      /1 Nov 2026/.test(pill) && (await s.page.locator('.pw-rhead h2').innerText()) === 'Curried Squash Stew';
    return [ok, {rows, n: before.timeline.length, first: first.slice(0, 80), newest: newest.subject, entry, last: after.last_made, pill}];
  },
  async 'R6 Cook Mode: its own address that survives a reload, the current step moves on, close returns to the page'(s) {
    await s.go('#/recipes/rec-curried-squash-stew');
    await tap(s, s.page.locator('.pw-rp-cook')); await sleep(500);
    const url1 = s.page.url(), header1 = await s.page.locator('.pw-recipe .pw-rhead').count();
    await s.page.reload(); await s.idle(); await sleep(800);
    const url2 = s.page.url(), cook = await s.page.locator('.pw-rp-cookmode').count(), header2 = await s.page.locator('.pw-recipe .pw-rhead').count();
    const step0 = await s.page.locator('.pw-rp-cooksteps li[aria-current=step]').innerText();
    await tap(s, s.page.locator('.pw-rp-cooksteps li').first()); await sleep(200);
    const step1 = await s.page.locator('.pw-rp-cooksteps li[aria-current=step]').innerText();
    const ingredients = await s.page.locator('.pw-rp-cooking .pw-ing tr').count();
    await tap(s, s.page.locator('button[aria-label="Close cook mode"]')); await sleep(600);
    const url3 = s.page.url(), header3 = await s.page.locator('.pw-recipe .pw-rhead').count();
    const ok = url1.endsWith('#/recipes/rec-curried-squash-stew?cook=true') && header1 === 0 && url2 === url1 && cook === 1 && header2 === 0 && step0.startsWith('Step: 1') && step1.startsWith('Step: 2') &&
      ingredients === 10 && url3.endsWith('#/recipes/rec-curried-squash-stew') && header3 === 1;
    return [ok, {url1, url2, url3, header1, header2, header3, step0: step0.slice(0, 8), step1: step1.slice(0, 8), ingredients}];
  },
  async 'R7 Copy ingredients puts the shown lines on the clipboard; Keep Screen Awake turns on or says why it cannot'(s) {
    await s.page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await s.go('#/recipes/rec-curried-squash-stew');
    await tap(s, s.page.locator('button[aria-label="Copy ingredients"]')); await sleep(500);
    const clip = await s.page.evaluate(() => navigator.clipboard.readText()), st = await s.status();
    const sw = s.page.locator('.pw-rp-awake input[role=switch]');
    const supported = await s.page.evaluate(() => 'wakeLock' in navigator), disabled = await sw.isDisabled();
    let on = null, err = null;
    if (!disabled) { await tap(s, sw); await sleep(3800); on = await sw.isChecked(); err = (await s.status()).text; if (on) { await tap(s, sw); await sleep(300); } }
    const awakeOk = supported ? !disabled && (on === true || /did not keep the screen awake/.test(err)) : disabled && /cannot keep the screen awake/.test(await s.page.locator('.pw-rp-awake').innerText());
    return [clip.split('\n')[0] === '1 tbsp Vegetable oil 1 tablespoon vegetable oil' && clip.split('\n').length === 10 && /Ingredients copied/.test(st.text) && awakeOk, {clip, st, supported, disabled, on, err}];
  },
  async 'R8 the editor: Archive, JSON, Close, Save on the picture\'s foot; description, yield and web address saved (MCP); a bad address is stopped'(s) {
    const before0 = await recipe(s, 'rec-banana-bread');
    await s.go('#/recipes/rec-banana-bread');
    await tap(s, s.page.locator('.pw-rp-buttons button[aria-label="Edit recipe"]')); await s.page.waitForSelector('section.pw-formpage', WAIT); await sleep(300);
    const bar = await s.page.locator('.pw-editbar button').allInnerTexts();
    const f = s.page.locator('section.pw-formpage');
    await f.locator('label.field:has-text("Description") textarea').fill('A moist loaf for very ripe bananas.');
    await f.locator('label:has-text("Yield text") input').fill('1 loaf, 10 slices');
    await f.locator('label.field:has-text("Original URL") input').fill('www.example.org/bread');
    await tap(s, f.locator('button[type=submit]')); await sleep(600);
    const url0 = before0.original_url;
    const bad = {msg: await pageError(s).textContent(), code: await pageError(s).getAttribute('data-code'), r: (await recipe(s, 'rec-banana-bread')).original_url};
    await f.locator('label.field:has-text("Original URL") input').fill('https://www.example.org/banana-bread-2');
    await tap(s, f.locator('button[type=submit]')); await f.waitFor({state: 'detached', ...WAIT}); await settle(s);
    const r = await recipe(s, 'rec-banana-bread');
    const shown = await s.page.locator('.pw-rhead').innerText();
    const ok = JSON.stringify(bar.map(x => x.trim())) === JSON.stringify(['Archive', 'JSON', 'Close', 'Save changes']) && /full web address, beginning with http or https/.test(bad.msg) && bad.code === 'form_check' &&
      bad.r === url0 && !!url0 && r.description === 'A moist loaf for very ripe bananas.' && r.yield_text === '1 loaf, 10 slices' &&
      r.original_url === 'https://www.example.org/banana-bread-2' && shown.includes('A moist loaf for very ripe bananas.') && shown.includes('1 loaf, 10 slices') && s.page.url().endsWith('#/recipes/rec-banana-bread');
    return [ok, {bar, bad, r: [r.description, r.yield_text, r.original_url, r.revision]}];
  },
  async 'R9 categories, tags and tools chosen in the editor are saved with recipes.organize (MCP)'(s) {
    const before = await recipe(s, 'rec-banana-bread'), orgs = await s.mcp.call(P + 'organizers.list', {});
    const cat = orgs.categories.find(c => !before.category_ids.includes(c.id)), tool = orgs.tools.find(c => !before.tool_ids.includes(c.id));
    await s.go('#/recipes/rec-banana-bread?edit=true'); await s.page.waitForSelector('section.pw-formpage', WAIT); await sleep(300);
    const f = s.page.locator('section.pw-formpage');
    await f.locator('select[aria-label=Categories]').selectOption(cat.id); await f.locator('select[aria-label=Tools]').selectOption(tool.id);
    const chips = await f.locator('[data-picker=categories] .pw-chip').allInnerTexts();
    await tap(s, f.locator('button[type=submit]')); await f.waitFor({state: 'detached', ...WAIT}); await settle(s);
    const after = await recipe(s, 'rec-banana-bread');
    return [after.category_ids.includes(cat.id) && after.tool_ids.includes(tool.id) && after.revision === before.revision && chips.some(c => c.includes(cat.name)),
      {cat: cat.id, tool: tool.id, ids: [after.category_ids, after.tool_ids], rev: [before.revision, after.revision], chips}];
  },
  async 'R10 JSON on shows the recipe\'s JSON; unreadable JSON keeps the text with the App\'s message; JSON save commits (MCP)'(s) {
    await s.go('#/recipes/rec-banana-bread?edit=true'); await s.page.waitForSelector('section.pw-formpage', WAIT); await sleep(300);
    await tap(s, s.page.locator('.pw-rp-json-toggle')); await s.page.waitForSelector('.pw-rp-jsonview:not([hidden])', WAIT);
    const text = s.page.locator('textarea.pw-rp-json'), loaded = await text.inputValue(), server = (await s.mcp.call(P + 'recipes.json.get', {id: 'rec-banana-bread'})).json;
    const pressed = await s.page.locator('.pw-rp-json-toggle').getAttribute('aria-pressed'), formHidden = await s.page.locator('.pw-rp-formfields').isHidden();
    await text.fill('{"title": "Banana Bread", "servings": "ten"}');
    await tap(s, s.page.locator('section.pw-formpage button[type=submit]')); await s.page.waitForFunction(() => document.querySelector('.pw-formpage .form-error')?.textContent, null, WAIT);
    const refused = {msg: await pageError(s).textContent(), code: await pageError(s).getAttribute('data-code'), kept: await text.inputValue()};
    await text.fill('{"title": "Banana Bread');
    await tap(s, s.page.locator('.pw-rp-json-toggle')); await sleep(300);
    const unreadable = {msg: await pageError(s).textContent(), still: await s.page.locator('.pw-rp-jsonview').isVisible()};
    await text.fill(JSON.stringify({...JSON.parse(server), title: 'Banana Bread with walnuts'}, null, 2));
    await tap(s, s.page.locator('section.pw-formpage button[type=submit]')); await s.page.waitForSelector('section.pw-formpage', {state: 'detached', ...WAIT}); await settle(s);
    const r = await recipe(s, 'rec-banana-bread');
    const ok = loaded === server && pressed === 'true' && formHidden && refused.code === 'invalid_json' && refused.kept === '{"title": "Banana Bread", "servings": "ten"}' && /servings/.test(refused.msg) &&
      /The JSON cannot be read/.test(unreadable.msg) && unreadable.still && r.title === 'Banana Bread with walnuts' && (await s.page.locator('.pw-rhead h2').innerText()) === 'Banana Bread with walnuts';
    return [ok, {same: loaded === server, pressed, formHidden, refused, unreadable, title: r.title}];
  },
  async 'R11 image upload: a 1 x 1 PNG is stored (MCP) and named under the picture, which stays the page\'s own; a 600 KB file is stopped'(s) {
    await s.go('#/recipes/rec-banana-bread?edit=true'); await s.page.waitForSelector('section.pw-formpage', WAIT); await sleep(300);
    const src0 = await s.page.locator('.pw-formpage .pw-thumb.hero img').getAttribute('src');
    await tap(s, s.page.locator('.pw-rp-imgrow button:has-text("Image")'));
    const card = s.page.locator('dialog[open].pw-rp-imgcard'); await card.waitFor(WAIT);
    await card.locator('input[type=file]').setInputFiles({name: 'big.png', mimeType: 'image/png', buffer: Buffer.alloc(600 * 1024, 1)});
    await tap(s, card.locator('button:has-text("Upload")')); await sleep(400);
    const big = {msg: await card.locator('.form-error').textContent(), code: await card.locator('.form-error').getAttribute('data-code'), image: (await recipe(s, 'rec-banana-bread')).image};
    await card.locator('input[type=file]').setInputFiles({name: 'dot.png', mimeType: 'image/png', buffer: png()});
    const preview = await card.locator('img.pw-rp-preview').getAttribute('src');
    await tap(s, card.locator('button:has-text("Upload")')); await card.waitFor({state: 'detached', ...WAIT}); await settle(s);
    const r = await recipe(s, 'rec-banana-bread');
    const caption = await s.page.locator('.pw-formpage .pw-rp-photo').innerText();
    await tap(s, s.page.locator('.pw-editbar button:has-text("Close")')); await s.page.waitForSelector('section.pw-formpage', {state: 'detached', ...WAIT}); await settle(s);
    const pageCaption = await s.page.locator('.pw-recipe .pw-rp-photo').innerText(), src1 = await s.page.locator('.pw-recipe .pw-thumb.hero img').getAttribute('src');
    const ok = big.msg === 'Pictures can be at most 512 KB.' && big.code === 'form_check' && big.image === null && /^blob:/.test(preview || '') && r.image && r.image.filename === 'dot.png' &&
      /Photo uploaded: dot\.png/.test(caption) && /Photo uploaded: dot\.png/.test(pageCaption) && src1 === src0 && !/^blob:/.test(src1);
    return [ok, {big, preview: (preview || '').slice(0, 10), image: r.image, caption, pageCaption, src0, src1}];
  },
  async 'R12 Add to List puts the ticked lines on the chosen list, one line each (MCP)'(s) {
    const v = await version(s);
    const list = await s.mcp.call(P + 'shopping.lists.set', {name: 'Market', expected_version: v, request_id: 'p2-r12-list'});
    await s.go('#/recipes/rec-curried-squash-stew');
    await openMenu(s); await tap(s, menuItem(s, 'Add to List'));
    // One Add to List dialog serves the card menu and the recipe page (the amounts shown on the page are added).
    const d = s.page.getByRole('dialog', {name: 'Add to List', exact: true}); await d.waitFor(WAIT);
    const sel = d.locator('select[aria-label="Shopping list"]');
    const options = await sel.locator('option').allInnerTexts();
    const overview = (await s.mcp.call(P + 'shopping.lists.get', {})).lists;
    const mainChosen = (await sel.inputValue()) === overview.find(l => l.main).id;
    await sel.selectOption(list.id);
    const boxes = d.locator('input[type=checkbox]'), n = await boxes.count();
    for (let i = 2; i < n; i++) await boxes.nth(i).uncheck();
    await tap(s, d.locator('button[type=submit]')); await d.waitFor({state: 'detached', ...WAIT}); await settle(s);
    const got = await s.mcp.call(P + 'shopping.lists.get', {id: list.id});
    const names = (got.list?.lines || []).map(l => l.ingredient_id).sort();
    const st = await s.status();
    return [mainChosen && JSON.stringify(options) === JSON.stringify(overview.map(l => l.name)) && n === 10 && JSON.stringify(names) === JSON.stringify(['ing-onion', 'ing-vegetable-oil']) && /Added 2 ingredients to Market/.test(st.text) &&
      (await s.page.locator('.pw-rhead h2').innerText()) === 'Curried Squash Stew', {options, n, names, st, list: list.id}];
  },
};

module.exports = {CHECKS};
