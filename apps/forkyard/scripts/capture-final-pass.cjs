'use strict';
// Short click-through of the core flows. The same steps run at desktop and narrow widths.
// Every write is checked again after a reload and through an independent Agent MCP client.

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {execFileSync} = require('node:child_process');
const {chromium} = require('playwright');
const {Client} = require('../../../runtime/client.cjs');
const {startDemo} = require('./serve-demo.cjs');

const viewports = {desktop:{width:1280,height:900},mobile:{width:390,height:844}};
const output = path.resolve(process.argv[2] || path.join(__dirname,'../evidence/final-pass'));
const repo = 'tidewater/tidewater';

async function session(browser,seed,viewport,dir,steps,flow) {
  const state = fs.mkdtempSync(path.join(os.tmpdir(),'forkyard-pass-'));
  let host,page,client;
  try {
    host = await startDemo({seed,directory:state});
    page = await browser.newPage({viewport,deviceScaleFactor:1});
    page.setDefaultTimeout(20000);
    const errors = [];
    page.on('console',e=>{if (e.type()==='error') errors.push(e.text());});
    page.on('pageerror',e=>errors.push(e.message));
    client = new Client('forkyard','agent',host.run,host.stateDir,'final-pass-readback',{registry:host.registry});
    await client.initialize();
    const main = page.locator('main');
    const ready = ()=>page.locator('main[aria-busy="false"]').waitFor();
    const dismiss = async()=>{const d=page.getByRole('button',{name:'Dismiss message',exact:true}); if (await d.isVisible()) await d.click();};
    const ui = {
      page,main,ready,client,
      narrow:viewport.width<=700,
      text:t=>main.getByText(t,{exact:true}),
      link:t=>main.getByRole('link',{name:t,exact:true}),
      button:t=>page.getByRole('button',{name:t,exact:true}),
      field:t=>page.getByLabel(t,{exact:true}),
      tab:t=>main.locator('.repo-header').getByRole('link',{name:t}),
      heading:t=>main.getByRole('heading',{name:t,exact:true}),
      route:()=>{const u=new URL(page.url());return decodeURIComponent(u.pathname)+u.search;},
      async click(l){await dismiss();await l.click();await ready();},
      async reload(){const before=page.url();await page.reload();await ready();assert.equal(page.url(),before);},
      async save(name,message){
        await dismiss();await ui.button(name).click();
        await page.getByRole('status').filter({hasText:message}).waitFor();await ready();
        assert.equal(await page.getByRole('alert').count(),0);
      },
      async read(tool,args,pick){
        const r=await client.call('forkyard.'+tool,args);assert.equal(r.status,'ok',r.message);
        return {tool:'forkyard.'+tool,arguments:args,version:r.version,result:pick(r)};
      },
      async step(name,action,outcome,visible,mcp=null){
        await ready();await visible.waitFor();await visible.scrollIntoViewIfNeeded();
        assert.deepEqual(errors,[]);
        assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflows');
        const file=String(steps.length+1).padStart(2,'0')+'-'+name+'.jpg';
        await page.screenshot({path:path.join(dir,file),type:'jpeg',quality:80,animations:'disabled'});
        steps.push({file,seed,route:ui.route(),action,outcome,mcp});
        console.log(viewport.width,file);
      }
    };
    await page.goto(host.accessUrl);await ready();
    await flow(ui);
    assert.deepEqual(errors,[]);
  } catch (error) {
    if (page) await page.screenshot({path:path.join(os.tmpdir(),'forkyard-pass-failure.png')}).catch(()=>{});
    throw error;
  } finally {
    await Promise.allSettled([page?.close(),client?.close(),host?.close()]);
    fs.rmSync(state,{recursive:true,force:true});
  }
}

