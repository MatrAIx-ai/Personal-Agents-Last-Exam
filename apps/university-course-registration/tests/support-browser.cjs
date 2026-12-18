'use strict';
// A small driver for a real Chromium-family browser, for the browser checks in
// tests/browser.walkthrough.cjs. It speaks the DevTools protocol over the
// browser's own pipe transport (--remote-debugging-pipe), so it needs nothing
// but Node's built-in modules and an installed browser: no package to install
// and no port to open.
//
// Clicks are sent as mouse input at the element's position, the way a person's
// click arrives, not as a script calling element.click(). A control that is
// disabled, covered or off screen therefore cannot be "clicked" by this driver.
const {spawn} = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

// UCR_BROWSER names the executable. Otherwise: an installed Chrome, Chromium
// or Edge, then the Chromium that Playwright downloads when the checkout has it.
function findBrowser() {
  const home = os.homedir();
  const candidates = [
    process.env.UCR_BROWSER,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    path.join(home, 'Applications/Google Chrome.app/Contents/MacOS/Google Chrome'),
    '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium',
    'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
    'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe'
  ];
  try { candidates.push(require('playwright').chromium.executablePath()); } catch { /* Playwright is optional */ }
  for (const file of candidates) if (file && fs.existsSync(file)) return file;
  throw Error('No Chromium-family browser found. Install Chrome or Chromium, or set UCR_BROWSER to its executable.');
}

