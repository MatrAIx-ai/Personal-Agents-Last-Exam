'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const {chromium} = require('playwright');
const {Client} = require('../../../runtime/client.cjs');
const {startDemo} = require('./serve-demo.cjs');

const desktop = {width:1280,height:900};
const mobile = {width:390,height:844};
const library = 'tidewater/tidewater';
const upstream = 'tidewater/tidewater-cli';
const fork = 'tomasreyes/tidewater-cli';
const branch = 'docs/watch-input';
const subject = 'Document the watch input format';
const line = 'Use one station reading per line.';
const tag = 'v0.2.0';
const releaseTitle = 'Watch input guide';
const releaseNotes = 'The guide now gives the input format for station readings.';
const output = path.resolve(__dirname,'../evidence/workflows');

function controls(page,client,directory,steps,errors) {
  const main = page.locator('main');
  const ready = ()=>page.locator('main[aria-busy="false"]').waitFor();
  const text = name=>main.getByText(name,{exact:true});
  const link = name=>main.getByRole('link',{name,exact:true});
  const button = name=>page.getByRole('button',{name,exact:true});
  const field = name=>page.getByLabel(name,{exact:true});
  const tab = name=>main.locator('.repo-header').getByRole('link',{name});
  const heading = name=>main.getByRole('heading',{name,exact:true});
  async function dismissMessage() {
    const dismiss = button('Dismiss message');
    if (await dismiss.isVisible()) await dismiss.click();
  }
  async function click(locator) {
    await dismissMessage();
    await locator.click();
    await ready();
  }
  async function type(locator,value) {
    await locator.click();
    await locator.press('ControlOrMeta+a');
    await locator.press('Backspace');
    for (const [i,line] of value.split('\n').entries()) {
      if (i) await locator.press('Enter');
      if (line) await locator.pressSequentially(line);
    }
    assert.equal(await locator.inputValue(),value);
  }
  async function save(name,message) {
    await dismissMessage();
    await button(name).click();
    await page.getByRole('status').filter({hasText:message}).waitFor();
    await ready();
    assert.equal(await page.getByRole('alert').count(),0);
  }
  async function read(tool,args,select) {
    const result = await client.call('forkyard.'+tool,args);
    assert.equal(result.status,'ok',result.message);
    return {tool:'forkyard.'+tool,arguments:args,version:result.version,result:select(result)};
  }
  async function shot(name,action,outcome,visible,readback=null) {
    await ready();
    await visible.waitFor();
    await visible.scrollIntoViewIfNeeded();
    const url = new URL(page.url());
    const file = String(steps.length+1).padStart(2,'0')+'-'+name+'.png';
    const title = await page.title();
    assert.ok(title.endsWith(' · Forkyard'),title);
    assert.deepEqual(errors,[]);
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),file+' exceeds the viewport');
    await page.screenshot({path:path.join(directory,file),animations:'disabled'});
    steps.push({file,route:url.pathname+url.search,title,viewport:page.viewportSize(),
      startState:steps.at(-1)?.outcome || 'Fresh gui-demo state and a new browser session.',
      action,outcome,mcpReadback:readback,consoleErrors:errors.slice()});
    console.log(file+'  '+outcome);
  }
  const home = ()=>click(page.locator('header .brand'));
  const alert = pattern=>page.getByRole('alert').filter({hasText:pattern});
  return {page,main,ready,text,link,button,field,tab,heading,click,type,save,read,shot,home,alert,client};
}

