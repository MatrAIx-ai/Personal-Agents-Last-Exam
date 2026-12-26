'use strict'
// Render the saved slide without fetching fonts, images or scripts.
const fs = require('node:fs')
const path = require('node:path')
const { chromium } = require('playwright')
const katex = require('katex')
const escape = text => String(text).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const cssFile = require.resolve('katex/dist/katex.min.css')
const fonts = fs.readFileSync(cssFile,'utf8').replace(/url\(([^)]+)\)/g, (_,file) =>
  'url(data:font/woff2;base64,' + fs.readFileSync(path.join(path.dirname(cssFile),file)).toString('base64') + ')')
const style = [
  '*{box-sizing:border-box}body{margin:0;background:#f6f9fa;color:#122f43;font-family:Arial,sans-serif}',
  'main{padding:54px 74px;width:1440px;height:810px;border-top:10px solid #16857e}',
  'header{font-size:21px;letter-spacing:3px;font-weight:bold;color:#13766e}',
  'h1{font-size:48px;margin:20px 0 12px}p{font-size:26px;margin:0 0 35px}',
  'section{display:flex;align-items:center;justify-content:space-between;gap:14px;margin-bottom:40px}',
  'article{width:30%;height:102px;border-radius:14px;background:#daeeeb;display:grid;place-content:center;font-size:28px;text-align:center;padding:8px 14px}',
  'article:last-child{background:#d6e7fa}b{font-size:34px;color:#19756c}',
  'aside{height:145px;border:1px solid #c2d9e0;background:white;padding:16px 22px;margin:16px 0;border-radius:12px}',
  'label{font-size:20px;color:#17675e;font-weight:bold}div.math{font-size:31px;text-align:center;margin:6px 0}'
].join('\n')
async function render(deck, png) {
  const slide=deck.slides.find(s=>s.id==='training-update')
  const {nodes,arrows}=slide.diagram
  if (!Array.isArray(slide.math) || slide.math.length!==2 || nodes.length!==3 || arrows.length!==2)
    throw Error('Expected two equations and a three-stage diagram')
  const ordered=[arrows[0][0],arrows[0][1],arrows[1][1]]
  if (arrows[0][1]!==arrows[1][0] || new Set(ordered).size!==3) throw Error('Disconnected diagram')
  const boxes=ordered.map(id=>{
    const node=nodes.find(n=>n.id===id)
    if (!node?.label?.trim()) throw Error('Missing label')
    return '<article>'+escape(node.label)+'</article>'
  })
  const equations=slide.math.map(m=>{
    if (!m.latex?.trim() || !m.label?.trim() || m.latex.length>400) throw Error('Invalid math field')
    const eq=katex.renderToString(m.latex,{output:'html',trust:false,throwOnError:true,maxSize:8,maxExpand:250})
    return '<aside><label>'+escape(m.label)+'</label><div class="math">'+eq+'</div></aside>'
  })
  const html='<!doctype html><meta charset="utf-8"><style>'+fonts+style+'</style><main>'+
    '<header>POLICY LEARNING &nbsp; / &nbsp; '+(deck.slides.indexOf(slide)+1)+'</header>'+
    '<h1>'+escape(slide.title)+'</h1><p>'+escape(slide.text)+'</p><section>'+
    boxes.join('<b>→</b>')+'</section>'+equations.join('')+'</main>'
  const browser=await chromium.launch({args:['--no-sandbox']})
  try {
    const page=await browser.newPage({viewport:{width:1440,height:810},javaScriptEnabled:false})
    await page.setContent(html)
    const visible=await page.evaluate(async()=>{
      await document.fonts.ready
      const fits=e=>e.scrollWidth<=e.clientWidth+1 && e.scrollHeight<=e.clientHeight+1
      const eq=[...document.querySelectorAll('.katex')]
      return [...document.querySelectorAll('main,article,aside,h1,p')].every(fits) &&
        eq.length===2 && eq.every(e=>e.innerText.trim() && e.getBoundingClientRect().width>40 && e.parentElement.scrollWidth<=e.parentElement.clientWidth+1 &&
          e.getBoundingClientRect().bottom<=e.closest('aside').getBoundingClientRect().bottom) &&
        [...document.fonts].some(f=>f.status==='loaded' && f.family.includes('KaTeX'))
    })
    if (!visible) throw Error('Clipping, missing math or font failure')
    await page.screenshot({path:png})
  } finally {await browser.close()}
}
render(JSON.parse(fs.readFileSync(process.argv[2],'utf8')),process.argv[3])
  .catch(e=>{console.error(e.message);process.exitCode=1})
