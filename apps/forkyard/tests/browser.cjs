'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');
const {Client} = require('../../../runtime/client.cjs');
const {startDemo} = require('../scripts/serve-demo.cjs');

const artifacts = path.resolve(__dirname,'../../../.artifacts/forkyard');
const upstream = '/tidewater/tidewater';
const fork = '/tomasreyes/tidewater';
const repo = upstream.slice(1);
const forkRepo = fork.slice(1);
async function check(name,fn) {
  try { await fn(); console.log('PASS '+name); }
  catch (error) { console.error('FAIL '+name); throw error; }
}

async function session(browser,directory,seed,run,profile) {
  const host = await startDemo({seed,directory,profile});
  const context = await browser.newContext({viewport:{width:1280,height:900}});
  const page = await context.newPage();
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error') errors.push(e.text());});
  const client = new Client('forkyard','agent',host.run,host.stateDir,'browser-evidence',{registry:host.registry});
  const read = (name,args={})=>client.call('forkyard.'+name,args);
  const body = page.locator('main');
  const btn = name=>page.getByRole('button',{name,exact:true});
  const a = name=>body.getByRole('link',{name,exact:true});
  const txt = (value,exact=true)=>body.getByText(value,{exact});
  const label = name=>page.getByLabel(name,{exact:true});
  const ready = ()=>page.waitForSelector('main[aria-busy="false"]');
  async function visit(url) { await page.goto(host.url+url); await ready(); }
  async function navigate(locator) {
    await locator.click();
    await ready();
  }
  async function saved(button,message) {
    await btn(button).click();
    await page.getByRole('status').filter({hasText:message}).waitFor();
    await ready();
    assert.equal(await page.getByRole('alert').count(),0);
  }
  const shot = name=>page.screenshot({path:path.join(artifacts,seed+'-'+name+'.png')});
  try {
    await client.initialize();
    await page.goto(host.accessUrl);
    await ready();
    await run({host,page,body,read,btn,a,txt,label,ready,visit,navigate,saved,shot});
    await check(seed+' '+(profile || 'sandbox')+' browser console and uncaught errors',()=>assert.deepEqual(errors,[]));
  } finally {
    await context.close();
    await client.close();
    await host.close();
  }
}