async function starSequence(ui) {
  const {page,link,field,click,shot,button,save,read,ready} = ui;
  const snapshot = (starred,total)=>read('repos.get',{repo:upstream},({repository:r})=>{
    assert.equal(r.starred_by_me,starred);
    assert.equal(r.stargazers_count,total);
    return {repo:r.repo,starred_by_me:r.starred_by_me,stargazers_count:r.stargazers_count};
  });
  const initial = Number(await button('Star repository').locator('.count').innerText());
  await save('Star repository','Repository starred.');
  await shot('starred','Click Star.','The filled star and count increase together.',button('Unstar repository'),await snapshot(true,initial+1));
  await page.reload();
  await ready();
  assert.equal(await button('Unstar repository').locator('.count').innerText(),String(initial+1));
  await shot('star-reload','Reload the repository.','The star and count persist.',button('Unstar repository'));
  await click(field('Account menu'));
  await click(page.getByRole('link',{name:'Your stars'}));
  const list = await read('stars.list',{account_id:'fy-tomasreyes'},r=>r.repositories.map(item=>item.repo));
  assert.ok(list.result.includes(upstream));
  await shot('profile-stars','Open Your stars from the account menu.','The Stars tab lists the CLI repository.',link(upstream),list);
  await click(link(upstream));
  await save('Unstar repository','Star removed.');
  await shot('unstarred','Click Starred to remove the star.','The button offers Star and the original count returns.',button('Star repository'),await snapshot(false,initial));
}

async function browseAndCommit(ui) {
  const {page,link,text,heading,click,type,field,button,save,read,shot,home,alert} = ui;
  await shot('entry-dashboard','Open the access link as Tomás Reyes.','The dashboard shows recent activity and repository links.',heading('Dashboard'));
  await click(link(upstream).first());
  const source = await read('repos.get',{repo:upstream},r=>r.branches.find(b=>b.name==='main'));
  await shot('fork-source','Open tidewater/tidewater-cli.','The upstream file list offers Fork.',button('Fork'),source);
  await starSequence(ui);
  await save('Fork','Repository forked.');
  const copied = await read('repos.get',{repo:fork},r=>{
    assert.equal(r.repository.repo,fork);
    const tip = r.branches.find(b=>b.name==='main');
    assert.equal(tip.sha,source.result.sha);
    return {repo:r.repository.repo,roles:r.repository.roles,branch:tip};
  });
  await shot('fork-created','Click Fork.','The new tomasreyes/tidewater-cli repository shows the copied files.',link('README.md'),copied);
  await home();
  await click(link(upstream).first());
  await click(link('Your fork'));
  await shot('existing-fork','Return to the upstream repository and open Your fork.','The header link opens the existing fork.',link('README.md'));
  await home();
  await click(link(upstream).first());
  await click(link('README.md'));
  await shot('browse-file','Open README.md from the file list.','The source view shows the CLI instructions and Edit file.',text('Edit file'));
  await click(text('Edit file'));
  const contents = (await field('File contents').inputValue()).trimEnd()+'\n\n'+line+'\n';
  await type(field('File contents'),contents);
  await type(field('Commit message'),subject);
  await type(field('Branch'),branch);
  await shot('edit-branch','Edit the README, name the commit and enter docs/watch-input.','The editor holds the change and its destination branch.',button('Commit changes'));
  await save('Commit changes','Changes committed.');
  const readFile = ()=>read('repos.files.read',{repo:fork,ref:branch,path:'README.md'},r=>{
    assert.equal(r.content,contents);
    return {path:r.path,ref:r.ref,sha:r.sha,content:r.content};
  });
  const file = await readFile();
  const commit = await read('commits.get',{repo:fork,sha:file.result.sha},r=>{
    assert.equal(r.commit.message,subject);
    assert.deepEqual(r.commit.paths,['README.md']);
    return {sha:r.commit.sha,message:r.commit.message,parents:r.commit.parents,paths:r.commit.paths};
  });
  await shot('commit-saved','Click Commit changes.','The fork shows the new README line and a Compare changes link.',text(line),[file,commit]);
  const before = page.url();
  await page.reload();
  assert.equal(page.url(),before);
  await shot('commit-reload','Reload the file on docs/watch-input.','The saved line remains on the same branch and route.',text(line),await readFile());
  return file.result.sha;
}