async function core(ui) {
  const {page,main,text,link,button,field,tab,heading,click,reload,save,read,step,route,narrow}=ui;
  const search = async q=>{const box=page.locator('.compact input');await box.fill(q);await box.press('Enter');await page.waitForURL(/\/search\?/);await ui.ready();};
  await step('dashboard','Open the access link.','The dashboard loads.',heading('Dashboard'));

  // Search
  await search('tidewater');
  const found=await read('repos.search',{query:'tidewater'},r=>r.repositories.map(x=>x.repo));
  assert.deepEqual(await main.locator('.listrow .strong').allTextContents().then(a=>a.slice(0,found.result.length)),found.result);
  await step('search','Search for "tidewater" from the header.','The results match the MCP search.',heading('Search Forkyard'),found);
  if (narrow) await click(main.locator('.rail>summary'));
  await click(main.getByRole('navigation',{name:'Result type'}).getByRole('link',{name:/^Repositories/}));
  await reload();
  assert.equal(await main.locator('.listrow').count(),found.result.length);
  await step('search-filter','Filter to Repositories and reload.','The filter and the same results persist.',main.locator('.listrow').first(),found);
  await search('unmatched-keyword');
  const none=await read('repos.search',{query:'unmatched-keyword'},r=>{assert.equal(r.repositories.length,0);return [];});
  await step('search-empty','Search for a word with no match.','The empty state offers Clear search.',heading('No search results'),none);

  // Repository navigation
  await search('tidewater');
  await click(link(repo));
  await click(main.locator('.filelist').getByRole('link',{name:'src',exact:true}));
  await click(main.locator('.filelist').getByRole('link',{name:'parse_tz.js',exact:true}));
  await reload();
  assert.equal(route(),'/'+repo+'/blob/main/src/parse_tz.js');
  const file=await read('repos.files.read',{repo,ref:'main',path:'src/parse_tz.js'},r=>({path:r.path,sha:r.sha,first_line:r.content.split('\n')[0]}));
  assert.ok((await main.innerText()).includes(file.result.first_line.trim()));
  await step('file','Open the repository, the src folder and parse_tz.js, then reload.','The file shows the content MCP returns.',text('Edit file'),file);
  await click(tab('Code'));
  await click(main.locator('.filelist').getByRole('link',{name:/\d+ commits/}));
  const tip=await read('commits.list',{repo,ref:'main',limit:1},r=>({sha:r.sha,message:r.items[0].message.split('\n')[0]}));
  await click(link(tip.result.message).first());
  assert.equal(route(),'/'+repo+'/commit/'+tip.result.sha);
  await step('commit','Go back to Code, open the history and select the newest commit.','The commit page is the tip MCP reports.',main.locator('h1').first(),tip);
  await click(tab('Code'));
  await click(main.locator('.toolbar').getByRole('link',{name:'Branches'}));
  await step('branches','Open Branches from the code toolbar.','The branch list loads.',heading('Branches'),
    await read('repos.get',{repo},r=>r.branches.map(b=>b.name)));
  await click(tab('Code'));

  // Star and unstar
  const star=(on,n)=>read('repos.get',{repo},({repository:r})=>{assert.equal(r.starred_by_me,on);assert.equal(r.stargazers_count,n);return {starred_by_me:r.starred_by_me,stargazers_count:r.stargazers_count};});
  const n=Number(await button('Star repository').locator('.count').innerText());
  await star(false,n);
  await save('Star repository','Repository starred.');
  await reload();
  assert.equal(await button('Unstar repository').locator('.count').innerText(),String(n+1));
  await step('starred','Click Star and reload.','Starred with '+(n+1)+' stars.',button('Unstar repository'),await star(true,n+1));
  await click(field('Account menu'));
  await click(page.getByRole('link',{name:'Your stars'}));
  await step('stars-list','Open Your stars from the account menu.','The repository is listed.',link(repo),
    await read('stars.list',{account_id:'fy-tomasreyes'},r=>{const l=r.repositories.map(x=>x.repo);assert.ok(l.includes(repo));return l;}));
  await click(link(repo));
  await save('Unstar repository','Star removed.');
  await reload();
  assert.equal(await button('Star repository').locator('.count').innerText(),String(n));
  await step('unstarred','Click Starred to unstar and reload.','Star with '+n+' stars again.',button('Star repository'),await star(false,n));

  // Compare states and pull request creation
  await click(tab(/Pull requests/));
  await click(link('New pull request'));
  const cmp=(base,head,ahead)=>read('commits.compare',{repo,base,head},r=>{assert.equal(r.ahead_by,ahead);return {ahead_by:r.ahead_by,behind_by:r.behind_by};});
  const choose=async v=>{await field('Compare').selectOption(v);await page.waitForURL(u=>decodeURIComponent(u.pathname).endsWith('...'+v));await ui.ready();};
  await choose('station-corpus');
  await reload();
  assert.equal(await button('Open pull request').count(),0);
  await step('compare-no-change','Open New pull request, choose station-corpus and reload.','0 ahead. No form, and the page says why.',heading('No changes to propose'),await cmp('main','station-corpus',0));
  await choose('text-input');
  await step('compare-existing','Choose text-input.','The page links to the open pull request #40.',link('View pull request #40'),
    await read('pulls.get',{repo,number:40},r=>{assert.equal(r.pull.head_branch,'text-input');return {number:40,state:r.pull.state,head:r.pull.head_branch};}));
  await choose('release-0.8');
  const title='Bring the maintenance line back to main';
  await field('Title').fill(title);
  await field('Description').fill('Check the maintenance fix against main.');
  await step('compare-ahead','Choose release-0.8 and fill in the form.','1 ahead and the form is available.',button('Open pull request'),await cmp('main','release-0.8',1));
  await save('Open pull request','Pull request opened.');
  await reload();
  const args={repo,number:Number(route().split('/').at(-1))};
  const pull=state=>read('pulls.get',args,({pull:p})=>{assert.equal(p.state,state);assert.equal(p.title,title);assert.equal(p.head_branch,'release-0.8');return {number:p.number,title:p.title,state:p.state,base:p.base_branch,head:p.head_branch};});
  await step('pull-created','Click Open pull request and reload.','The new pull request is open.',main.locator('.topic-heading'),await pull('open'));

  // Comment, reaction, confirmation steps
  const note='I compared the maintenance fix with the November log.';
  await page.getByRole('textbox',{name:'Comment',exact:true}).fill(note);
  await save('Comment','Comment posted.');
  await reload();
  const comment=check=>read('pulls.get',args,r=>{const c=r.comments[0];check(c);return {comment_id:c.comment_id,body:c.body,deleted:c.deleted,reactions:c.reactions};});
  await step('comment','Post a comment and reload.','The comment is in the conversation.',text(note),await comment(c=>assert.equal(c.body,note)));
  await save('👍','Reaction updated.');
  await reload();
  assert.equal(await button('👍 1').getAttribute('aria-pressed'),'true');
  await step('reaction','Add a thumbs-up reaction and reload.','The reaction stays selected with a count of 1.',button('👍 1'),
    await comment(c=>assert.ok(c.reactions.some(r=>r.name==='+1'&&r.count===1&&r.viewer_reacted))));
  await click(text('Delete comment'));
  await step('delete-confirm','Open Delete comment.','An inline confirmation appears and nothing is deleted yet.',button('Confirm deletion'),await comment(c=>assert.equal(c.deleted,false)));
  await save('Confirm deletion','Comment deleted.');
  await reload();
  await step('comment-deleted','Confirm the deletion and reload.','A deletion entry replaces the comment.',text('Comment deleted'),await comment(c=>assert.equal(c.deleted,true)));
  await click(text('Close pull request'));
  await field('Closing comment (optional)').fill('Keeping the maintenance line separate for now.');
  await step('close-confirm','Open Close pull request and enter a reason.','An inline confirmation appears and the pull request is still open.',button('Confirm close'),await pull('open'));
  await save('Confirm close','Pull request closed.');
  await reload();
  await step('pull-closed','Confirm the close and reload.','The pull request is closed.',button('Reopen pull request'),await pull('closed'));

  // Follow
  await search('Mei Lin');
  await click(link('Mei Lin'));
  await save('Follow','Following updated.');
  await reload();
  await step('followed','Search for Mei Lin, open her profile, click Follow and reload.','The profile offers Unfollow.',button('Unfollow'),
    await read('people.get',{handle:'linmei'},r=>{assert.equal(r.viewer_follows,true);return {viewer_follows:r.viewer_follows,follower_count:r.follower_count};}));
}

