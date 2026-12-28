'use strict';
// A reader's view of loaded history. Re-enter each public route in the same
// browser session to catch stale data leaking between independent stays.
const assert = require('node:assert/strict');
const path = require('node:path');
const fs = require('node:fs');

const requestStates = {
  submitted:'Sent · awaiting hotel', acknowledged:'Received · not yet confirmed',
  needs_clarification:'Hotel needs clarification', withdrawn:'Withdrawn',
  confirmed:'Hotel confirmed', declined:'Hotel declined'
};
const arrangements = {
  active:'Confirmed arrangement', unavailable:'Service unavailable',
  cancelled:'Hotel confirmed cancellation', superseded:'Replaced by a newer request'
};
const sentLabels = {arrange:'Request sent', change:'Change request sent', cancel:'Cancellation request sent'};
const morning = new Intl.DateTimeFormat('en-GB', {weekday:'short', day:'numeric', month:'short', timeZone:'UTC'});
const day = value => morning.format(new Date(value + 'T12:00:00Z')).replace(',', '');
const normalized = s => s.replace(/\s+/g, ' ').trim();
function includes(text, phrase) {
  assert(normalized(text).includes(normalized(phrase)), 'Missing visible detail: ' + phrase);
}
function requestLabel(request) {
  const dates=request.conditions.morning_dates;
  if (dates && request.final_reply?.terms?.morning_dates?.length < dates.length) return 'Partly confirmed';
  const suffix = {change:' change', cancel:' cancellation'};
  if (request.status==='withdrawn' && suffix[request.action])
    return request.action==='change' ? 'Change request withdrawn' : 'Cancellation request withdrawn';
  if (['confirmed','declined'].includes(request.status) && suffix[request.action])
    return requestStates[request.status] + suffix[request.action];
  return requestStates[request.status];
}
function verifyTerms(text, terms, data) {
  const clock = new Intl.DateTimeFormat('en-GB', {
    timeZone:data.property.timezone, day:'numeric', month:'short', year:'numeric',
    hour:'2-digit', minute:'2-digit', hourCycle:'h23'
  });
  const window = terms.window || terms.arrival_window;
  for (const instant of [terms.arrival_at, window?.start, window?.end].filter(Boolean))
    includes(text, clock.format(new Date(instant)));
  for (const id of terms.person_ids) includes(text, data.people.find(p => p.id === id).name);
  if (terms.meal_request) includes(text, terms.meal_request);
  for (const date of terms.morning_dates || []) includes(text, day(date));
  if (terms.route_id) includes(text, data.property.routes.find(r => r.id === terms.route_id).label);
  if (terms.access_method_id === 'meet-at-reception') {
    includes(text, 'Meet you at reception');
    assert.doesNotMatch(text, /Meet At Reception|meet-at-reception/);
  }
  if (terms.entrance_id === 'reception-contact') {
    assert.doesNotMatch(text, /^Entrance$/m);
  } else if (terms.entrance_id) {
    includes(text, data.property.entrances.find(e => e.id === terms.entrance_id).label);
  }
}