async function pullConversation(ui,throughOpening=false) {
  const {page,main,link,text,field,tab,button,click,type,save,read,shot,client,ready,alert} = ui;
  await click(link('Compare changes'));
  await shot('compare-branches','Click Compare changes.','The fork branch is one commit ahead of upstream main.',text('1 ahead'));
  await type(field('Title'),subject);
  await type(field('Description'),'Explain how to separate readings in a watch log.');
  await shot('pull-form','Enter a title and description for the upstream pull request.','The completed form is ready to open.',button('Open pull request'));
  await save('Open pull request','Pull request opened.');
  const args = {repo:upstream,number:Number(new URL(page.url()).pathname.split('/').at(-1))};
  const pull = (state,reviewer)=>read('pulls.get',args,r=>{
    const p = r.pull;
    assert.equal(p.state,state);
    assert.equal(p.title,subject);
    assert.equal(p.head_repo,fork);
    assert.equal(p.head_branch,branch);
    assert.equal(p.base_branch,'main');
    if (reviewer) assert.ok(p.reviewers.includes(reviewer));
    return {number:p.number,title:p.title,state:p.state,revision:p.revision,base:p.base_branch,
      head_repo:p.head_repo,head:p.head_branch,head_sha:p.head_sha,reviewers:p.reviewers};
  });
  await shot('pull-opened','Click Open pull request.','The upstream conversation shows an open pull from the fork.',main.locator('.topic-heading'),await pull('open'));
  async function requestReview() {
    await click(text('Request review'));
    await field('Reviewer').selectOption({label:'Ravi Nair (@ravi-nair)'});
    await shot('pull-review-form','Open Request review and choose Ravi Nair.','The reviewer selector shows Ravi Nair.',button('Request reviewer'));
    await save('Request reviewer','Review requested.');
    await shot('pull-review-requested','Click Request reviewer.','Ravi appears in the reviewer list.',main.locator('.repo-side').getByRole('link',{name:'ravi-nair'}),await pull('open','acc-ravi'));
  }
  if (throughOpening) {
    await requestReview();
    return;
  }
  const note = 'I checked the sample against the ferry log.';
  const revision = 'I checked both readings against the ferry log.';
  const independent = 'Both ferry readings are recorded in the November log.';
  let id;
  const comment = (body,deleted=false)=>read('pulls.get',args,r=>{
    const c = id ? r.comments.find(c=>c.comment_id===id) : r.comments.find(c=>c.body===body);
    assert.ok(c);
    assert.equal(c.deleted,deleted);
    if (!deleted) assert.equal(c.body,body);
    return {comment_id:c.comment_id,body:c.body,revision:c.revision,deleted:c.deleted,reactions:c.reactions};
  });
  await type(page.getByRole('textbox',{name:'Comment',exact:true}),note);
  await shot('pull-comment-form','Type a field note in Add a comment.','The note is ready to post.',page.getByRole('textbox',{name:'Comment',exact:true}));
  await save('Comment','Comment posted.');
  const posted = await comment(note);
  id = posted.result.comment_id;
  await shot('pull-comment-posted','Click Comment.','The conversation displays the field note.',text(note),posted);
  await click(text('Edit comment'));
  await type(field('Comment text'),revision);
  await shot('pull-comment-edit','Open Edit comment and revise the note.','The editor shows the two-reading correction.',button('Save comment'));
  await save('Save comment','Comment updated.');
  await shot('pull-comment-updated','Click Save comment.','The comment now mentions both readings.',text(revision),await comment(revision));
  await save('👀','Reaction updated.');
  const reacted = await comment(revision);
  assert.ok(reacted.result.reactions.some(r=>r.name==='eyes' && r.count===1 && r.viewer_reacted));
  assert.equal(await button('👀 1').getAttribute('aria-pressed'),'true');
  await shot('pull-reaction','Click the eyes reaction on the comment.','The selected reaction shows a count of one.',button('👀 1'),reacted);

  await click(text('Edit comment'));
  const unsaved = 'Both ferry readings have a station code.';
  await type(field('Comment text'),unsaved);
  await shot('stale-edit-form','Open the comment editor again and enter a station-code note.','The new text is pending in the browser.',field('Comment text'));
  const update = {comment_id:id,text:independent,expected_revision:reacted.result.revision,
    expected_version:reacted.version,request_id:'independent-ferry-note'};
  const change = await client.call('forkyard.comments.edit',update);
  assert.equal(change.status,'committed',change.message);
  await button('Save comment').click();
  const conflict = alert(/version|revision/i);
  await conflict.waitFor();
  assert.equal(await field('Comment text').inputValue(),unsaved);
  assert.equal(await page.getByRole('status').count(),0);
  const retained = await comment(independent);
  retained.precedingWrite = {tool:'forkyard.comments.edit',arguments:update,status:change.status,version:change.version};
  await shot('stale-edit-refused','Save a competing correction through the second Agent client, then click Save comment.',
    'The browser keeps the unsaved text and reports “'+await conflict.innerText()+'”',field('Comment text'),retained);
  await page.reload();
  await ready();
  await shot('stale-edit-reload','Reload the conversation.','The independent correction appears in the comment.',text(independent),await comment(independent));
  await click(text('Delete comment'));
  await shot('pull-delete-confirm','Open Delete comment.','Confirm deletion is visible beside the saved comment.',button('Confirm deletion'));
  await save('Confirm deletion','Comment deleted.');
  await shot('pull-comment-deleted','Confirm deletion.','A deletion entry replaces the comment.',text('Comment deleted'),await comment(null,true));
  await requestReview();
  await click(text('Close pull request'));
  await type(field('Closing comment (optional)'),'Closing while the guide is checked.');
  await shot('pull-close-confirm','Open Close pull request and enter the reason.','The closing note and Confirm close are visible.',button('Confirm close'));
  await save('Confirm close','Pull request closed.');
  await shot('pull-closed','Click Confirm close.','The pull is closed and offers Reopen pull request.',button('Reopen pull request'),await pull('closed'));
  await save('Reopen pull request','Pull request reopened.');
  await shot('pull-reopened','Click Reopen pull request.','The pull is open for review again.',text('Open for review'),await pull('open'));

  await click(tab(/Pull requests/));
  await click(link('New pull request'));
  await field('Compare').selectOption('tomasreyes:'+branch);
  await ready();
  const existing = link('View pull request #'+args.number);
  await shot('existing-pull-link','Choose the same fork branch again.','Compare links to the open pull request.',existing);
  await click(existing);
  const unchanged = await read('pulls.list',{repo:upstream},r=>{
    const matches = r.pulls.filter(p=>p.head_repo===fork && p.head_branch===branch);
    assert.deepEqual(matches.map(p=>p.number),[args.number]);
    return matches.map(p=>({number:p.number,state:p.state}));
  });
  await shot('existing-pull-opened','Open the existing pull request.','The original conversation opens.',main.locator('.topic-heading'),unchanged);
}

