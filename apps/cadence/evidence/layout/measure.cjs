#!/usr/bin/env node
'use strict';
// Layout facts over the Chrome DevTools Protocol. The measurement is the FACTS function of
// skills/env/skills/gui-layout-compare/scripts/layout_facts.py, read from that file when this runs, so the numbers
// cannot drift from the skill's; only the browser driver differs (the Chrome installed on this machine, no npm or
// pip package). The output file has the same shape as layout_facts.py's, so layout_compare.py scores it.
//   node measure.cjs OUT.json NAME=URL ... [--width 1280] [--height 900] [--settle-ms 1200] [--first URL]
//                    [--shots DIR] [--click NAME=TEXT ...] [--headed] [--chrome PATH]
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), crypto = require('node:crypto');
const {spawn} = require('node:child_process');
const root = path.resolve(__dirname, '../../../..');
const SKILL = path.join(root, 'skills/env/skills/gui-layout-compare/scripts/layout_facts.py');
const py = fs.readFileSync(SKILL, 'utf8');
const block = name => {const m = py.match(new RegExp('^' + name + ' = r"""([\\s\\S]*?)"""', 'm')); if (!m) throw new Error(name + ' not found in ' + SKILL); return m[1];};
const FACTS = block('FACTS'), FIND = block('FIND'), VERSION = Number((py.match(/facts_version: (\d+)/) || [])[1]);
const CHALLENGE = /just a moment|verify you are human|attention required|access denied|queue-it|checking your browser|are you a robot/i;
const sleep = ms => new Promise(r => setTimeout(r, ms));

function args(argv) {
  const o = {width:1336, height:950, settle:1200, first:null, shots:null, clicks:{}, headed:false, chrome:process.env.CHROME_PATH || null, out:null, pages:[]};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i], next = () => argv[++i];
    if (a === '--width') o.width = Number(next()); else if (a === '--height') o.height = Number(next());
    else if (a === '--settle-ms') o.settle = Number(next()); else if (a === '--first') o.first = next();
    else if (a === '--shots') o.shots = next(); else if (a === '--headed') o.headed = true; else if (a === '--chrome') o.chrome = next();
    else if (a === '--click') {const c = next(); const k = c.indexOf('='); if (k < 1) throw new Error('--click needs NAME=TEXT'); (o.clicks[c.slice(0, k)] = o.clicks[c.slice(0, k)] || []).push(c.slice(k + 1));}
    else if (!o.out) o.out = a;
    else {const k = a.indexOf('='); if (k < 1 || !a.slice(k + 1).trim()) throw new Error('not NAME=URL: ' + a); o.pages.push([a.slice(0, k), a.slice(k + 1)]);}
  }
  if (!o.out || !o.pages.length) throw new Error('Usage: node measure.cjs OUT.json NAME=URL ... [--width W --height H --settle-ms MS --first URL --shots DIR --click NAME=TEXT --headed]');
  const names = o.pages.map(p => p[0]); if (new Set(names).size !== names.length) throw new Error('duplicate page NAME');
  for (const n of Object.keys(o.clicks)) if (!names.includes(n)) throw new Error('--click names an unknown page: ' + n);
  return o;
}

