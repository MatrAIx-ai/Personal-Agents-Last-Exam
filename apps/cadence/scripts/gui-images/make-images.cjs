#!/usr/bin/env node
'use strict';
// Renders the package's own vector drawings (scripts/gui-images/sources/*.svg, CC0, drawn for Cadence) to the PNG files the
// pages show (gui/public/*.png; the served folder holds only the page, its modules and its pictures) with the Chrome on this machine, over the DevTools protocol; no npm packages. The
// output is deterministic for one Chrome build; sizes come from each SVG's width and height.
//   node apps/cadence/scripts/gui-images/make-images.cjs            (CHROME_PATH=/path/to/chrome to override detection)
const fs = require('node:fs'), path = require('node:path'), os = require('node:os'), {spawn} = require('node:child_process');
const CHROME = process.env.CHROME_PATH || ['/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(fs.existsSync);
const sources = path.join(__dirname, 'sources'), out = path.resolve(__dirname, '../../gui/public');
const sleep = ms => new Promise(r => setTimeout(r, ms));
async function main() {
  if (!CHROME) throw new Error('Chrome was not found; set CHROME_PATH.');
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'pale-images-'));
  const child = spawn(CHROME, ['--headless=new', '--remote-debugging-port=0', '--user-data-dir=' + profile, '--no-first-run', '--disable-gpu', '--hide-scrollbars', 'about:blank'], {stdio:['ignore', 'ignore', 'pipe']});
  const wsUrl = await new Promise((resolve, reject) => {let t = ''; child.stderr.on('data', b => {t += b; const m = t.match(/DevTools listening on (ws:\/\/\S+)/); if (m) resolve(m[1]);}); child.on('exit', () => reject(new Error('Chrome exited: ' + t)));});
  const ws = new WebSocket(wsUrl); await new Promise((res, rej) => {ws.addEventListener('open', res); ws.addEventListener('error', rej);});
  let seq = 0; const pending = new Map();
  ws.addEventListener('message', e => {const m = JSON.parse(e.data); const p = pending.get(m.id); if (p) {pending.delete(m.id); m.error ? p.reject(new Error(m.error.message)) : p.resolve(m.result);}});
  const send = (method, params = {}, sessionId) => new Promise((resolve, reject) => {const id = ++seq; pending.set(id, {resolve, reject}); ws.send(JSON.stringify({id, method, params, ...(sessionId ? {sessionId} : {})}));});
  try {
    const {targetId} = await send('Target.createTarget', {url:'about:blank'});
    const {sessionId} = await send('Target.attachToTarget', {targetId, flatten:true});
    await send('Page.enable', {}, sessionId); await send('Runtime.enable', {}, sessionId);
    await send('Emulation.setDefaultBackgroundColorOverride', {color:{r:0, g:0, b:0, a:0}}, sessionId);
    fs.mkdirSync(out, {recursive:true});
    for (const file of fs.readdirSync(sources).filter(f => f.endsWith('.svg') && f !== 'favicon.svg').sort()) {
      const svg = fs.readFileSync(path.join(sources, file), 'utf8');
      const width = Number(svg.match(/\swidth="(\d+)"/)[1]), height = Number(svg.match(/\sheight="(\d+)"/)[1]);
      await send('Emulation.setDeviceMetricsOverride', {width, height, deviceScaleFactor:1, mobile:false}, sessionId);
      await send('Page.navigate', {url:'file://' + path.join(sources, file)}, sessionId);
      for (let i = 0; i < 50; i++) {const r = await send('Runtime.evaluate', {expression:"document.readyState==='complete'", returnByValue:true}, sessionId); if (r.result.value) break; await sleep(100);}
      await sleep(150);
      const {data} = await send('Page.captureScreenshot', {format:'png', clip:{x:0, y:0, width, height, scale:1}, captureBeyondViewport:true}, sessionId);
      const target = path.join(out, file.replace(/\.svg$/, '.png'));
      fs.writeFileSync(target, Buffer.from(data, 'base64'));
      console.log(path.relative(process.cwd(), target) + ' ' + width + 'x' + height + ' ' + fs.statSync(target).size + ' bytes');
    }
    fs.copyFileSync(path.join(sources, 'favicon.svg'), path.join(out, 'favicon.svg'));
  } finally {try {await send('Browser.close');} catch {} child.kill('SIGTERM'); await sleep(300); try {fs.rmSync(profile, {recursive:true, force:true});} catch {}}
}
main().catch(e => {console.error(e.message); process.exitCode = 1;});
