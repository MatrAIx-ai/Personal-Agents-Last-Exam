'use strict';
// A small driver for a real Chrome over the DevTools protocol, used by evidence/capture.cjs (the recorded workflows and the
// pass over every route). No npm packages: Node 22+ has a global WebSocket.
// Input goes through real mouse and keyboard events, so the pages' own handlers run as they do for a person.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), {spawn} = require('node:child_process');
const CHROME = process.env.CHROME_PATH || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(fs.existsSync);
const sleep = ms => new Promise(r => setTimeout(r, ms));

class Browser {
  // downloads: where the browser saves files; shots: where page.shot() writes screenshots.
  static async launch({downloads = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-browser-dl-')), shots = null} = {}) {
    if (!CHROME) throw new Error('Chrome was not found; set CHROME_PATH.');
    const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-browser-profile-'));
    const child = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check', '--disable-gpu', '--hide-scrollbars', '--window-size=1280,900', 'about:blank'], {stdio:['ignore', 'ignore', 'pipe']});
    const url = await new Promise((resolve, reject) => {let text = ''; child.stderr.on('data', b => {text += b; const m = text.match(/DevTools listening on (ws:\/\/\S+)/); if (m) resolve(m[1]);}); child.on('exit', () => reject(new Error('Chrome exited: ' + text)));});
    const b = new Browser(); b.child = child; b.profile = profile; b.downloads = downloads; b.shots = shots; b.seq = 0; b.pending = new Map(); b.listeners = new Map();
    b.ws = new WebSocket(url);
    await new Promise((resolve, reject) => {b.ws.addEventListener('open', resolve); b.ws.addEventListener('error', reject);});
    b.ws.addEventListener('message', e => {const m = JSON.parse(e.data); if (m.id) {const p = b.pending.get(m.id); if (p) {b.pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);}} else {const l = b.listeners.get(m.sessionId); if (l) l(m.method, m.params);}});
    return b;
  }
  send(method, params = {}, sessionId) {return new Promise((resolve, reject) => {const id = ++this.seq; this.pending.set(id, {resolve, reject}); this.ws.send(JSON.stringify({id, method, params, ...(sessionId ? {sessionId} : {})}));});}
  async page() {
    const {targetId} = await this.send('Target.createTarget', {url:'about:blank'});
    const {sessionId} = await this.send('Target.attachToTarget', {targetId, flatten:true});
    const log = {errors:[], failed:[]}, urls = new Map(), b = this;
    let failNext = null, dropped = 0, answerNext = null;   // failNext: a predicate on a paused request whose answer is then dropped; answerNext: {match, status, body} to answer the next matching request with instead of the server's answer
    this.listeners.set(sessionId, (method, p) => {
      if (method === 'Runtime.exceptionThrown') log.errors.push({kind:'exception', text:(p.exceptionDetails.exception?.description || p.exceptionDetails.text || '').slice(0, 300)});
      else if (method === 'Runtime.consoleAPICalled' && p.type === 'error') log.errors.push({kind:'console.error', text:p.args.map(a => a.value ?? a.description ?? '').join(' ').slice(0, 300)});
      else if (method === 'Log.entryAdded' && p.entry.level === 'error') log.errors.push({kind:'log', text:(p.entry.text || '').slice(0, 300), url:p.entry.url});
      else if (method === 'Network.requestWillBeSent') urls.set(p.requestId, p.request.url);
      else if (method === 'Network.loadingFailed' && !p.canceled) log.failed.push({url:urls.get(p.requestId), error:p.errorText});
      else if (method === 'Network.responseReceived' && p.response.status >= 400) log.failed.push({url:p.response.url, status:p.response.status});
      else if (method === 'Fetch.requestPaused') {
        const stage = p.responseStatusCode !== undefined ? 'Response' : 'Request';
        const drop = failNext && stage === 'Response' && failNext(p.request);
        const answer = !drop && answerNext && answerNext.stage === stage && answerNext.match(p.request) ? answerNext : null;
        if (drop) {failNext = null; dropped++; b.send('Fetch.failRequest', {requestId:p.requestId, errorReason:'ConnectionAborted'}, sessionId).catch(() => b.send('Fetch.fulfillRequest', {requestId:p.requestId, responseCode:502, body:''}, sessionId).catch(() => {}));}
        else if (answer) {answerNext = null; b.send('Fetch.fulfillRequest', {requestId:p.requestId, responseCode:answer.status, responseHeaders:[{name:'Content-Type', value:'application/json'}], body:Buffer.from(answer.body).toString('base64')}, sessionId).catch(() => {});}
        else b.send('Fetch.continueRequest', {requestId:p.requestId}, sessionId).catch(() => {});
      }
    });
    for (const d of ['Page', 'Runtime', 'Network', 'Log']) await this.send(d + '.enable', {}, sessionId);
    await this.send('Emulation.setDeviceMetricsOverride', {width:1280, height:900, deviceScaleFactor:1, mobile:false}, sessionId);
    // The store scrolls smoothly; a moving page makes a click land beside its control. Asking for reduced motion turns that off.
    await this.send('Emulation.setEmulatedMedia', {features:[{name:'prefers-reduced-motion', value:'reduce'}]}, sessionId);
    await this.send('Browser.setDownloadBehavior', {behavior:'allow', downloadPath:this.downloads, eventsEnabled:true});
    const page = {
      log, sessionId,
      async eval(expression) {const r = await b.send('Runtime.evaluate', {expression, returnByValue:true, awaitPromise:true}, sessionId); if (r.exceptionDetails) throw new Error('Page script failed: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text)); return r.result.value;},
      async waitFor(expression, timeout = 15000) {const until = Date.now() + timeout; while (Date.now() < until) {if (await this.eval('!!(' + expression + ')')) return; await sleep(100);} throw new Error('Timed out waiting for: ' + expression);},
      async ready() {await sleep(80); await this.waitFor("document.querySelector('#app')?.getAttribute('aria-busy')==='false'");},
      async goto(url) {await b.send('Page.navigate', {url}, sessionId); await this.waitFor("document.readyState==='complete'"); await this.ready();},
      async reload() {await b.send('Page.reload', {}, sessionId); await sleep(200); await this.waitFor("document.readyState==='complete'"); await this.ready();},
      async back() {await this.eval('history.back()'); await sleep(200); await this.ready();},
      async forward() {await this.eval('history.forward()'); await sleep(200); await this.ready();},
      async url() {return this.eval('location.pathname + location.search');},
      async text(selector) {return this.eval("document.querySelector(" + JSON.stringify(selector) + ")?.textContent||''");},
      async has(selector) {return this.eval("!!document.querySelector(" + JSON.stringify(selector) + ")");},
      async count(selector) {return this.eval("document.querySelectorAll(" + JSON.stringify(selector) + ").length");},
      async rect(selector) {return this.eval("(function(){const n=document.querySelector(" + JSON.stringify(selector) + ");if(!n)return null;const r=n.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2,top:r.top,left:r.left,width:r.width,height:r.height};})()");},
      // A control is found by CSS selector, or by the exact text of a button, link or tab; it is clicked with real mouse events at its centre.
      async locate(target) {
        return this.eval("(function(){const t=" + JSON.stringify(target) + ";let n=null;try{n=document.querySelector(t);}catch{}if(!n){const all=[...document.querySelectorAll('button,a,summary,[role=tab],[role=button],input[type=submit]')];n=all.find(x=>x.textContent.trim()===t)||all.find(x=>x.textContent.trim().startsWith(t));}if(!n)return null;n.scrollIntoView({block:'center',behavior:'instant'});const r=n.getBoundingClientRect();return {x:r.left+r.width/2,y:r.top+r.height/2};})()");
      },
      async clickAt(x, y) {
        await b.send('Input.dispatchMouseEvent', {type:'mouseMoved', x, y}, sessionId);
        for (const type of ['mousePressed', 'mouseReleased']) await b.send('Input.dispatchMouseEvent', {type, x, y, button:'left', clickCount:1}, sessionId);
      },
      async click(target) {const at = await this.locate(target); if (!at) throw new Error('No control: ' + target); await this.clickAt(at.x, at.y); await sleep(120); return at;},
      // Typing goes through the keyboard: focus the field, clear it, insert the text, so the page's input handlers run as for a person.
      async type(selector, value) {
        await this.eval("(function(){const i=document.querySelector(" + JSON.stringify(selector) + ");if(!i)throw new Error('No field " + selector + "');i.focus();i.select&&i.select();})()");
        await b.send('Input.dispatchKeyEvent', {type:'keyDown', key:'a', code:'KeyA', modifiers:4, commands:['selectAll']}, sessionId);
        await b.send('Input.dispatchKeyEvent', {type:'keyDown', key:'Delete', code:'Delete', windowsVirtualKeyCode:46, commands:['deleteBackward']}, sessionId);
        await this.eval("(function(){const i=document.querySelector(" + JSON.stringify(selector) + ");i.value='';i.dispatchEvent(new Event('input',{bubbles:true}));})()");
        if (value) await b.send('Input.insertText', {text:String(value)}, sessionId);
        await sleep(60);
      },
      // Keys pressed one by one on the focused element (digits into a date field, Tab, Space, Enter).
      async keys(list) {
        const CODES = {Tab:9, Enter:13, ' ':32, Backspace:8, ArrowRight:39, ArrowLeft:37};
        for (const key of list) {
          const code = key.length === 1 && /\d/.test(key) ? 'Digit' + key : key === ' ' ? 'Space' : key;
          const vk = CODES[key] ?? (key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0);
          await b.send('Input.dispatchKeyEvent', {type:'keyDown', key, code, windowsVirtualKeyCode:vk, ...(key.length === 1 ? {text:key} : {})}, sessionId);
          await b.send('Input.dispatchKeyEvent', {type:'keyUp', key, code, windowsVirtualKeyCode:vk}, sessionId);
          await sleep(40);
        }
      },
      async select(selector, value) {await this.eval("(function(){const s=document.querySelector(" + JSON.stringify(selector) + ");s.value=" + JSON.stringify(value) + ";s.dispatchEvent(new Event('change',{bubbles:true}));})()"); await this.ready();},
      async shot(file) {if (!b.shots) throw new Error('No screenshot directory'); const {data} = await b.send('Page.captureScreenshot', /\.jpe?g$/.test(file) ? {format:'jpeg', quality:72} : {format:'png'}, sessionId); fs.writeFileSync(path.join(b.shots, file), Buffer.from(data, 'base64')); return file;},
      async viewport(width, height) {await b.send('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor:1, mobile:false}, sessionId); await sleep(150);},
      // The connection to the portal, cut and restored (the request never leaves the browser).
      async offline(on) {await b.send('Network.emulateNetworkConditions', {offline:!!on, latency:0, downloadThroughput:-1, uploadThroughput:-1}, sessionId); await sleep(100);},
      // The next request that matches is answered by the server, but its answer is dropped before it reaches the page. At the
      // response stage the browser reports the request's URL and method, not its body, so a match is on those; the default is the
      // next POST to the portal's call endpoint. dropped() says how many answers were dropped so far.
      async dropNextAnswer(match = req => req.method === 'POST' && /\/api\/call$/.test(req.url)) {
        await b.send('Fetch.enable', {patterns:[{urlPattern:'*', requestStage:'Response'}]}, sessionId);
        failNext = req => (typeof match === 'function' ? match(req) : (req.url.includes(match)));
      },
      dropped() {return dropped;},
      // The next /api/call that matches is answered with the given status and JSON body. At the Response stage (the default) the request
      // reached the server and only its answer is replaced: the Host failed after the portal acted. At the Request stage the request
      // never reaches the server: the Host failed before the portal saw it. A tool name narrows the match to that call; the request body is
      // visible at the Request stage only, so naming a tool selects that stage.
      async answerNextWith(status, body, {tool = null, stage = tool ? 'Request' : 'Response'} = {}) {
        await b.send('Fetch.enable', {patterns:[{urlPattern:'*', requestStage:stage}]}, sessionId);
        const match = req => req.method === 'POST' && /\/api\/call$/.test(req.url) && (!tool || (req.postData || '').includes('"name":"' + tool + '"'));
        answerNext = {match, stage, status, body:typeof body === 'string' ? body : JSON.stringify(body)};
      },
      async stopDropping() {failNext = null; answerNext = null; await b.send('Fetch.disable', {}, sessionId).catch(() => {});},
      async close() {await b.send('Target.closeTarget', {targetId}).catch(() => {});}
    };
    return page;
  }
  async version() {return (await this.send('Browser.getVersion')).product;}
  async close() {
    try {await this.send('Browser.close');} catch {}
    const exited = new Promise(r => this.child.once('exit', r)); this.child.kill('SIGTERM'); await Promise.race([exited, sleep(3000)]);
    try {fs.rmSync(this.profile, {recursive:true, force:true});} catch {}
  }
}
module.exports = {Browser, CHROME, sleep};