async function tidewater({page,body,read,btn,a,txt,label,ready,visit,navigate,saved,shot}) {
  let issue,sha,releaseId,opened;
  await check('dashboard, repository, directories, file and history navigation',async()=>{
    await txt('Recent activity').waitFor();
    await shot('dashboard');
    await navigate(a('tidewater/tidewater').first());
    await txt('About').waitFor();
    await shot('repository');
    await navigate(a('src').first());
    await navigate(a('parse_tz.js'));
    await txt('Edit file').waitFor();
    await navigate(body.locator('.tabs').getByRole('link',{name:'Code',exact:true}));
    await navigate(body.getByRole('link',{name:/\d+ commits/}));
    await navigate(a('Tidewater maintenance 24'));
    await txt('Parents',false).waitFor();
    await navigate(body.locator('.repo-header').getByRole('link',{name:/Issues/}));
    await navigate(a('Tidewater issue 1'));
    issue = new URL(page.url()).pathname;
  });
  await check('issue comment, reaction, edit, deletion and MCP readback',async()=>{
    await body.locator('textarea[name=text]:visible').fill('A browser field note.');
    await saved('Comment','Comment posted.');
    await txt('A browser field note.').waitFor();
    await saved('👀','Reaction updated.');
    assert.equal(await btn('👀 1').getAttribute('aria-pressed'),'true');
    await txt('Edit comment').click();
    await label('Comment text').fill('Revised field note.');
    await saved('Save comment','Comment updated.');
    const result=await read('issues.get',{repo,number:1});
    assert.equal(result.comments.at(-1).body,'Revised field note.');
    assert.equal(result.comments.at(-1).reactions[0].viewer_reacted,true);
    await txt('Delete comment').click();
    await saved('Confirm deletion','Comment deleted.');
    assert.equal((await read('issues.get',{repo,number:1})).comments.at(-1).deleted,true);
    await txt('Comment deleted').waitFor();
  });
  await check('an existing fork opens from the repository header',async()=>{
    await navigate(a('Your fork'));
    assert.equal(new URL(page.url()).pathname,fork);
    await visit(upstream);
  });
  await check('pull conversation, unified diff, commits and policy denial',async()=>{
    await navigate(body.locator('.repo-header').getByRole('link',{name:/Pull requests/}));
    await navigate(a('Older closed attempt'));
    await shot('conversation');
    await navigate(body.getByRole('link',{name:/Files changed/}));
    assert.ok(await body.locator('.diff .added').count()>0);
    assert.ok(await body.locator('.diff .removed').count()>0);
    await shot('diff');
    await navigate(a('Commits'));
    await navigate(body.getByRole('link',{name:/Conversation/}));
    assert.equal(await btn('Reopen pull request').count(),0);
    // A partial repository projection leaves the server to decide a reopen.
    const policyProjection = async route=>{
      const response=await route.fetch();
      const value=await response.json();
      if (value.repository) delete value.repository.reopen_policy;
      await route.fulfill({response,json:value});
    };
    await page.route('**/api/call',policyProjection);
    await page.reload(); await ready();
    await btn('Reopen pull request').click();
    await page.getByRole('alert').filter({hasText:/reopen policy/i}).waitFor();
    assert.equal(await page.getByRole('status').count(),0);
    await shot('denied');
    await page.unroute('**/api/call',policyProjection);
  });
  await check('edit upstream file on a new fork branch and read the commit independently',async()=>{
    await visit(upstream+'/blob/main/README.md');
    await txt('Edit file').click();
    await label('File contents').fill('# Tidewater\n\nA note from the browser.\n');
    await label('Commit message').fill('Document civil time examples');
    await label('Branch').fill('docs/browser');
    await saved('Commit changes','Changes committed.');
    assert.match(decodeURIComponent(page.url()),/tomasreyes\/tidewater\/blob\/docs\/browser/);
    await txt('A note from the browser.').waitFor();
    const result = await read('repos.files.read',{repo:forkRepo,ref:'docs/browser',path:'README.md'});
    assert.match(result.content,/note from the browser/);
    sha = result.sha;
    await navigate(a('Compare changes'));
    await txt('1 ahead').waitFor();
    assert.ok(new URL(page.url()).pathname.startsWith(upstream+'/compare/'));
    await label('Base repository').selectOption(forkRepo);
    await ready();
  });
  await check('open draft pull, edit title and description, mark ready, request review',async()=>{
    await label('Title').fill('Document civil time examples');
    await label('Description').fill('Clarify the README example.');
    await label('Draft pull request').check();
    await saved('Open pull request','Pull request opened.');
    opened = new URL(page.url()).pathname;
    await txt('Draft').first().waitFor();
    await txt('Edit pull request').click();
    await label('Title').fill('Document the civil time example');
    await label('Description').fill('Clarify the offset example in the README.');
    await saved('Save pull request','Pull request updated.');
    await saved('Ready for review','Review status updated.');
    await txt('Request review').click();
    await label('Reviewer').selectOption({label:'Ingrid Halvorsen (@ihalvorsen)'});
    await saved('Request reviewer','Review requested.');
    const {pull} = await read('pulls.get',{repo:forkRepo,number:Number(opened.split('/').at(-1))});
    assert.equal(pull.state,'open');
    assert.ok(pull.reviewers.includes('acc-ihalvorsen'));
  });
  await check('lost pull-comment response retries the same payload and records one comment',async()=>{
    const sent=[];
    const record=req=>{
      if (req.url().endsWith('/api/call') && req.postDataJSON()?.name==='forkyard.pulls.comment') sent.push(req.postDataJSON().arguments);
    };
    page.on('request',record);
    await page.evaluate(()=>{
      const transport = window.fetch;
      window.fetch = async (...args)=>{
        const response=await transport(...args);
        if (args[0]==='/api/call' && JSON.parse(args[1].body).name==='forkyard.pulls.comment') {
          window.fetch=transport;
          await response.text();
          throw Error('The confirmation was interrupted.');
        }
        return response;
      };
    });
    await body.locator('textarea[name=text]:visible').fill('Please check this example.');
    await btn('Comment').click();
    await page.getByRole('alert').filter({hasText:'interrupted'}).waitFor();
    await saved('Comment','Comment posted.');
    page.off('request',record);
    assert.equal(sent.length,2);
    assert.deepEqual(sent[0],sent[1]);
    const {comments}=await read('pulls.get',{repo:forkRepo,number:Number(opened.split('/').at(-1))});
    assert.equal(comments.filter(c=>c.body==='Please check this example.').length,1);
    await body.locator('summary').filter({hasText:/^Reply$/}).click();
    await body.locator('textarea[name=text]:visible').first().fill('This example is covered.');
    await saved('Post reply','Reply posted.');
    await txt('This example is covered.').waitFor();
  });
  await check('close and reopen a pull request on the owned repository',async()=>{
    await txt('Close pull request').click();
    await label('Closing comment (optional)').fill('Temporarily closing for review.');
    await saved('Confirm close','Pull request closed.');
    await saved('Reopen pull request','Pull request reopened.');
    await txt('Open for review').waitFor();
  });
  await check('search, follow, unfollow, block, unblock and edit own profile',async()=>{
    await page.locator('.compact input').fill('Ingrid');
    await page.locator('.compact input').press('Enter');
    await a('Ingrid Halvorsen').waitFor();
    await navigate(a('Ingrid Halvorsen'));
    await saved('Follow','Following updated.');
    await page.reload(); await ready();
    await btn('Unfollow').waitFor();
    await saved('Unfollow','Following updated.');
    await saved('Block','Block settings updated.');
    await saved('Unblock','Block settings updated.');
    await shot('profile');
    await page.getByLabel('Account menu').click();
    await navigate(page.getByRole('link',{name:'Your profile',exact:true}));
    await txt('Edit profile').click();
    await label('Bio').fill('Maintaining examples for civil time.');
    await saved('Save profile','Profile updated.');
    assert.equal((await read('people.get',{handle:'tomasreyes'})).account.bio,'Maintaining examples for civil time.');
  });
  await check('tag and release draft create, update, publish and receipt',async()=>{
    await visit(fork);
    await navigate(a('Tags').first());
    await txt('New tag').click();
    await label('Tag name').fill('v1.0.0-browser');
    await label('Commit SHA').fill(sha);
    await saved('Create tag','Tag created.');
    await a('v1.0.0-browser').waitFor();
    await navigate(body.locator('.repo-header').getByRole('link',{name:'Releases',exact:true}));
    await navigate(a('Draft a new release').first());
    await label('Release title').fill('November example update');
    await label('Release notes').fill('Documented the new example.');
    await saved('Save draft','Draft created.');
    await navigate(a('Edit draft'));
    releaseId=new URL(page.url()).pathname.split('/').at(-1);
    await page.setViewportSize({width:390,height:844});
    await visit(fork+'/releases/edit/'+releaseId);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.setViewportSize({width:1280,height:900});
    await label('Release title').fill('November release');
    await label('Release notes').fill('Published the civil time example.');
    await saved('Save changes','Draft updated.');
    await saved('Publish release','Release published.');
    await txt('Publication receipt').waitFor();
    await shot('release');
    await page.reload(); await ready();
    await txt('Publication receipt').waitFor();
    const {release}=await read('releases.get',{release_id:releaseId});
    assert.equal(release.title,'November release');
    assert.equal(release.status,'published');
    assert.equal(release.notes,'Published the civil time example.');
    assert.ok(release.receipt.request_id);
    const download = page.waitForEvent('download');
    await btn('Download receipt').click();
    const file = await (await download).path();
    assert.deepEqual(JSON.parse(fs.readFileSync(file,'utf8')),release.receipt);
  });
  await check('delete another draft',async()=>{
    await visit(fork+'/releases/new');
    await label('Release title').fill('Temporary draft');
    await saved('Save draft','Draft created.');
    await txt('Delete draft').click();
    await saved('Confirm deletion','Draft deleted.');
    assert.equal((await read('releases.list',{repo:forkRepo})).releases.length,1);
  });
  await check('notification bell, unread filter and per-row read state',async()=>{
    await navigate(page.locator('.bell'));
    await navigate(body.getByRole('link',{name:/^Unread/}));
    await saved('Mark as read','Notification marked as read.');
    await txt('No unread notifications').waitFor();
    assert.equal((await read('notifications.list',{unread_only:true})).notifications.length,0);
  });
  await check('compare across forks and open a pull request against upstream',async()=>{
    await visit(upstream+'/compare/main...tomasreyes:docs/browser');
    await txt('1 ahead').waitFor();
    await label('Title').fill('Clarify civil time in the upstream guide');
    await label('Description').fill('Port the documentation from the fork.');
    await saved('Open pull request','Pull request opened.');
    const result=await read('pulls.get',{repo,number:2318});
    assert.equal(result.pull.head_repo,forkRepo);
    assert.equal(result.pull.head_branch,'docs/browser');
    assert.equal(result.pull.base_branch,'main');
  });
  await check('stale open form retains its text and displays a conflict',async()=>{
    await visit(issue);
    await body.locator('textarea[name=text]:visible').fill('Keep this draft.');
    const {version}=await read('issues.get',{repo,number:1});
    const change=await read('issues.comment',{repo,number:1,text:'An independent comment.',expected_version:version,request_id:'other-browser'});
    assert.equal(change.status,'committed');
    await btn('Comment').click();
    await page.getByRole('alert').waitFor();
    assert.equal(await page.getByRole('status').count(),0);
    assert.equal(await body.locator('textarea[name=text]:visible').inputValue(),'Keep this draft.');
    await page.reload(); await ready();
    await txt('An independent comment.').waitFor();
  });
  await check('direct routes, mobile width, history and missing objects',async()=>{
    await page.setViewportSize({width:390,height:844});
    const urls=[
      ['/', 'Dashboard'],['/search?q=Tidewater','Search Forkyard'],['/notifications','Notifications'],
      [upstream,'About'],[upstream+'/tree/main/src','parse_tz.js'],[upstream+'/blob/main/README.md','Edit file'],
      [upstream+'/issues','Issues'],[issue,'Tidewater issue 1'],[upstream+'/pulls','Pull requests'],
      [opened,'Open for review'],[opened+'/files','changed files'],[opened+'/commits','Document civil time examples'],
      [fork+'/commits/docs/browser','Document civil time examples'],[fork+'/commit/'+sha,'Changed files'],[fork+'/branches','docs/browser'],
      [fork+'/tags','v1.0.0-browser'],[fork+'/releases','November release'],[fork+'/releases/tag/v1.0.0-browser','Publication receipt'],
      [fork+'/releases/new','Draft a new release'],[upstream+'/compare/main...tomasreyes:docs/browser','1 ahead'],
      ['/tomasreyes','Contribution activity'],['/tomasreyes?tab=repositories','Repositories'],
      ['/tidewater','Repositories'],['/unknown-person','Page not found'],['/missing.page','Page not found'],[upstream+'/unknown','Page not found'],[upstream+'/issues/99999','Page not found']
    ];
    for (const [url,text] of urls) {
      await visit(url);
      assert.ok((await body.innerText()).includes(text),url+' should show '+text);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),url+' overflows');
      if (url===upstream) await shot('mobile-repository');
    }
    await page.goBack(); await ready();
    assert.equal(new URL(page.url()).pathname,upstream+'/unknown');
    await page.goForward(); await ready();
    assert.equal(new URL(page.url()).pathname,upstream+'/issues/99999');
  });
}