function historyChecks(out, report) {
  const gallery = path.join(out,'guest-states');
  fs.mkdirSync(gallery, {recursive:true});
  const totals = report.history = {threads:0,replies:0,commitments:0,activities:0,routes:0,examples:[],
    submissions:{arrange:0, change:0, cancel:0},preferences:{saved:0,removed:0}};
  const captured = new Set();

  async function check(page, host, row, data, entry, liveCommitments) {
    row.workflow = entry.workflow;
    row.initial_time = entry.initial_time;
    row.seed_sha256 = entry.sha256;
    row.threads = [];
    row.arrangements = [];
    const privateNotes = data.sources.map(s => s.fields.private_background).filter(Boolean);
    async function open(route) {
      await page.goto(host.url + '/#' + route);
      await page.locator('body[data-route="'+route+'"] .workspace[aria-busy=false]').waitFor();
      const body = await page.locator('body').innerText();
      includes(body, data.stay.booking_reference);
      for (const note of privateNotes) assert(!normalized(body).includes(normalized(note)), 'A private note appeared in the guest view');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth), false, entry.scenario_id + ' ' + route);
      totals.routes++;
    }
    async function capture(route, title, outcome) {
      if (captured.has(entry.workflow)) return;
      assert.match(entry.workflow,/^[a-z_]+$/);
      const file = entry.workflow + '.jpg';
      await page.evaluate(async () => {
        await document.fonts.ready;
        await Promise.all(Array.from(document.images, img => img.decode()));
      });
      await page.screenshot({path:path.join(gallery,file), fullPage:true, type:'jpeg', quality:86, animations:'disabled'});
      captured.add(entry.workflow);
      totals.examples.push({workflow:entry.workflow,scenario:entry.scenario_id,route:'#'+route,
        file:'guest-states/'+file,title,outcome,width:row.width});
    }
    // Verify all request threads, including the earlier ones after a change.
    for (const request of data.requests) {
      const route = '/requests/' + (data.requests.indexOf(request) + 1);
      await open(route);
      const expected = requestLabel(request);
      const detail = page.locator('.detail');
      const selected = page.locator('[data-record-id="'+request.id+'"][aria-pressed=true]');
      includes(await selected.innerText(), expected);
      includes(await detail.locator('.request-status').innerText(), expected);
      const original=liveCommitments.find(c => c.request_id === request.id);
      if (original && original.effective_status !== 'active') {
        assert.equal(await detail.locator('.request-current').getAttribute('data-status'), original.effective_status);
      }
      if (expected==='Partly confirmed') {
        const coverage = await detail.locator('.request-coverage').innerText();
        for (const date of request.conditions.morning_dates) includes(coverage, day(date));
      }
      verifyTerms(await detail.locator('.request-summary').innerText(), request.conditions, data);
      const messages = detail.locator('.hotel-reply');
      assert.equal(await messages.count(), request.replies.length);
      for (const [i,reply] of request.replies.entries()) {
        const card = messages.nth(i);
        const text = await card.innerText();
        assert.equal(await card.getAttribute('data-outcome'), reply.outcome);
        assert.equal(await card.locator('time').getAttribute('datetime'), reply.at);
        includes(text, reply.message);
        if (reply.terms) verifyTerms(text,reply.terms,data);
        totals.replies++;
      }
      if (request.predecessor) {
        const earlier = liveCommitments.find(c => c.id === request.predecessor_id);
        assert(earlier, 'No matching earlier commitment');
        assert.equal(earlier.need_id, request.need_id);
        assert.equal(Date.parse(earlier.confirmed_at), Date.parse(request.predecessor.confirmed_at));
        const previous = detail.locator('.previous-arrangement');
        assert.equal(await previous.getAttribute('data-status'), earlier.effective_status);
        verifyTerms(await previous.innerText(),request.predecessor.terms,data);
      }
      const canWithdraw = ['submitted','needs_clarification','acknowledged'].includes(request.status);
      assert.equal(await detail.getByRole('button',{name:'Withdraw request',exact:true}).count(),Number(canWithdraw));
      totals.threads++;
      row.threads.push({id:request.id,action:request.action,status:request.status,label:expected,
        reply_events:request.replies.map(r=>r.event_id),withdraw:canWithdraw});
      if (request === data.requests.at(-1) && !['route_outage','arrival_delayed','companion_switch','mixed_repair'].includes(entry.workflow))
        await capture(route,entry.purpose,expected);
    }

    await open('/arrangements');
    const cards = page.locator('[data-commitment-id]');
    assert.equal(await cards.count(), liveCommitments.length);
    for (const c of liveCommitments) {
      const card=page.locator('[data-commitment-id="'+c.id+'"]');
      const text=await card.innerText();
      includes(text, arrangements[c.effective_status]);
      verifyTerms(text, c.terms, data);
      for (const notice of c.unavailability) includes(text, notice.reason);
      row.arrangements.push({id:c.id,request:c.request_id,status:c.effective_status});
      totals.commitments++;
    }
    if (entry.workflow==='route_outage')
      await capture('/arrangements',entry.purpose,'The hotel can no longer provide agreed step-free assistance');
    if (entry.workflow==='companion_switch') {
      await open('/stay');
      for (const id of data.stay.guest_person_ids) includes(await page.locator('body').innerText(),data.people.find(p=>p.id===id).name);
      await capture('/stay',entry.purpose,'New companion and previous arrangements');
    }
    if (entry.workflow==='arrival_delayed') {
      await open('/services/arrival');
      await capture('/services/arrival',entry.purpose,'New arrival time and earlier hotel terms');
    }

    await open('/activity');
    const events = [...data.history].reverse();
    const activity = await page.locator('[data-history-index]').evaluateAll(rows => rows.map(item => ({
      at:item.querySelector('time').dateTime, label:item.querySelector('strong').innerText
    })));
    assert.deepEqual(activity.map(item => item.at), events.map(h => h.at));
    for (const [i, event] of events.entries()) {
      if (event.operation === 'stayready.need.save') {
        assert(['saved','removed'].includes(event.outcome), entry.scenario_id);
        assert.equal(activity[i].label, event.outcome === 'removed' ? 'Preference removed' : 'Preferences saved', entry.scenario_id);
        totals.preferences[event.outcome]++;
      }
      if (event.operation !== 'stayready.request.submit') continue;
      const request = data.requests.find(r => r.id === event.target_id);
      assert.equal(activity[i].label, sentLabels[request.action], entry.scenario_id + ' ' + request.id);
      totals.submissions[request.action]++;
    }
    totals.activities+=activity.length;
    row.activity_entries=activity.length;
    await capture('/activity',entry.purpose,'Service history across multiple changes');
  }

  function finish(manifest) {
    assert.deepEqual(captured, new Set(manifest.scenarios.map(s=>s.workflow)));
    const expected = key => manifest.scenarios.reduce((n,s)=>n+s.record_counts[key],0);
    assert.equal(totals.threads,expected('requests'));
    assert.equal(totals.commitments,expected('commitments'));
    assert.equal(totals.activities,expected('history'));
    assert.deepEqual(totals.preferences, {saved:17, removed:6});
    assert.equal(Object.values(totals.submissions).reduce((sum, n) => sum + n, 0), totals.threads);
    assert.equal(totals.replies,require('../datasets/coverage.json').prior_history.replies);
    const escape = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
    const cards=totals.examples.map(example=>'<article id="'+example.workflow+'"><h2>'+escape(example.title)+
      '</h2><p>'+escape(example.outcome)+'</p><a href="'+path.posix.basename(example.file)+'"><img loading="lazy" src="'+path.posix.basename(example.file)+'" alt="'+
      escape(example.outcome)+'"></a><footer>'+escape(example.scenario)+' · '+example.width+' px<br><code>'+
      escape(example.route)+'</code></footer></article>');
    fs.writeFileSync(path.join(gallery,'index.html'),`<!doctype html>
<html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>StayReady · Guest histories</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f2f6f6;color:#17343a;font:16px/1.5 system-ui}
header{padding:36px 5%;background:#103f49;color:white}header p{max-width:74ch}header a{color:#b1f3ec}
main{padding:28px 5%;display:grid;grid-template-columns:repeat(auto-fit,minmax(min(325px,100%),1fr));gap:24px}
article{display:flex;flex-direction:column;padding:20px;background:white;border:1px solid #cad9d9;border-radius:12px}
article:target{outline:3px solid #0b827e}h2{font-size:19px;margin:0}article p{margin:6px 0 18px;color:#176259}
article a{display:block;margin-top:auto;background:#edf1f1}img{display:block;width:100%;height:320px;object-fit:contain;object-position:top center}
footer{padding-top:15px;color:#40565b;font-size:14px;overflow-wrap:anywhere}</style>
<header><h1>Guest requests and outcomes</h1>
<p>One screen for each of ${cards.length} workflows, captured in the App through the public Web Host. All stays are simulated. Open an image for the full page.</p>
<p>${totals.threads} threads · ${totals.replies} replies · ${totals.commitments} arrangements · ${totals.activities} activity entries</p>
<a href="../dataset-browser.json">Results for all stays</a></header><main>${cards.join('\n')}</main></html>\n`);
  }
  return {check,finish};
}

module.exports = {historyChecks};