async function issueAndAccount(ui) {
  const {page,main,home,click,link,heading,text,button,field,tab,save,type,read,shot} = ui;
  await home();
  await click(link(library).first());
  await click(tab(/Issues/));
  assert.equal(await page.title(),'Issues · '+library+' · Forkyard');
  await click(link('Keep the station date when a UTC conversion crosses midnight'));
  await shot('issue-thread','Open Tidewater issues and select issue #12.','The discussion asks how to show both calendar dates.',main.locator('.topic-heading'));
  const note = 'The November watch sheet records both the station date and the UTC date.';
  await type(page.getByRole('textbox',{name:'Comment',exact:true}),note);
  await shot('issue-comment-form','Type a reply about the November watch sheet.','The reply is ready to post under the discussion.',page.getByRole('textbox',{name:'Comment',exact:true}));
  await save('Comment','Comment posted.');
  const issue = await read('issues.get',{repo:library,number:12},r=>{
    const c = r.comments.find(c=>c.body===note);
    assert.ok(c);
    return {number:r.issue.number,comment_id:c.comment_id,revision:c.revision,body:c.body};
  });
  await shot('issue-comment-saved','Click Comment.','The watch-sheet reply is visible in issue #12.',text(note),issue);

  await click(tab(/Pull requests/));
  const prTitle = 'Tell serial adapter callers to decode their input';
  await click(link(prTitle));
  assert.equal(await page.title(),prTitle+' by linmei · Pull Request #40 · '+library+' · Forkyard');
  const discussion = await read('pulls.get',{repo:library,number:40},r=>({
    comments:r.comments.filter(c=>!c.deleted).length,reviews:r.reviews.length
  }));
  const counter = main.getByRole('link',{name:/Conversation/}).locator('.count');
  assert.equal(Number(await counter.innerText()),discussion.result.comments+discussion.result.reviews);
  await shot('pull-reviewed','Open pull request #40.','The Conversation count includes the review shown on this pull request.',counter,discussion);
  await click(main.locator('.topic-heading').getByRole('link',{name:'linmei'}));
  await shot('profile-overview','Click linmei in the pull request byline.','Mei Lin’s profile offers Follow.',button('Follow'));
  const follow = state=>read('people.get',{handle:'linmei'},r=>{
    assert.equal(r.viewer_follows,state);
    return {account_id:r.account.account_id,viewer_follows:r.viewer_follows,follower_count:r.follower_count};
  });
  await save('Follow','Following updated.');
  await shot('profile-followed','Click Follow.','The profile offers Unfollow and shows the updated follower count.',button('Unfollow'),await follow(true));
  await save('Unfollow','Following updated.');
  await shot('profile-unfollowed','Click Unfollow.','The profile offers Follow again.',button('Follow'),await follow(false));
  await click(field('Account menu'));
  await click(page.getByRole('link',{name:'Your profile',exact:true}));
  await shot('profile-own','Open Your profile in the account menu.','Tomás can edit his own profile.',text('Edit profile'));
  await click(text('Edit profile'));
  const bio = 'Transcribing ferry watch sheets and checking station dates.';
  await type(field('Bio'),bio);
  await shot('profile-edit','Open Edit profile and enter a new bio.','The profile form shows the updated bio.',field('Bio'));
  await save('Save profile','Profile updated.');
  const account = await read('people.get',{handle:'tomasreyes'},r=>{
    assert.equal(r.account.bio,bio);
    return {account_id:r.account.account_id,revision:r.account.revision,bio:r.account.bio};
  });

  await shot('profile-saved','Click Save profile.','The saved bio appears below the account handle.',text(bio),account);

  await click(page.locator('header .bell'));
  await shot('notifications-inbox','Click the notification bell.','The inbox shows the All and Unread filters.',heading('Notifications'));
  await click(main.getByRole('link',{name:/^Unread/}));
  const row = main.locator('.listrow').first();
  const noticeText = await row.getByRole('link').innerText();
  const unread = await read('notifications.list',{unread_only:true},r=>{
    const n = r.notifications.find(n=>n.text===noticeText);
    assert.ok(n?.unread);
    return {count:r.notifications.length,notification_id:n.notification_id,text:n.text};
  });
  await shot('notifications-unread','Click Unread.','The unread list includes “'+noticeText+'”',row,unread);
  await row.getByRole('button',{name:'Mark as read'}).click();
  await page.getByRole('status').filter({hasText:'Notification marked as read.'}).waitFor();
  assert.equal(await link(noticeText).count(),0);
  const marked = await read('notifications.list',{},r=>{
    const n = r.notifications.find(n=>n.notification_id===unread.result.notification_id);
    assert.equal(n.unread,false);
    assert.ok(n.read_at);
    assert.equal(r.notifications.filter(n=>n.unread).length,unread.result.count-1);
    return {notification_id:n.notification_id,text:n.text,unread:n.unread,read_at:n.read_at};
  });
  await shot('notification-read','Mark the first unread notification as read.','The notification leaves the unread list and the count drops by one.',main.getByRole('link',{name:/^Unread/}),marked);
}