async function minimal({page,body,read,visit,btn,txt,label,saved,ready}) {
  await check('a pull request requires commits ahead of the base',async()=>{
    await visit(fork+'/compare/old/fix...main');
    await txt('0 ahead').waitFor();
    await txt('1 behind').waitFor();
    await txt('These branches have no new commits.').waitFor();
    assert.equal(await btn('Open pull request').count(),0);
    assert.equal(await txt('Open a pull request').count(),0);
    await txt('A pull request requires new commits ahead of the base branch.').waitFor();

    const before=await read('pulls.list',{repo:forkRepo});
    const denied=await read('pulls.open',{
      repo:forkRepo,base:'old/fix',head:forkRepo+':main',title:'Behind',body:'',
      expected_version:before.version,request_id:'behind-base'
    });
    assert.equal(denied.status,'no_diff');
    assert.deepEqual((await read('pulls.list',{repo:forkRepo})).pulls,before.pulls);

    await visit(fork+'/compare/main...old/fix');
    await txt('1 ahead').waitFor();
    await label('Title').fill('Propose fix');
    await saved('Open pull request','Pull request opened.');
    const {pulls}=await read('pulls.list',{repo:forkRepo});
    assert.equal(pulls.length,before.pulls.length+1);
    assert.ok(pulls.some(p=>p.base_branch==='main' && p.head_branch==='old/fix' && p.state==='open'));
  });
  await check('compare divergent histories across repository boundaries',async()=>{
    await visit(upstream+'/compare/release/0.8...tomasreyes:feature/docs');
    await txt('7 ahead').waitFor();
    await txt('2 behind').waitFor();
  });
  await check('fork a repository with an available destination',async()=>{
    await visit('/ingrid/fieldnotes');
    await saved('Fork','Repository forked.');
    assert.equal(new URL(page.url()).pathname,'/tomasreyes/fieldnotes');
    assert.equal((await read('repos.get',{repo:'tomasreyes/fieldnotes'})).repository.repo,'tomasreyes/fieldnotes');
  });
  await check('empty lists, search results and contribution activity',async()=>{
    for (const [url,heading] of [
      ['/tomasreyes/fieldnotes/issues','No issues'],['/tomasreyes/fieldnotes/pulls','No pull requests'],
      ['/tomasreyes/fieldnotes/releases','No releases'],['/tomasreyes/fieldnotes/tags','No tags'],
      ['/notifications','No notifications'],['/search?q=unmatched-keyword','No search results'],
      ['/tidebot','No contribution activity'],['/tidebot?tab=repositories','No repositories']
    ]) {
      await visit(url);await txt(heading).first().waitFor();
    }
  });
  await check('legacy read projections support browsing and hide identity controls',async()=>{
    await page.route('**/api/call',async route=>{
      const response=await route.fetch();
      const value=await response.json();
      for(const key of ['viewer','branches','viewer_follows','viewer_blocks','follower_count','following_count']) delete value[key];
      for(const c of value.comments || []) delete c.reactions;
      await route.fulfill({response,json:value});
    });
    await visit(fork);
    assert.equal(await body.locator('select[aria-label="Switch branch"] option').count(),1);
    assert.equal(await btn('Fork').count(),0);
    await visit('/ihalvorsen');
    assert.equal(await btn('Follow').count(),0);
    await visit(upstream+'/pull/2318');
    assert.equal(await btn('Comment').count(),0);
    await page.reload();await ready();
    await txt('Open for review').waitFor();
  });
}
async function guiDemo({page,body,txt,a,btn,label,visit,navigate,saved,read}) {
  for (const viewport of [{width:390,height:844},{width:1280,height:900}]) {
    await check('star, reload, find in profile and unstar at '+viewport.width+'px',async()=>{
      await page.setViewportSize(viewport);
      await visit(upstream);
      const before = (await read('repos.get',{repo})).repository.stargazers_count;
      const star = btn('Star repository');
      const unstar = btn('Unstar repository');
      assert.equal(await star.locator('.count').innerText(),String(before));
      await saved('Star repository','Repository starred.');
      await page.reload();
      assert.equal(await unstar.getAttribute('aria-pressed'),'true');
      assert.equal(await unstar.locator('.count').innerText(),String(before+1));
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      await page.getByLabel('Account menu').click();
      await navigate(page.getByRole('link',{name:'Your stars'}));
      assert.equal(new URL(page.url()).search,'?tab=stars');
      await navigate(a(repo));
      await saved('Unstar repository','Star removed.');
      assert.equal(await star.locator('.count').innerText(),String(before));
      await visit('/tomasreyes?tab=stars');
      assert.equal(await a(repo).count(),0);
    });
  }
  await check('a pending star updates immediately and a stale write restores the server count',async()=>{
    await visit(upstream);
    const before = await read('repos.get',{repo});
    const baseline = before.repository.stargazers_count;
    const competing = await read('repos.star',{repo:'tidewater/tidewater-cli',expected_version:before.version,request_id:'independent-star'});
    assert.equal(competing.status,'committed');
    let release;
    const gate = new Promise(resolve=>{release=resolve;});
    const pauseStar = async route=>{
      if (route.request().postDataJSON()?.name==='forkyard.repos.star') await gate;
      await route.continue();
    };
    await page.route('**/api/call',pauseStar);
    try {
      await btn('Star repository').click();
      assert.equal(await btn('Unstar repository').locator('.count').innerText(),String(baseline+1));
      assert.ok(await btn('Unstar repository').isDisabled());
    } finally { release(); }
    await page.getByRole('alert').filter({hasText:/stale/i}).waitFor();
    await page.unroute('**/api/call',pauseStar);
    assert.equal(await btn('Star repository').locator('.count').innerText(),String(baseline));
    await saved('Star repository','Repository starred.');
    await saved('Unstar repository','Star removed.');
  });
  await visit('/');
  await check('Tidewater demo code, issue discussion and reviewed fork pull',async()=>{
    await navigate(a('tidewater/tidewater').first());
    await txt('Read a watch entry').waitFor();
    await navigate(body.locator('.repo-header').getByRole('link',{name:/Issues/}));
    await navigate(a('Identify the station when sharing a failing offset'));
    await txt('Year and station together would let me look up the right volume.').waitFor();
    await navigate(body.locator('.repo-header').getByRole('link',{name:/Pull requests/}));
    await navigate(a('Show both readings from the repeated autumn hour'));
    await txt('tomasreyes:docs/double-watch').waitFor();
    await txt('Which station kept the ledger with these two entries?').waitFor();
    await txt('The harbor desk at Muelle Prat.',false).waitFor();
    await body.locator('.badge.changes_requested').waitFor();
    await txt('Station citation check').waitFor();
    await navigate(body.getByRole('link',{name:/Files changed/}));
    await body.locator('.diff .added').filter({hasText:'05:15 UTC'}).waitFor();
    await visit(upstream+'/pull/21');
    await saved('Reopen pull request','Pull request reopened.');
  });
  await check('Tidewater demo releases, annotated tags and commit history',async()=>{
    await visit(upstream+'/releases');
    await a('Loading Tidewater on the archive desk').waitFor();
    await navigate(a('Station arithmetic across midnight'));
    await txt('tidewater-0.9.0.mjs').waitFor();
    await visit(upstream+'/tags');
    await a('v0.5.0').waitFor();
    await txt('Stable watch-sheet arithmetic after the September field trial.').waitFor();
    await visit(upstream+'/commits/main');
    await a('Start a reader for the harbor time sheets').waitFor();
    await navigate(a('Merge the Galway station corpus'));
    assert.equal(await body.locator('.metadata a.sha').count(),2);
  });
  await check('Tidewater demo profile, owned repositories and unread notices',async()=>{
    await visit('/ihalvorsen');
    await txt('Bergen, Norway').waitFor();
    await a('tidewater/tidewater-cli').first().waitFor();
    await visit('/tomasreyes?tab=repositories');
    await a('tomasreyes/tidewater').waitFor();
    await a('tomasreyes/notebook').waitFor();
    await visit('/notifications?unread=1');
    assert.equal(await body.locator('.listrow').count(),3);
  });
  await check('issue rail combines author, state, search and comment mentions',async()=>{
    await visit(upstream+'/issues');
    await navigate(a('Created by me'));
    await navigate(body.getByRole('navigation',{name:'Issue state'}).getByRole('link',{name:/Closed/}));
    const {issues}=await read('issues.list',{repo,state:'closed'});
    const {viewer}=await read('repos.get',{repo});
    const mine=issues.filter(i=>i.author_account_id===viewer.account_id);
    assert.deepEqual(await body.locator('.issue-row .strong').allTextContents(),mine.map(i=>i.title));
    await label('Search issues').fill('#'+mine[0].number);
    await navigate(btn('Search'));
    await a(mine[0].title).waitFor();
    await visit(upstream+'/issues/12');
    await body.getByRole('textbox',{name:'Comment',exact:true}).fill('Please check this date, @'+viewer.handle+'.');
    await saved('Comment','Comment posted.');
    await visit(upstream+'/issues');
    await navigate(a('Mentioning me'));
    await a('Keep the station date when a UTC conversion crosses midnight').waitFor();
  });
  await check('branch views, file tree and mobile disclosure',async()=>{
    await visit(upstream+'/branches');
    await navigate(a('Active'));
    await a('text-input').waitFor();
    assert.equal(await a('trim-clock').count(),0);
    await navigate(a('Stale'));
    await a('trim-clock').waitFor();
    await navigate(a('All'));
    await label('Search branches').fill('station-corpus');
    assert.deepEqual(await body.locator('.branch-name').allTextContents(),['station-corpus']);
    await visit(upstream+'/blob/main/src/parse_tz.js');
    await label('Find a file').fill('offsets.js');
    await navigate(a('offsets.js'));
    assert.equal(await body.locator('.tree-file[aria-current]').textContent(),'offsets.js');
    await page.setViewportSize({width:390,height:844});
    await body.locator('.rail:not([open])').waitFor();
    await body.locator('.rail>summary').click();
    await a('clock.js').waitFor();
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await page.setViewportSize({width:1280,height:900});
  });
  await check('pull and commit diff cards retain line numbers and file navigation',async()=>{
    await visit(upstream+'/pull/40/files');
    const {pull}=await read('pulls.get',{repo,number:40});
    const paths=await body.locator('.diff-card summary strong').allTextContents();
    assert.deepEqual(paths,pull.paths);
    const firstEdit=await body.locator('.diff-card').first().locator('.added').first().locator('td').allTextContents();
    assert.deepEqual(firstEdit.slice(0,2),['','5']);
    await label('Filter changed files').fill('test/');
    assert.equal(await body.locator('.diff-card:visible').count(),1);
    await btn('Collapse diffs').click();
    await a('parse_tz.test.js').click();
    await body.locator('.diff-card[open]:visible').waitFor();
    assert.equal(await label('Filter changed files').inputValue(),'test/');
    await visit(upstream+'/commit/'+pull.head_sha);
    assert.deepEqual(await body.locator('.diff-card').first().locator('.added').first().locator('td').allTextContents(),firstEdit);
  });
}