async function regression(ui) {
  const {page,text,button,field,heading,main,reload,save,read,step,client,route}=ui;
  const fork='tomasreyes/tidewater';
  const origin=new URL(page.url()).origin;
  const count=()=>read('pulls.list',{repo:fork},r=>({pulls:r.pulls.length}));
  await page.goto(origin+'/'+fork+'/compare/old/fix...main');
  await text('0 ahead').waitFor();await text('1 behind').waitFor();
  assert.equal(await button('Open pull request').count(),0);
  const before=await count();
  const denied=await client.call('forkyard.pulls.open',{repo:fork,base:'old/fix',head:fork+':main',title:'Behind',body:'',expected_version:before.version,request_id:'final-pass-behind'});
  assert.equal(denied.status,'no_diff');
  const after=await count();
  assert.deepEqual(after.result,before.result);
  after.precedingWrite={tool:'forkyard.pulls.open',status:denied.status};
  await step('regression-no-change','Open old/fix...main on the minimal seed and send the same request over MCP.','No form. MCP answers no_diff and the pull count is unchanged.',heading('No changes to propose'),after);
  await page.goto(origin+'/'+fork+'/compare/main...old/fix');
  await text('1 ahead').waitFor();
  await field('Title').fill('Propose fix');
  await save('Open pull request','Pull request opened.');
  await reload();
  const created=await count();
  assert.equal(created.result.pulls,before.result.pulls+1);
  assert.match(route(),/\/pull\/\d+$/);
  await step('regression-created','Open main...old/fix, create the pull request and reload.','The pull request exists and the count is one higher.',main.locator('.topic-heading'),created);
}

(async()=>{
  const git=(...a)=>execFileSync('git',a,{cwd:__dirname,encoding:'utf8'}).trim();
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || '/usr/bin/google-chrome'});
  try {
    const runs={};
    for (const [name,viewport] of Object.entries(viewports)) {
      const dir=path.join(output,name);
      fs.rmSync(dir,{recursive:true,force:true});fs.mkdirSync(dir,{recursive:true});
      const steps=[];
      await session(browser,'gui-demo',viewport,dir,steps,core);
      await session(browser,'minimal',viewport,dir,steps,regression);
      runs[name]={viewport,consoleErrors:[],steps};
    }
    const record={capturedAt:new Date().toISOString(),commit:git('rev-parse','HEAD'),guiTree:git('rev-parse','HEAD:apps/forkyard/gui'),
      run:'forkyard-gui',profile:'sandbox',account:'fy-tomasreyes',readbackClient:{role:'agent',name:'final-pass-readback'},
      browser:'Google Chrome '+browser.version(),runs};
    fs.writeFileSync(path.join(output,'trace.json'),JSON.stringify(record,null,2)+'\n');
  } finally { await browser.close(); }
})().catch(e=>{console.error(e);process.exitCode=1;});