async function launch({width = 1280, height = 900, timeout = 10000} = {}) {
  const executable = findBrowser();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'ucr-browser-'));
  const child = spawn(executable, [
    '--headless=new', '--remote-debugging-pipe', '--user-data-dir=' + profile, '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-background-networking', '--disable-component-update', '--disable-sync', '--mute-audio',
    '--hide-scrollbars', '--force-device-scale-factor=1', '--window-size=' + width + ',' + height, 'about:blank'
  ], {stdio: ['ignore', 'ignore', 'ignore', 'pipe', 'pipe']});
  const toBrowser = child.stdio[3], fromBrowser = child.stdio[4];
  let nextId = 0, pending = Buffer.alloc(0), closed = false;
  const waiting = new Map(), listeners = new Set();
  const fail = error => { for (const w of waiting.values()) w.reject(error); waiting.clear(); };
  child.once('exit', code => { closed = true; fail(Error('The browser exited (code ' + code + ').')); });
  child.once('error', error => { closed = true; fail(error); });
  toBrowser.on('error', () => {});
  // Messages are JSON texts separated by a zero byte.
  fromBrowser.on('data', chunk => {
    pending = Buffer.concat([pending, chunk]);
    for (let end; (end = pending.indexOf(0)) !== -1;) {
      const message = JSON.parse(pending.subarray(0, end).toString('utf8'));
      pending = pending.subarray(end + 1);
      if (message.id) {
        const w = waiting.get(message.id);
        waiting.delete(message.id);
        if (w) message.error ? w.reject(Error(w.method + ': ' + message.error.message)) : w.resolve(message.result);
      } else for (const listener of listeners) listener(message);
    }
  });
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {
    if (closed) return reject(Error('The browser is closed.'));
    const id = ++nextId;
    waiting.set(id, {resolve, reject, method});
    toBrowser.write(JSON.stringify({id, method, params, ...(sessionId ? {sessionId} : {})}) + '\0');
  });
  const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));
  const version = await send('Browser.getVersion');

  async function newPage() {
    const {targetId} = await send('Target.createTarget', {url: 'about:blank'});
    const {sessionId} = await send('Target.attachToTarget', {targetId, flatten: true});
    const cmd = (method, params) => send(method, params, sessionId);
    const errors = [];
    let losing = null;
    listeners.add(message => {
      if (message.sessionId !== sessionId) return;
      // A response held back for loseNextAnswer: the chosen one fails as a network error, every other one goes through.
      if (message.method === 'Fetch.requestPaused') {
        const {requestId, request} = message.params;
        if (losing && (request.postData || '').includes(losing.containing)) {
          const done = losing.done;
          losing = null;
          cmd('Fetch.failRequest', {requestId, errorReason: 'Failed'}).then(() => cmd('Fetch.disable')).then(done, done);
        } else cmd('Fetch.continueRequest', {requestId}).catch(() => {});
        return;
      }
      if (message.method === 'Runtime.exceptionThrown') errors.push(message.params.exceptionDetails.exception?.description || message.params.exceptionDetails.text);
      // The public Web Host serves no favicon; the browser's own request for one is not a page error.
      if (message.method === 'Log.entryAdded' && message.params.entry.level === 'error' && !/\/favicon\.ico$/.test(message.params.entry.url || '')) {
        errors.push(message.params.entry.text + ' ' + (message.params.entry.url || ''));
      }
    });
    await cmd('Page.enable'); await cmd('Runtime.enable'); await cmd('Log.enable');
    await cmd('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor: 1, mobile: false});

    // Evaluate an expression in the page and return its JSON value. The page's
    // content security policy forbids eval, so functions are sent as source text
    // inside the expression, never rebuilt in the page.
    async function run(expression) {
      const r = await cmd('Runtime.evaluate', {expression, awaitPromise: true, returnByValue: true});
      if (r.exceptionDetails) throw Error('In the page: ' + (r.exceptionDetails.exception?.description || r.exceptionDetails.text));
      return r.result.value;
    }
    const call = (fn, args) => '(' + fn + ')(' + args.map(a => JSON.stringify(a)).join(',') + ')';
    const evaluate = (fn, ...args) => run(call(fn, args));
    async function poll(expression, what) {
      const deadline = Date.now() + timeout;
      for (;;) {
        const value = await run(expression).catch(() => null);
        if (value) return value;
        if (Date.now() > deadline) throw Error('Timed out waiting for ' + what + '.');
        await sleep(40);
      }
    }
    const waitFor = (fn, args = [], what = 'the expected page state') => poll(call(fn, args), what);
    // The page is settled when it has no read or write under way and no part of a view is still being read.
    const settled = () => waitFor(() => document.querySelector('#app')?.getAttribute('aria-busy') === 'false'
      && document.querySelector('#status')?.textContent !== 'Connecting…'
      && ![...document.querySelectorAll('.detail .muted')].some(n => n.textContent === 'Loading…'), [], 'the page to finish loading');
    async function goto(url) { await cmd('Page.navigate', {url}); await settled(); }
    async function reload() {
      await evaluate(() => { document.querySelector('#app').setAttribute('aria-busy', 'true'); return true; });
      await cmd('Page.reload', {ignoreCache: true});
      await settled();
    }
    // Where to click an element: its centre, once it is enabled, on screen and not covered.
    const target = element => {
      if (!element || element.disabled) return null;
      element.scrollIntoView({block: 'center', inline: 'center'});
      const box = element.getBoundingClientRect();
      if (!box.width || !box.height) return null;
      const x = box.left + box.width / 2, y = box.top + box.height / 2, top = document.elementFromPoint(x, y);
      return top && (top === element || element.contains(top)) ? {x, y} : null;
    };
    // Locate one control with `find`, which runs in the page, and click it with the mouse.
    async function clickElement(find, args, what) {
      const point = await poll('(' + target + ')(' + call(find, args) + ')', what);
      for (const type of ['mouseMoved', 'mousePressed', 'mouseReleased']) {
        await cmd('Input.dispatchMouseEvent', {type, x: point.x, y: point.y, button: type === 'mouseMoved' ? 'none' : 'left', clickCount: type === 'mouseMoved' ? 0 : 1});
      }
    }
    const click = (selector, what = selector) => clickElement(s => document.querySelector(s), [selector], 'a clickable ' + what);
    // A button, or a link drawn as one, by its exact visible text, optionally inside the element a selector names.
    const clickButton = (text, within = 'body') => clickElement(
      (t, w) => [...document.querySelectorAll(w + ' button, ' + w + ' a.button')].find(b => b.textContent.trim() === t), [text, within], 'the button "' + text + '"');
    async function type(selector, text) {
      await click(selector);
      await cmd('Input.insertText', {text});
    }
    // Empty a text field the way a person does: select what is in it with a triple click, then press Backspace.
    async function clear(selector) {
      const point = await poll('(' + target + ')(' + call(s => document.querySelector(s), [selector]) + ')', 'the field ' + selector);
      for (const clickCount of [1, 2, 3]) {
        for (const type of ['mousePressed', 'mouseReleased']) await cmd('Input.dispatchMouseEvent', {type, x: point.x, y: point.y, button: 'left', clickCount});
      }
      for (const type of ['keyDown', 'keyUp']) await cmd('Input.dispatchKeyEvent', {type, key: 'Backspace', code: 'Backspace', windowsVirtualKeyCode: 8, nativeVirtualKeyCode: 8});
    }
    // The answer to the next request whose body contains `containing` is lost on its way back:
    // the request reaches the server and is handled there, and the page gets a network error
    // instead of the response. Returns once the browser is set to do so; `lost` resolves when it has happened.
    async function loseNextAnswer(containing, urlPattern = '*/api/call') {
      const lost = new Promise(resolve => { losing = {containing, done: resolve}; });
      await cmd('Fetch.enable', {patterns: [{urlPattern, requestStage: 'Response'}]});
      return {lost};
    }
    // A PNG of the page from its top, down to `height` CSS pixels (the whole page when omitted).
    async function screenshot(file, height) {
      const {cssContentSize: size} = await cmd('Page.getLayoutMetrics');
      const clip = {x: 0, y: 0, width: size.width, height: Math.min(size.height, height || size.height), scale: 1};
      const {data} = await cmd('Page.captureScreenshot', {format: 'png', captureBeyondViewport: true, clip});
      fs.writeFileSync(file, Buffer.from(data, 'base64'));
    }
    return {evaluate, waitFor, settled, goto, reload, click, clickButton, type, clear, loseNextAnswer, screenshot, errors, cmd,
      close: () => send('Target.closeTarget', {targetId})};
  }

  async function close() {
    if (!closed) await Promise.race([send('Browser.close').catch(() => {}), sleep(2000)]);
    if (!closed) child.kill();
    await sleep(100);
    fs.rmSync(profile, {recursive: true, force: true, maxRetries: 3});
  }
  return {executable, product: version.product, userAgent: version.userAgent, viewport: {width, height}, newPage, close};
}

module.exports = {launch, findBrowser};