async function main() {
  fs.mkdirSync(artifacts,{recursive:true});
  const directory=fs.mkdtempSync(path.join(os.tmpdir(),'fy-browser-'));
  const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || '/usr/bin/google-chrome',args:['--no-sandbox']});
  try {
    await session(browser,directory,'gui-demo',guiDemo);
    await session(browser,directory,'rejected-pr',tidewater);
    await session(browser,directory,'locked-project',async({visit,btn,body,page,saved})=>{
      await check('locked thread and per-hour comment limit',async()=>{
        await visit('/northwind/ledger/pull/4');
        assert.equal(await btn('Comment').count(),0);
        await body.getByText('This conversation is locked to repository collaborators.').waitFor();
        await visit('/northwind/ledger/pull/5');
        await body.locator('textarea[name=text]:visible').fill('First observation.');
        await saved('Comment','Comment posted.');
        await body.locator('textarea[name=text]:visible').fill('Second observation.');
        await btn('Comment').click();
        await page.getByRole('alert').filter({hasText:'60 minutes'}).waitFor();
        assert.equal(await page.getByRole('status').count(),0);
        assert.ok(await btn('Comment').isDisabled());
      });
    },'scenario');
    await session(browser,directory,'minimal',minimal);
    await session(browser,directory,'rejected-pr',async({visit,btn})=>{
      await check('scenario policy disables unavailable writes with an explanation',async()=>{
        await visit(upstream+'/issues/1');
        assert.ok(await btn('Comment').isDisabled());
        assert.match(await btn('Comment').getAttribute('title'),/policy/);
      });
    },'scenario');
  } finally {
    await browser.close();fs.rmSync(directory,{recursive:true,force:true});
  }
}
main().catch(error=>{console.error(error);process.exitCode=1;});