class Browser {
  static async launch(o) {
    const chrome = o.chrome || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(fs.existsSync);
    if (!chrome) throw new Error('Chrome was not found; pass --chrome PATH or set CHROME_PATH.');
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-layout-profile-'));
    const flags = [...(o.headed ? [] : ['--headless=new']), '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', '--window-size=' + o.width + ',' + o.height, 'about:blank'];
    const child = spawn(chrome, flags, {stdio:['ignore', 'ignore', 'pipe']});
    const url = await new Promise((resolve, reject) => {let text = ''; child.stderr.on('data', b => {text += b; const m = text.match(/DevTools listening on (ws:\/\/\S+)/); if (m) resolve(m[1]);}); child.on('exit', () => reject(new Error('Chrome exited: ' + text)));});
    const b = new Browser(); b.child = child; b.profile = profile; b.seq = 0; b.pending = new Map(); b.listeners = new Map(); b.o = o;
    b.ws = new WebSocket(url);
    await new Promise((resolve, reject) => {b.ws.addEventListener('open', resolve); b.ws.addEventListener('error', reject);});
    b.ws.addEventListener('message', e => {const m = JSON.parse(e.data); if (m.id) {const p = b.pending.get(m.id); if (p) {b.pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);}} else {const l = b.listeners.get(m.sessionId); if (l) l(m.method, m.params);}});
    return b;
  }
  send(method, params = {}, sessionId) {return new Promise((resolve, reject) => {const id = ++this.seq; this.pending.set(id, {resolve, reject}); this.ws.send(JSON.stringify({id, method, params, ...(sessionId ? {sessionId} : {})}));});}
  async context() {const {browserContextId} = await this.send('Target.createBrowserContext'); return browserContextId;}
  async page(browserContextId) {
    const b = this, o = this.o;
    const {targetId} = await this.send('Target.createTarget', {url:'about:blank', ...(browserContextId ? {browserContextId} : {})});
    const {sessionId} = await this.send('Target.attachToTarget', {targetId, flatten:true});
    const inflight = new Map(); let quietSince = Date.now();
    this.listeners.set(sessionId, (method, p) => {
      if (method === 'Network.requestWillBeSent') {if (!/^(data|blob):/.test(p.request.url)) inflight.set(p.requestId, Date.now());}
      else if (method === 'Network.loadingFinished' || method === 'Network.loadingFailed' || method === 'Network.requestServedFromCache') {inflight.delete(p.requestId); if (!inflight.size) quietSince = Date.now();}
    });
    const busy = () => {const now = Date.now(); for (const [id, t] of inflight) if (now - t > 5000) inflight.delete(id); return inflight.size;};
    await this.send('Page.enable', {}, sessionId); await this.send('Runtime.enable', {}, sessionId); await this.send('Network.enable', {}, sessionId);
    await this.send('Emulation.setDeviceMetricsOverride', {width:o.width, height:o.height, deviceScaleFactor:1, mobile:false}, sessionId);
    const page = {
      async eval(expression) {const r = await b.send('Runtime.evaluate', {expression, returnByValue:true, awaitPromise:true}, sessionId); if (r.exceptionDetails) throw new Error('Page script failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r.result.value;},
      async waitFor(expression, timeout) {const until = Date.now() + timeout; while (Date.now() < until) {if (await this.eval('!!(' + expression + ')')) return true; await sleep(100);} return false;},
      async idle(timeout) {const until = Date.now() + timeout; while (Date.now() < until) {if (!busy() && Date.now() - quietSince >= 500) return; await sleep(100);} if (process.env.LAYOUT_DEBUG) console.log('  (network not idle after ' + timeout + ' ms: ' + inflight.size + ' open)');},
      async load(url) {
        inflight.clear(); quietSince = Date.now();
        await b.send('Page.navigate', {url}, sessionId);
        if (!await this.waitFor("document.readyState!=='loading'", 90000)) throw new Error('Timeout 90000ms waiting for the document');
        // A page that announces its own loading state (the Host's #app[aria-busy]) is measured only once it says it is done; other pages are unaffected.
        await this.waitFor("!document.querySelector('#app[aria-busy]')||document.querySelector('#app').getAttribute('aria-busy')==='false'", 30000);
        await this.idle(20000);
        try {await this.eval('document.fonts.ready');} catch {}
        await sleep(o.settle);
      },
      async click(text) {
        const at = await this.eval('(function(){const n=(' + FIND + ')(' + JSON.stringify(text) + ');if(!n)return null;n.scrollIntoView({block:"center",inline:"nearest"});const r=n.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()');
        if (!at) return false;
        inflight.clear(); quietSince = Date.now();
        for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', {type, x:at.x, y:at.y, button:'left', clickCount:1}, sessionId);
        await this.idle(10000); await sleep(o.settle); return true;
      },
      async title() {return this.eval('document.title');},
      async url() {return this.eval('location.href');},
      async shoot(file, facts) {
        const {data} = await b.send('Page.captureScreenshot', {format:'jpeg', quality:70, captureBeyondViewport:true, clip:{x:0, y:0, width:facts.viewport, height:Math.max(1, Math.min(2400, facts.scroll_h)), scale:1}}, sessionId);
        fs.writeFileSync(file, Buffer.from(data, 'base64'));
      },
      async close() {b.listeners.delete(sessionId); try {await b.send('Target.closeTarget', {targetId});} catch {}}
    };
    return page;
  }
  async version() {return (await this.send('Browser.getVersion')).product;}
  async close() {try {await this.send('Browser.close');} catch {} const exited = new Promise(r => this.child.once('exit', r)); this.child.kill('SIGTERM'); await Promise.race([exited, sleep(3000)]); try {fs.rmSync(this.profile, {recursive:true, force:true});} catch {}}
}

const shotName = name => name.replace(/[^A-Za-z0-9._-]/g, '_').slice(0, 80) + '-' + crypto.createHash('sha256').update(name, 'utf8').digest('hex') + '.jpg';
function summary(name, f) {
  const t = f.top, sd = f.side, c = f.columns, cd = f.cards, rw = f.rows;
  return name + ': top ' + t.h + ' side ' + sd.w + ' cols ' + c.n + (c.n ? '/' + c.w : '') + ' content ' + (f.content ? f.content.x + '+' + f.content.w : '-') + ' cards ' + (cd ? cd.cols + 'x' + cd.w + 'x' + cd.h : '-') + ' rows ' + (rw ? rw.w + 'x' + rw.h + '/' + rw.cells : '-') + ' pictures ' + f.pictures;
}

async function main() {
  const o = args(process.argv.slice(2));
  const outDir = path.dirname(path.resolve(o.out));
  let shots = null; if (o.shots) {fs.mkdirSync(o.shots, {recursive:true}); shots = [path.resolve(o.shots), path.relative(outDir, path.resolve(o.shots)).split(path.sep).join('/') || '.'];}
  const browser = await Browser.launch(o), got = {};
  try {
    console.log('browser ' + await browser.version() + ' viewport ' + o.width + 'x' + o.height + ' facts v' + VERSION);
    let shared = null;
    if (o.first) {
      shared = await browser.context(); const p = await browser.page(shared);
      try {await p.load(o.first); console.log('opened first: ' + (await p.url()).split('#')[0]);} catch (e) {console.log('--first did not load: ' + e.message.slice(0, 200));}
      await p.close();
    }
    for (const [name, url] of o.pages) {
      const failed = {facts_version:VERSION, url};
      const p = await browser.page(shared || await browser.context());
      try {
        await p.load(url);
        const wanted = o.clicks[name] || [], done = [];
        for (const text of wanted) {if (!await p.click(text)) break; done.push(text);}
        if (done.length < wanted.length) {const error = 'no visible control named "' + wanted[done.length] + '"'; got[name] = {...failed, measurement_error:error}; console.log(name + ': not measured: ' + error); await p.close(); continue;}
        const seen = await p.eval("(document.title + ' ' + (document.body ? document.body.innerText : '')).slice(0, 2000)");
        if (CHALLENGE.test(seen)) {const error = 'the page is a bot check or queue, not the page itself'; got[name] = {...failed, measurement_error:error}; console.log(name + ': not measured: ' + error); await p.close(); continue;}
        got[name] = await p.eval('(' + FACTS + ')()');
        if (shots) {await p.shoot(path.join(shots[0], shotName(name)), got[name]); got[name].shot = shots[1] + '/' + shotName(name);}
        const title = (await p.title()).trim().slice(0, 60);
        console.log(summary(name, got[name]) + '  title "' + title + '"' + done.map(t => '  after "' + t + '"').join(''));
      } catch (e) {const error = (e.constructor.name + ' ' + e.message).slice(0, 200); got[name] = {...failed, measurement_error:error}; console.log(name + ': not measured: ' + error);}
      await p.close();
    }
  } finally {await browser.close();}
  fs.writeFileSync(o.out, JSON.stringify(got, null, 2) + '\n');
  console.log('wrote ' + o.out);
}
main().catch(e => {console.error(e.message); process.exitCode = 1;});
