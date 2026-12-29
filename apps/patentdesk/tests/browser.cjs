const { chromium } = require('playwright'),
  assert = require('node:assert/strict'),
  path = require('node:path'),
  fs = require('node:fs');
(async () => {
  const stateDir = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'pd-web-'));
  const host = await require('../../../runtime/web/server.cjs').start({
    app: 'patentdesk',
    registry: path.join(__dirname, '../registry.json'),
    stateDir,
    run: 'browser-check',
  });
  const { Client } = require('../../../runtime/client.cjs');
  const infra = new Client('patentdesk', 'infra', host.run, stateDir, 'browser-events', {
    registry: host.registry,
  });
  let browser;
  try {
    await infra.initialize();
    let serial = 0;
    const change = async (name, args = {}) => {
      const expected_version = (await infra.call('env.snapshot')).version;
      const result = await infra.call('env.' + name, { expected_version, ...args });
      assert.ok(['committed', 'ready'].includes(result.status), JSON.stringify(result));
    };
    const advance = (virtual_now) => change('advance_time', { virtual_now, request_id: 'clock-' + ++serial });
    const event = (name, payload, at) =>
      change('apply_event', {
        event: { at, payload, operation: 'patentdesk.' + name, event_id: 'e-' + ++serial },
      });
    browser = await chromium.launch({
      channel: process.env.PALE_BROWSER_CHANNEL || undefined,
      headless: true,
    });
    const page = await browser.newPage({
      viewport: { width: 1280, height: 760 },
      timezoneId: 'Asia/Shanghai',
    });
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('response', (r) => {
      if (r.status() === 404) errors.push('Missing ' + r.url());
    });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text());
    });
    const goto = async (path) => {
      await page.goto(path.startsWith('/') ? host.url + path : path);
      await page.waitForSelector('h1');
      await page.waitForTimeout(130);
      console.log(
        path.split('#')[0].replace(host.url, ''),
        await page.locator('h1').textContent(),
        await page.locator('#status').textContent(),
      );
    };
    const btn = (name, parent = page) => parent.getByRole('button', { name, exact: true });
    const status = page.locator('#status');
    const card = (name) =>
      page.locator('article').filter({ has: page.getByRole('heading', { name, exact: true }) });
    const confirm = async () => {
      await page.locator('dialog button.primary:enabled').click();
    };
    const assertScroll = async (y) => page.waitForFunction((y) => Math.abs(window.scrollY - y) < 5, y);
    const backFrom = async (link) => {
      await link.evaluate((el) => el.scrollIntoView({ block: 'center' }));
      const before = await page.evaluate(() => window.scrollY);
      assert.ok(before > 100);
      await link.click();
      await page.waitForSelector('aside .badge');
      await page.goBack();
      await assertScroll(before);
    };
    await goto(host.accessUrl);
    await page.waitForFunction(() => {
      const canvas = document.querySelector('.thumbnail canvas');
      return (
        canvas &&
        canvas
          .getContext('2d')
          .getImageData(0, 0, canvas.width, canvas.height)
          .data.some((n) => n > 0)
      );
    });
    await goto('/search?ipc=b65h23%2F18&query=optical+controller');
    await page.getByText('Optical web tension regulator').waitFor();
    await goto('/patents/SYN-G1');
    assert.match(await page.locator('aside').innerText(), /Granted Aug 1, 2023/);
    await page.getByText('Maintenance schedule').click();
    await page.waitForSelector('.filters');
    assert.match(page.url(), /fees\?patent=SYN-G1/);
    assert.equal(await page.getByLabel('Patent number').inputValue(), 'SYN-G1');
    assert.equal(await page.locator('tbody a').count(), 1);
    await goto('/patents/US10000000B2/history');
    assert.deepEqual(await page.locator('th').allTextContents(), [
      'Date',
      'Event',
      'Code',
      'Document',
      'Notes',
    ]);
    assert.match(await page.locator('tbody').innerText(), /7.5-year maintenance fee paid/);
    await goto('/watchlist');
    const fresh = card('New watch'),
      existing = card('web-tech');
    const target = fresh.getByLabel('CPC prefixes'),
      cap = page.getByLabel('Annual fee budget cap (USD)');
    const capSave = btn('Save rule', card('Annual fee budget cap (USD)'));
    for (const value of ['', '  ', 'abc', '-1']) {
      await cap.fill(value);
      await capSave.click();
      assert.match(await status.innerText(), /whole dollar/);
      assert.equal(await page.locator('dialog[open]').count(), 0);
    }
    assert.equal((await host.client.call('patentdesk.budget.summary')).budget.cap_usd, 2500);
    // A refused policy write also preserves the draft and refreshes the revision.
    await cap.fill('2700');
    await capSave.click();
    await confirm();
    await status.getByText(/Hard guardrails cannot be relaxed/).waitFor();
    assert.equal(await cap.inputValue(), '2700');
    assert.equal((await host.client.call('patentdesk.budget.summary')).budget.cap_usd, 2500);
    await cap.fill('2200');
    await target.fill('B65H');
    await fresh.getByLabel('Prior art cited').check();
    page.once('dialog', (dialog) => dialog.dismiss());
    await page.getByText('Research').click();
    assert.equal(await target.inputValue(), 'B65H');
    await btn('Pause', existing).click();
    await btn('Resume', existing).waitFor();
    await page.waitForTimeout(280);
    await btn('Resume', existing).click();
    assert.equal((await host.client.call('patentdesk.watch.list')).items[0].status, 'paused');
    assert.equal(await target.inputValue(), 'B65H');
    assert.equal(await cap.inputValue(), '2200');
    await page.waitForTimeout(500);
    await btn('Resume', existing).click();
    await btn('Pause', existing).waitFor();
    await capSave.click();
    assert.match(await page.locator('dialog').innerText(), /cannot be relaxed later through MCP or the GUI/);
    assert.equal((await host.client.call('patentdesk.budget.summary')).budget.cap_usd, 2500);
    await confirm();
    await status.getByText('Rule saved.').waitFor();
    assert.equal((await host.client.call('patentdesk.budget.summary')).budget.cap_usd, 2200);
    await target.fill('invalid/');
    await btn('Save watch', fresh).click();
    await status.getByText(/valid CPC or IPC/).waitFor();
    assert.equal(await target.inputValue(), 'invalid/');
    await target.fill('B65H');
    // Lose the response after the real server commits. Reconciliation must find exactly one watch.
    const interruptSave = (afterCommit) =>
      page.evaluate((afterCommit) => {
        const send = window.fetch;
        window.fetch = async (...args) => {
          window.fetch = send;
          if (afterCommit) window.lostReply = await (await send(...args)).json();
          throw new TypeError('Failed to fetch');
        };
      }, afterCommit);
    await interruptSave(true);
    await btn('Save watch', fresh).click();
    await status.getByText('Watch saved.').waitFor();
    await page.waitForTimeout(250);
    await btn('Save watch', fresh).click();
    assert.equal(await status.innerText(), 'Watch saved.');
    assert.equal(await page.evaluate(() => window.lostReply.status), 'committed');
    assert.equal((await host.client.call('patentdesk.watch.list')).items.length, 2);
    assert.equal(await target.inputValue(), '');
    assert.ok(await page.evaluate(() => scrollY > 100));
    assert.deepEqual(errors, []);
    for (const [name, tool] of [
      ['web-tech', 'watch'],
      ['Grace period surcharge', 'policy'],
    ]) {
      const box = card(name);
      await btn('Delete', box).click();
      await page.locator('dialog[open]').waitFor();
      assert.ok(
        (await host.client.call('patentdesk.' + tool + '.list')).items.every((x) => x.status !== 'deleted'),
      );
      await btn('Cancel').click();
      assert.ok(await box.isVisible());
      await page.waitForTimeout(730);
      await btn('Delete', box).click();
      await confirm();
      await box.waitFor({ state: 'detached' });
      assert.equal(
        (await host.client.call('patentdesk.' + tool + '.list')).items.filter((x) => x.status === 'deleted')
          .length,
        1,
      );
    }
    await change('reset');

    for (const x of [
      '/search',
      '/patents/SYN-A1',
      '/patents/SYN-A1/history',
      '/office-actions/OA-41',
      '/watchlist',
      '/alerts',
      '/fees',
      '/responses/D1',
    ]) {
      await goto(x);
      if (x === '/patents/SYN-A1') {
        assert.match(await page.locator('aside').innerText(), /Under examination/);
        const canvas = page.locator('canvas');
        assert.equal(await canvas.evaluate((n) => n.width), 1200);
        const width = async () => Math.round((await canvas.boundingBox()).width);
        assert.equal(await width(), 360);
        await btn('Toggle original size').click();
        assert.equal(await width(), 1200);
        await btn('Toggle original size').click();
        assert.equal(await width(), 360);
        assert.match(await page.locator('figcaption').innerText(), /^Figure 1 — Representative drawing$/);
      }
    }
    assert.equal(await page.locator('h1').innerText(), 'Response to OA-41 (SYN-A1)');
    const supports = page.getByLabel(/\[0013\].*Control loop.*feedback circuit/);
    assert.ok(await supports.last().isChecked());
    const remove = btn('Remove disposition');
    await remove.first().click();
    await page.waitForTimeout(260);
    await remove.first().click();
    assert.equal(await remove.count(), 1);
    assert.equal(await page.getByLabel('Claim number', { exact: true }).inputValue(), '2');
    page.once('dialog', (d) => d.accept());
    await btn('Discard local edits').click();
    await page.waitForFunction(() => document.querySelectorAll('.passages').length === 2);
    const body = page.getByLabel('Remarks');
    const argument = page.getByLabel('Distinguishing argument');
    const validate = async () => {
      await Promise.all([page.waitForEvent('load'), btn('Save & validate').click()]);
      await page.waitForSelector('#validation');
      await page.waitForFunction(() => {
        const rect = document.querySelector('#validation').getBoundingClientRect();
        return scrollY > 100 && rect.top >= 0 && rect.bottom <= innerHeight;
      });
    };
    await argument.fill('no no no');
    await validate();
    assert.match(await page.locator('#validation').innerText(), /Address each rejected claim/);
    assert.doesNotMatch(await page.locator('#validation').innerText(), /UNADDRESSED/);
    await argument.fill(
      'Reference X is not applicable to the pending claims because it lacks an optical gate.',
    );
    await validate();
    assert.match(await page.locator('#validation').innerText(), /Coverage complete/);
    assert.deepEqual(
      (await host.client.call('patentdesk.draft.list')).items[0].claim_amendments[1]
        .specification_support_refs,
      ['P2'],
    );
    await body.fill('Keep offline edits');
    await interruptSave(false);
    await page.getByText('Save & validate').click();
    await page.waitForFunction(() =>
      document.querySelector('#status').textContent.includes('connection was interrupted'),
    );
    assert.equal(await body.inputValue(), 'Keep offline edits');
    assert.deepEqual(errors, []);
    await body.fill('Saved despite refusal');
    const v = (await host.client.call('patentdesk.alert.list')).version;
    await host.client.call('patentdesk.alert.triage', {
      alert_id: 'welcome',
      status: 'dismissed',
      request_id: 'other',
      expected_version: v,
    });
    await page.getByText('Save & validate').click();
    await page.waitForFunction(() =>
      document.querySelector('#status').textContent.includes('docket changed'),
    );
    assert.equal(await body.inputValue(), 'Saved despite refusal');
    page.once('dialog', (x) => x.dismiss());
    await page.getByText('Research').click();
    assert.equal(await body.inputValue(), 'Saved despite refusal');
    page.once('dialog', (x) => x.accept());
    await page.reload();
    await page.waitForSelector('textarea');
    assert.equal(await body.inputValue(), 'Saved despite refusal');
    page.once('dialog', (x) => x.accept());
    await page.getByText('Save & validate').click();
    await page.waitForSelector('text=Coverage complete');
    await page.waitForTimeout(300);
    assert.equal((await host.client.call('patentdesk.draft.list')).items[0].remarks, 'Saved despite refusal');
    await page.getByText('Submit response').click();
    await page.locator('dialog button.primary').evaluate((b) => b.click());
    assert.equal((await host.client.call('patentdesk.draft.list')).items[0].status, 'draft');
    await page.waitForTimeout(540);
    await page.locator('dialog button.primary').click();
    await page.waitForSelector('text=Filed Nov');
    assert.equal((await host.client.call('patentdesk.draft.list')).items[0].status, 'submitted');
    await page.getByRole('button', { name: 'Archive' }).click();
    await page.locator('dialog button.primary').evaluate((b) => b.click());
    assert.equal((await host.client.call('patentdesk.draft.list')).items[0].status, 'submitted');
    await page.waitForTimeout(540);
    await page.locator('dialog button.primary').click();
    await page.waitForSelector('legend:has-text("archived")');
    assert.equal((await host.client.call('patentdesk.draft.list')).items[0].status, 'archived');
    await goto('/fees');
    await page.getByRole('button', { name: 'authorize' }).first().click();
    await page.locator('dialog button.primary').evaluate((b) => b.click());
    assert.equal((await host.client.call('patentdesk.budget.summary')).budget.reserved_usd, 0);
    await page.waitForTimeout(540);
    await page.locator('dialog button.primary').click();
    await page.waitForSelector('text=Withdraw');
    assert.equal((await host.client.call('patentdesk.budget.summary')).budget.reserved_usd, 860);
    await event(
      'maintenance_fee_settled',
      { fee_id: 'F1', status: 'paid', receipt_number: 'R-1' },
      '2026-11-19T12:00:00-05:00',
    );
    await goto('/fees?patent=SYN-G1');
    const fee = page.locator('tbody tr').filter({ hasText: 'SYN-G1' });
    assert.match(await fee.innerText(), /Paid Nov 19, 2026 · \$860/);
    assert.doesNotMatch(await fee.innerText(), /\bOpen\b/);
    const issueAt = '2026-11-20T10:00:00-05:00';
    await advance(issueAt);
    await event(
      'office_action_issued',
      { patent_id: 'SYN-A1', oa_id: 'OA-42', document_id: 'SYN-OA-42' },
      issueAt,
    );
    await goto('/office-actions/OA-42');
    await page.getByText('Examined claims · v2').waitFor();
    await change('reset');
    await advance('2026-12-16T10:00:00-05:00');
    await goto('/office-actions/OA-41');
    const late = page.locator('.late');
    assert.match(await late.innerText(), /Past due.*1 month total required.*\$94/s);
    await goto('/responses/D1');
    await btn('Align extension to 1 month').click();
    await validate();
    await event('deadline_extended', { oa_id: 'OA-41', extension_months: 1 }, '2026-12-22T03:30:00Z');
    await goto('/responses/D1');
    assert.match(await page.locator('#validation').innerText(), /Extension \$0.*Already granted/s);
    await goto('/patents/SYN-A1/history');
    assert.match(await page.locator('tbody tr').first().innerText(), /Dec 21, 2026.*Deadline extended/s);
    await event('deadline_extended', { oa_id: 'OA-41', extension_months: 2 }, '2026-12-23T03:30:00Z');
    await goto('/responses/D1');
    assert.match(await page.locator('#validation').innerText(), /already granted/);
    await btn('Align extension to 2 months').click();
    await validate();
    assert.match(await page.locator('#validation').innerText(), /Extension \$0/);
    await advance('2027-03-16T10:00:00-04:00');
    await goto('/alerts');
    assert.match(await late.innerText(), /Past statutory maximum/);
    await change('load_seed', {
      data: require('../fixtures/seed-full.json'),
      virtual_now: '2026-12-31T12:00:00-05:00',
    });
    await goto('/search?query=battery+vehicle');
    await page.locator('article').first().waitFor();
    assert.ok((await page.locator('article').count()) >= 1);
    await goto('/search?number=11%2C212%2C000');
    await page.locator('h2 a[href="/patents/US11212000B2"]').waitFor();
    assert.equal(await page.locator('.thumbnail canvas').count(), 1);
    await page.locator('h2 a').click();
    assert.match(
      await page.locator('figcaption').first().innerText(),
      /^Figure \d+[a-z]? — Representative drawing$/i,
    );
    await goto('/search');
    await backFrom(page.locator('article h2 a').nth(12));
    await goto('/fees');
    assert.equal(await page.locator('tbody a').count(), 20);
    assert.equal(await page.locator('tbody a').first().innerText(), 'SYN-G1');
    await backFrom(page.locator('tbody a').nth(9));
    await page.getByRole('link', { name: 'Next' }).first().click();
    await page
      .getByText(/Page 2 of/)
      .first()
      .waitFor();
    await page.getByLabel('Status').selectOption('lapsed');
    await btn('Filter').click();
    await page.locator('tbody').getByText('Lapsed', { exact: true }).first().waitFor();
    assert.equal(await page.locator('tbody tr').filter({ hasText: 'SYN-G1' }).count(), 0);
    await goto('/alerts');
    await page.locator('.docket').first().waitFor();
    assert.equal(await page.locator('.docket').count(), 20);
    assert.match(await page.locator('.docket').first().innerText(), /OA-41/);
    await page.locator('aside').getByText('Next').first().click();
    await page
      .getByText(/Page 2 of/)
      .first()
      .waitFor();
    await page.getByLabel('Patent, action or alert').fill('OA-41');
    await btn('Filter').click();
    await page.locator('.docket').first().waitFor();
    assert.equal(await page.locator('.docket').count(), 1);
    assert.deepEqual(errors, []);
    const resetPortfolio = () =>
      change('load_seed', {
        data: require('../fixtures/minimal.json'),
        virtual_now: require('../fixtures/clock.json').initial_time,
      });
    const incompleteResponse = async () => {
      await goto('/office-actions/OA-41');
      await btn('New response').click();
      await body.fill('Remarks only');
      const draft_id = new URL(page.url()).pathname.split('/').pop();
      const save = async () => {
        await Promise.all([page.waitForEvent('load'), btn('Save & validate').click()]);
        await page.getByText('Showing the saved response.').waitFor();
        return page.locator('#validation').innerText();
      };
      const message = await save();
      assert.match(message, /Missing disposition for R1, claim 1/);
      assert.match(message, /Missing argument for R1 \/ US465588A/);
      assert.equal(await btn('Submit response').count(), 0);
      const saved = await host.client.call('patentdesk.draft.validate', { draft_id });
      assert.equal(saved.draft.remarks, 'Remarks only');
      assert.equal(saved.draft.reference_responses[0].distinguishing_argument, '');
      assert.equal(saved.valid, false);
      await btn('Add disposition').click();
      const number = page.getByLabel('Claim number', { exact: true });
      const parent = page.getByLabel('Depends on claim numbers');
      await page.getByRole('combobox', { name: 'Disposition' }).selectOption('amend');
      await number.fill('1.5');
      await btn('Save & validate').click();
      assert.match(await status.innerText(), /Row 1 · Claim number/);
      await number.fill('2');
      await parent.fill('2');
      await btn('Save & validate').click();
      assert.match(await status.innerText(), /Row 1 · Depends on/);
      await parent.fill('1');
      assert.match(await save(), /Enter new claim text/);
      assert.equal(await page.getByLabel('Replacement text').inputValue(), '');
    };
    const watchNames = async () => {
      await goto('/watchlist');
      const title = (box) => box.getByLabel('Watch title');
      const save = async (box, name, custom = '') => {
        const old = await box.elementHandle();
        await btn('Save watch', box).click();
        await old.waitForElementState('hidden');
        const next = card(name);
        await next.waitFor();
        assert.equal(await title(next).inputValue(), custom);
        assert.equal(await title(next).getAttribute('placeholder'), name);
        const { items } = await host.client.call('patentdesk.watch.list');
        assert.equal(items.length, 2);
        assert.equal(items.find((w) => w.watch_id.startsWith('W-')).title, custom || undefined);
        return next;
      };
      assert.equal(await title(fresh).inputValue(), '');
      await fresh.getByLabel('Assignees').fill('Sony');
      await fresh.getByLabel('Prior art cited').check();
      const sony = await save(fresh, 'Watch · Sony');
      await sony.getByLabel('Assignees').fill('Canon');
      const canon = await save(sony, 'Watch · Canon');
      const reloadEdits = async () => {
        page.once('dialog', (d) => d.accept());
        await page.reload();
        await existing.waitFor();
      };
      await title(canon).fill('Imaging');
      await reloadEdits();
      assert.equal(await title(canon).inputValue(), 'Imaging');
      const custom = await save(canon, 'Imaging', 'Imaging');
      await custom.getByLabel('Assignees').fill('Sony');
      await reloadEdits();
      assert.equal(await custom.getByLabel('Assignees').inputValue(), 'Sony');
      await save(custom, 'Imaging', 'Imaging');
      await title(custom).fill('');
      await reloadEdits();
      assert.equal(await title(custom).inputValue(), '');
      await save(custom, 'Watch · Sony');
    };
    const watchBanner = async (width) => {
      await goto('/watchlist');
      assert.equal(await status.innerText(), '');
      assert.equal((await status.boundingBox()).height, 48);
      await existing.getByLabel('Assignees').fill('Unsaved Corp');
      const pause = btn('Pause', existing);
      await pause.scrollIntoViewIfNeeded();
      const b = await pause.boundingBox();
      const click = () => page.mouse.click(b.x + b.width / 2, b.y + b.height / 2);
      const before = await host.client.call('patentdesk.watch.list');
      await click();
      await page.waitForTimeout(300);
      await click();
      await btn('Resume', existing).waitFor();
      await status.getByText('Paused · Changes saved.').waitFor();
      assert.equal((await status.boundingBox()).height, 48);
      assert.equal((await btn('Resume', existing).boundingBox()).y, b.y);
      const after = await host.client.call('patentdesk.watch.list');
      assert.equal(after.version.revision, before.version.revision + 1);
      const watch = after.items.find((w) => w.watch_id === 'web-tech');
      assert.equal(watch.status, 'paused');
      assert.deepEqual(watch.assignees, []);
      assert.equal(await existing.getByLabel('Assignees').inputValue(), 'Unsaved Corp');
      for (const field of ['Patent numbers', 'CPC prefixes', 'IPC prefixes', 'Assignees'])
        await existing.getByLabel(field).fill('');
      for (const check of await existing.getByRole('checkbox').all()) await check.uncheck();
      await existing.getByLabel('Prior art cited').check();
      await btn('Save watch', existing).click();
      assert.equal(
        await status.innerText(),
        'Watch targets · Enter a patent number, CPC or IPC prefix, or assignee.',
      );
      const metrics = await status.evaluate((el) => {
        const rect = el.getBoundingClientRect();
        const range = document.createRange();
        range.selectNodeContents(el);
        const lines = [...range.getClientRects()];
        return {
          lines: lines.length,
          fits:
            el.scrollHeight <= el.clientHeight &&
            rect.top >= 0 &&
            rect.bottom <= innerHeight &&
            lines.every((r) => r.top >= rect.top && r.bottom <= rect.bottom),
        };
      });
      assert.ok(metrics.fits);
      if (width === 390) assert.ok(metrics.lines >= 2);
      await fresh.getByLabel('CPC prefixes').fill('B65H');
      await btn('Save watch', fresh).click();
      assert.match(await status.innerText(), /Events .*event/);
      page.once('dialog', (d) => d.accept());
    };
    const retryFees = async () => {
      await goto('/fees');
      const row = page.locator('tbody tr').filter({ hasText: 'SYN-G1' });
      const requests = [];
      const record = (request) => {
        if (!request.url().endsWith('/api/call')) return;
        const payload = request.postDataJSON();
        if (payload.name === 'patentdesk.fee.decide') requests.push(payload.arguments);
      };
      page.on('request', record);
      for (const [action, expected, amount] of [
        ['Authorize', 'Authorized', 860],
        ['Withdraw', 'Open', 0],
      ]) {
        requests.length = 0;
        await btn(action, row).click();
        await interruptSave(true);
        await confirm();
        await page
          .locator('dialog[open]')
          .getByText(/connection was interrupted/)
          .waitFor();
        const first = await page.evaluate(() => window.lostReply);
        assert.equal(first.status, 'committed');
        assert.equal(first.record.fee_id, 'F1');
        assert.equal(first.request_id, requests[0].request_id);
        assert.equal(requests[0].action, action.toLowerCase());
        const replay = page.waitForResponse(
          (r) => r.url().endsWith('/api/call') && r.request().postDataJSON().name === 'patentdesk.fee.decide',
        );
        await confirm();
        assert.equal((await replay).ok(), true);
        await row.getByText(expected, { exact: true }).waitFor();
        assert.equal(requests.length, 2);
        assert.deepEqual(requests[1], requests[0]);
        assert.doesNotMatch(await page.locator('body').innerText(), /The docket changed/);
        const { version, budget } = await host.client.call('patentdesk.budget.summary');
        assert.deepEqual(version, first.version);
        assert.equal(budget.reserved_usd, amount);
        assert.equal(budget.paid_usd, 0);
        assert.equal(budget.entries.length, amount ? 1 : 0);
      }
      page.off('request', record);
    };
    const viewportChecks = async (width) => {
      await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
      const wide = async (hint) => {
        const wrap = page.locator('.table-wrap');
        await wrap.waitFor();
        assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
        if (width === 390) {
          assert.ok(await page.locator('.scroll-hint').isVisible());
          assert.match(await page.locator('.scroll-hint').innerText(), hint);
          assert.ok(await wrap.evaluate((n) => n.scrollWidth > n.clientWidth));
          await wrap.evaluate((n) => (n.scrollLeft = n.scrollWidth));
        }
      };
      for (const file of ['minimal', 'seed-full']) {
        await change('load_seed', {
          data: require('../fixtures/' + file + '.json'),
          virtual_now: require('../fixtures/clock.json').initial_time,
        });
        await incompleteResponse();
        await watchNames();
        await watchBanner(width);
        await retryFees();
        console.log('PASS draft, watch, banner and fee retries', file, page.viewportSize());
      }
      await resetPortfolio();
      await goto('/responses/D1');
      const number = page.getByLabel('Claim number', { exact: true }).first();
      const invalid = async (pattern) => {
        await btn('Save & validate').click();
        assert.match(await status.innerText(), pattern);
      };
      for (const v of ['', '0', '-1', '1.5']) {
        await number.fill(v);
        await invalid(/Row 1 · Claim number/);
      }
      await number.fill('1');
      const kind = page.getByRole('combobox', { name: 'Disposition' }).first();
      await kind.selectOption('');
      await invalid(/Row 1 · Disposition/);
      await kind.selectOption('traverse');
      const parent = page.getByLabel('Depends on claim numbers').first();
      await parent.fill('abc');
      await invalid(/Row 1 · Depends on/);
      await parent.fill('');
      await page.getByLabel('Addressed rejection IDs').fill('bad id');
      await invalid(/Prior art row 1 .*Addressed rejection IDs/);
      page.once('dialog', (d) => d.accept());
      await goto('/search');
      await page.locator('[name=date_from]').fill('12345-01-01');
      await btn('Search').click();
      assert.match(await status.innerText(), /From date .*year/);
      await goto('/fees');
      const f1 = page.locator('tbody tr').filter({ hasText: 'SYN-G1' });
      const f3 = page.locator('tbody tr').filter({ hasText: 'SYN-G3' });
      await wide(/Status and Actions/);
      assert.match(
        await f3.innerText(),
        /Grace period ended Jul 21, 2025.*surcharge was \$216.*expired for nonpayment/is,
      );
      assert.equal(await btn('Authorize', f3).count(), 0);
      const reason = page
        .locator('tr')
        .filter({ hasText: 'SYN-G2' })
        .getByLabel(/Reason to acknowledge/);
      await reason.fill('Preserve my reason');
      const decide = async (name) => {
        await btn(name, f1).click();
        if (name === 'Withdraw')
          assert.match(await page.locator('dialog').innerText(), /Payment remains due by Feb 1, 2027/);
        await Promise.all([page.waitForEvent('load'), confirm()]);
        await f1.waitFor();
      };
      await decide('Authorize');
      assert.equal(await reason.inputValue(), 'Preserve my reason');
      await page.getByText('Docket', { exact: true }).click();
      await page.locator('.docket').first().waitFor();
      await page.goBack();
      assert.equal(await reason.inputValue(), 'Preserve my reason');
      await decide('Withdraw');
      assert.match(await f1.innerText(), /withdrawn.*still due by Feb 1, 2027/s);
      assert.doesNotMatch(await f1.innerText(), /No payment due/);
      await decide('Authorize');
      assert.equal((await host.client.call('patentdesk.budget.summary')).budget.reserved_usd, 860);
      await goto('/patents/SYN-G3');
      assert.match(await page.locator('aside').innerText(), /Expired/);
      await goto('/patents/SYN-A2');
      assert.match(await page.locator('aside').innerText(), /only after grant/);
      for (const n of [1, 2]) {
        await resetPortfolio();
        await goto('/responses/D1');
        await page
          .getByRole('combobox', { name: 'Disposition' })
          .nth(n - 1)
          .selectOption('cancel');
        if (n === 1) {
          await page.getByLabel('Depends on claim numbers').nth(1).fill('');
          await page
            .getByLabel('Replacement text')
            .nth(1)
            .fill('An independent regulator with pulse detection and feedback control.');
        }
        await Promise.all([page.waitForEvent('load'), btn('Save & validate').click()]);
        await btn('Submit response').click();
        await Promise.all([page.waitForEvent('load'), confirm()]);
        await page.locator('legend').filter({ hasText: 'Submitted' }).waitFor();
        await event(
          'office_action_issued',
          { patent_id: 'SYN-A1', oa_id: 'OA-42', document_id: 'SYN-OA-42' },
          issueAt,
        );
        await goto('/office-actions/OA-42');
        await page.getByText('Examined claims · v2').waitFor();
        assert.ok(
          (await page.locator('article small').allTextContents())
            .filter((x) => x.startsWith('Claims '))
            .every((x) => x === 'Claims ' + (3 - n)),
        );
      }
      await resetPortfolio();
      await event(
        'patent_status_changed',
        { patent_id: 'SYN-A1', legal_status: 'allowed' },
        '2026-11-18T14:00:00-05:00',
      );
      await goto('/responses/D1');
      assert.match(
        await page.locator('main').innerText(),
        /application is allowed.*No Office Action response is pending/s,
      );
      assert.doesNotMatch(await page.locator('main').innerText(), /newer office action/i);
      await goto('/patents/SYN-A1/history');
      assert.doesNotMatch(await page.locator('tbody').innerText(), /patent_status_changed|NON_FINAL|e-\d+/);
      await resetPortfolio();
      await advance('2027-03-16T10:00:00-04:00');
      await goto('/office-actions/OA-41');
      assert.equal(await btn('New response').count(), 0);
      assert.match(
        await page.locator('aside').innerText(),
        /six-month statutory limit has passed.*No response can be filed/s,
      );
      await change('load_seed', {
        data: require('../fixtures/seed-full.json'),
        virtual_now: '2026-12-31T12:00:00-05:00',
      });
      await goto('/search');
      const boxes = page.getByLabel('Compare', { exact: true });
      await boxes.nth(5).check();
      await boxes.nth(7).check();
      await wide(/compare/);
      const selection = () => page.locator('.comparison tbody a').allTextContents();
      const ids = await selection();
      assert.equal(ids.length, 2);
      await page.locator('article h2 a').nth(5).click();
      await page.locator('aside').waitFor();
      await page.goBack();
      await page.locator('.comparison tbody').waitFor();
      assert.deepEqual(await selection(), ids);
      assert.ok((await boxes.nth(5).isChecked()) && (await boxes.nth(7).isChecked()));
      await goto('/patents/US11212000B2/history');
      await wide(/Document and Notes/);
      assert.match(
        await page.locator('aside').innerText(),
        /1 USPTO Office Action event.*letter text is not included/s,
      );
      assert.ok(
        await page
          .locator('tbody tr')
          .first()
          .locator('td')
          .evaluateAll((c) => c.every((x) => x.offsetWidth > 75)),
      );
      await goto('/fees');
      await wide(/Status and Actions/);
      assert.ok(
        await page
          .locator('tbody a')
          .evaluateAll((links) => links.every((a) => a.getClientRects().length === 1)),
      );
      await goto('/office-actions/OA-18208452');
      assert.match(await page.locator('.source-note').innerText(), /102rejection.*deter3.*may be omitted/s);
      await goto('/patents/US20230327030A1');
      assert.match(await page.locator('aside').innerText(), /Granted Jan 27, 2026.*US12538607B2/s);
      for (const [id, label] of [
        ['US20230057589A1', 'Granted Nov 18, 2025'],
        ['US20230307559A1', 'Abandoned'],
        ['US20230036887A1', 'Under examination'],
        ['US20230214861A1', 'Abandoned'],
      ]) {
        await goto('/patents/' + id);
        assert.ok((await page.locator('aside').innerText()).includes(label));
      }
      await goto('/patents/US20240031120A1');
      const sheet = page.locator('figure img');
      await sheet.evaluate((n) => n.decode());
      assert.equal(await sheet.evaluate((n) => n.naturalWidth), 3300);
      await btn('Toggle original size').click();
      assert.equal((await sheet.boundingBox()).width, 3300);
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      console.log('PASS workflow regressions at', width);
    };
    for (const width of [1280, 390]) await viewportChecks(width);
    const { sheets } = await import('../gui/sheets.mjs');
    for (const [id, size] of Object.entries(sheets)) {
      assert.deepEqual(
        await page.evaluate(async (id) => {
          const img = new Image();
          img.src = '/sheets/' + id + '.png';
          await img.decode();
          return [img.naturalWidth, img.naturalHeight];
        }, id),
        size,
      );
    }
    assert.deepEqual(errors, []);
    await page.close();
  } finally {
    await browser?.close();
    await infra.close();
    await host.close();
    fs.rmSync(stateDir, { recursive: true, force: true });
  }
  console.log('PASS browser');
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