async function publishing(ui,sha) {
  const {page,link,text,field,tab,button,heading,click,type,save,read,shot,home} = ui;
  await home();
  await click(link(fork).first());
  await click(link('Tags').first());
  await shot('tags-empty','Open Tags in the new fork.','The repository has no tags and offers to create its first one.',heading('No tags'));
  await click(button('Create the first tag'));
  await type(field('Tag name'),tag);
  await type(field('Commit SHA'),sha);
  await type(field('Tag message'),'Station log input guide');
  await shot('tag-form','Enter v0.2.0, the saved commit SHA and a tag message.','The tag form points to the README commit.',button('Create tag'));
  await save('Create tag','Tag created.');
  const tagged = await read('tags.list',{repo:fork},r=>{
    const t = r.tags.find(t=>t.name===tag);
    assert.equal(t.target_sha,sha);
    return t;
  });
  await shot('tag-created','Click Create tag.','The tag list shows v0.2.0 and its target commit.',link(tag),tagged);
  await click(tab(/^Releases$/));
  assert.equal(await page.title(),'Releases · '+fork+' · Forkyard');
  await shot('releases-empty','Open Releases.','The new fork has no releases.',heading('No releases'));
  await click(link('Draft a new release').first());
  await type(field('Release title'),'Watch input preview');
  await type(field('Release notes'),'Preview the update to the input guide.');
  await shot('release-draft-form','Open a new release draft and enter its title and notes.','The draft form uses v0.2.0.',button('Save draft'));
  await save('Save draft','Draft created.');
  const releaseId = ()=>new URL(page.url()).searchParams.get('release');
  const id = releaseId();
  async function release(id,title,status) {
    assert.ok(id);
    return read('releases.get',{release_id:id},r=>{
      const saved = r.release;
      assert.equal(saved.title,title);
      assert.equal(saved.status,status);
      assert.equal(saved.tag,tag);
      return {release_id:id,tag:saved.tag,title:saved.title,notes:saved.notes,
        status:saved.status,revision:saved.revision,receipt:saved.receipt};
    });
  }
  await shot('release-draft-created','Click Save draft.','The preview is labeled Draft and offers Edit draft.',heading('Watch input preview'),await release(id,'Watch input preview','draft'));
  await click(link('Edit draft'));
  await type(field('Release title'),'An abandoned title');
  await shot('release-cancel-form','Open Edit draft and type a temporary title.','The editor offers Cancel before saving.',link('Cancel'));
  await click(link('Cancel'));
  await shot('release-edit-canceled','Click Cancel.','The releases list still shows Watch input preview.',link('Watch input preview'),await release(id,'Watch input preview','draft'));
  await click(link('Watch input preview'));
  await click(link('Edit draft'));
  await type(field('Release title'),releaseTitle);
  await type(field('Release notes'),releaseNotes);
  await shot('release-edit-form','Edit the draft title and notes.','The form contains the final guide title and release notes.',button('Save changes'));
  await save('Save changes','Draft updated.');
  const edited = await release(id,releaseTitle,'draft');
  assert.equal(edited.result.notes,releaseNotes);
  await shot('release-draft-updated','Click Save changes.','The draft shows the revised notes and offers Publish release.',button('Publish release'),edited);
  await save('Publish release','Release published.');
  const published = await release(id,releaseTitle,'published');
  assert.ok(published.result.receipt.request_id);
  const download = page.waitForEvent('download');
  await button('Download receipt').click();
  const receiptPath = await (await download).path();
  assert.deepEqual(JSON.parse(fs.readFileSync(receiptPath,'utf8')),published.result.receipt);
  await shot('release-published','Click Publish release, then download the receipt.','The published release displays its dated receipt. Its download matches the MCP receipt.',text('Publication receipt'),published);
  await click(tab(/^Releases$/));
  await click(link('Draft a new release'));
  await type(field('Release title'),'Spare watch draft');
  await shot('draft-delete-form','Start a second draft named Spare watch draft.','The temporary draft is ready to save.',button('Save draft'));
  await save('Save draft','Draft created.');
  const spare = releaseId();
  assert.notEqual(spare,id);
  await shot('draft-delete-start','Click Save draft.','The temporary draft offers Delete draft.',text('Delete draft'),await release(spare,'Spare watch draft','draft'));
  await click(text('Delete draft'));
  await shot('draft-delete-confirm','Open Delete draft.','Confirm deletion appears on Spare watch draft.',button('Confirm deletion'));
  await save('Confirm deletion','Draft deleted.');
  const remaining = await read('releases.list',{repo:fork},r=>{
    assert.deepEqual(r.releases.map(r=>r.release_id),[id]);
    return {removed:spare,remaining:r.releases.map(r=>({release_id:r.release_id,title:r.title,status:r.status}))};
  });
  assert.equal(await link('Spare watch draft').count(),0);
  await shot('draft-deleted','Click Confirm deletion.','The releases list contains only the published Watch input guide.',link(releaseTitle),remaining);
}

