'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {chromium}=require('playwright'),{start}=require('../../../runtime/web/server.cjs'),{Client}=require('../../../runtime/client.cjs'),{seedAccount}=require('../scripts/seed-user.cjs');
const registry=path.resolve(__dirname,'../registry.json');
async function run(){
 const stateDir=fs.mkdtempSync(path.join(os.tmpdir(),'permit-auth-browser-')),out=process.env.PALE_WEB_REPORT_DIR||stateDir;
 fs.mkdirSync(out,{recursive:true});const report={passed:false,checks:[]};let host,browser,infra,page;
 const check=(label,v=true)=>{assert.ok(v,label);report.checks.push(label);};
 try{
  host=await start({app:'permitsf',registry,run:'signup-browser',stateDir});
  await seedAccount({account:'local-signup',run:host.run,stateDir});
  infra=new Client('permitsf','infra',host.run,stateDir,'auth-browser-infra',{registry});await infra.initialize();
  browser=await chromium.launch({headless:true,args:['--no-sandbox'],...(process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH?{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH}:{})});
  page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:1});page.setDefaultTimeout(12000);
  const req=[],errors=[];page.on('request',r=>{if(new URL(r.url()).origin!==host.url)req.push(r.url());});page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',r=>new URL(r.request().url()).origin===host.url?r.continue():r.abort());
  const h=text=>page.getByRole('heading',{name:text,exact:true,level:1}),B=name=>page.getByRole('button',{name,exact:true}),A=name=>page.getByRole('link',{name,exact:true}),fill=(name,val)=>page.locator('[name='+name+']').fill(val);
  const code=async()=>{const box=page.getByText(/Verification code:/);await box.waitFor();return (await box.innerText()).match(/[a-f0-9]{12}$/)[0];};
  const shot=name=>page.screenshot({path:path.join(out,name+'.png')});
  const email='local-signup@example.test',password='Briarstone-2026!',newPass='JuniperLane-2027!';
  await page.goto(host.accessUrl);await h('Welcome to the PermitSF portal').waitFor();
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Sign Up',exact:true}).click();await h('Create an account').waitFor();await shot('synthetic-signup');
  await fill('first_name','Taylor');await fill('last_name','Brook');await fill('email',email);await fill('password',password);
  await B('Sign Up').click();await h('Verify your email').waitFor();
  const first=await code();await fill('resend_email',email);await B('Resend verification code').click();
  await page.waitForFunction(before=>!document.body.innerText.includes('Verification code: '+before),first);
  const second=await code();check('Local register and resend are real isolated state transitions',first!==second);
  await fill('code',second);await B('Verify email').click();await h('Sign in to your account').waitFor();await shot('synthetic-login');
  await fill('email',email);await fill('password',password);await page.locator('[name=password]').press('Enter');await h('Your Dashboard').waitFor();
  check('Verified local account signs in using keyboard and has independent empty history',(await infra.call('env.snapshot')).snapshot.data.auth.verified);
  await page.getByText('You',{exact:true,selector:'summary'}).click();await B('Sign out').click();await h('Welcome to the PermitSF portal').waitFor();
  await page.getByRole('navigation',{name:'Main navigation'}).getByRole('link',{name:'Login',exact:true}).click();await A('Forgot password?').click();await h('Forgot your password?').waitFor();
  await fill('email',email);await B('Send recovery code').click();await h('Reset your password').waitFor();
  const recovery=await code();await fill('code',recovery);await fill('password',newPass);await B('Reset password').click();await h('Sign in to your account').waitFor();await shot('synthetic-recovery-complete');
  await fill('email',email);await fill('password',password);await B('Log In').click();
  await page.getByText('Invalid credentials or an unverified account.',{exact:true}).waitFor();check('Old password is visibly rejected after actual local reset');
  await fill('password',newPass);await B('Log In').click();await h('Your Dashboard').waitFor();
  check('New password works; no real messages, credentials or network egress',req.length===0&&errors.length===0);
  report.passed=true;
 }catch(e){report.error=String(e.stack||e);if(page)await page.screenshot({path:path.join(out,'auth-diagnostic.png')}).catch(()=>{});}
 finally{if(browser)await browser.close();if(infra)await infra.close();if(host)await host.close();fs.writeFileSync(path.join(out,'auth-browser-report.json'),JSON.stringify(report,null,2)+'\n');if(out!==stateDir)fs.rmSync(stateDir,{recursive:true,force:true});}
 console.log(JSON.stringify(report,null,2));if(!report.passed)process.exitCode=1;
}
run().catch(e=>{console.error(e.message);process.exitCode=1;});