async function mobileViews(ui) {
  const {home,click,link,tab,main,page,shot} = ui;
  await home();
  await click(link(library).first());
  const fits = ()=>page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth);
  assert.ok(await fits());
  await shot('mobile-repository','At 390 by 844, open tidewater/tidewater from the dashboard.','The repository header and file rows fit the mobile viewport.',main.locator('.repo-ident'));
  await click(tab(/Pull requests/));
  await click(link('Tell serial adapter callers to decode their input'));
  assert.ok(await fits());
  await shot('mobile-pull','Open pull request #40 from the mobile pull list.','The title, Conversation tab and discussion fit the mobile viewport.',main.locator('.topic-heading'));
}

async function captureViewport(browser,viewport,outputDir) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(),'forkyard-workflows-'));
  let host,page,client;
  try {
    host = await startDemo({seed:'gui-demo',directory});
    page = await browser.newPage({viewport,deviceScaleFactor:1});
    page.setDefaultTimeout(15000);
    const errors = [];
    page.on('console',entry=>{if (entry.type()==='error') errors.push(entry.text());});
    page.on('pageerror',error=>errors.push(error.message));
    client = new Client('forkyard','agent',host.run,host.stateDir,'workflow-readback',{registry:host.registry});
    await client.initialize();
    const steps = [];
    const ui = controls(page,client,directory,steps,errors);
    await page.goto(host.accessUrl);
    const sha = await browseAndCommit(ui);
    await pullConversation(ui,viewport===mobile);
    if (viewport===desktop) {
      await issueAndAccount(ui);
      await publishing(ui,sha);
    } else {
      await mobileViews(ui);
    }
    assert.deepEqual(errors,[]);
    fs.mkdirSync(outputDir,{recursive:true});
    for (const {file} of steps) fs.copyFileSync(path.join(directory,file),path.join(outputDir,file));
    return {viewport,consoleErrors:errors,steps};
  } finally {
    const closed = await Promise.allSettled([page?.close(),client?.close(),host?.close()]);
    fs.rmSync(directory,{recursive:true,force:true});
    for (const result of closed) {
      if (result.status==='rejected') throw result.reason;
    }
  }
}

async function capture() {
  const browser = await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || '/usr/bin/google-chrome'});
  try {
    const runs = {};
    for (const [name,viewport] of Object.entries({desktop,mobile})) {
      runs[name] = await captureViewport(browser,viewport,path.join(output,name));
    }
    const record = {capturedAt:new Date().toISOString(),seed:'gui-demo',profile:'sandbox',run:'forkyard-gui',account:'fy-tomasreyes',
      host:'runtime/web/server.cjs',readbackClient:{role:'agent',name:'workflow-readback'},
      browser:'Google Chrome '+browser.version(),runs};
    fs.writeFileSync(path.join(output,'run.json'),JSON.stringify(record,null,2)+'\n');
  } finally {
    await browser.close();
  }
}

capture().catch(error=>{console.error(error);process.exitCode=1;});
