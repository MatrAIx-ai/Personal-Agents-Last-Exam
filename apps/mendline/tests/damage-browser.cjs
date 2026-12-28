'use strict';
const fs=require('node:fs'),path=require('node:path'),os=require('node:os'),assert=require('node:assert/strict');
const {createHash}=require('node:crypto');
const {chromium}=require('playwright');
const {Client}=require('../../../runtime/client.cjs');
const {launch}=require('../examples/web-demo.cjs');
const {dimensions}=require('../src/damage.cjs');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
async function run(){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'mendline-damage-'));
  const shots=process.env.PALE_MENDLINE_DAMAGE_SCREENSHOTS;
  if(shots)fs.mkdirSync(shots,{recursive:true});
  let browser,host;
  const reports=[];
  try{
    browser=await chromium.launch({headless:true,executablePath:process.env.PALE_BROWSER_EXECUTABLE||undefined});
    for(const persona of ['devin','ruth','lee','cam']){
      const options={stateDir:dir,run:'damage-'+persona,persona};
      host=await launch(options);
      const page=await browser.newPage({viewport:{width:390,height:844}});
      page.setDefaultTimeout(12000);
      const errors=[];
      page.on('pageerror',e=>errors.push(e.message));
      const click=async name=>{
        await page.getByRole('button',{name,exact:true}).click();
        await page.waitForFunction(()=>document.querySelector('#app').getAttribute('aria-busy')==='false');
      };
      const jobs=async()=>(await host.client.call('mendline.jobs.list')).jobs;
      await page.goto(host.accessUrl);await page.locator('.repair-card').first().waitFor();
      await click('Start a repair');
      const item_id=persona+'-item-1';
      await page.getByLabel('Textile',{exact:true}).selectOption(item_id);
      await page.getByLabel('What would you like repaired?',{exact:true}).fill('Check the illustrated area before quoting.');
      const upload=page.getByLabel('Damage photo (optional)');
      const preview=page.getByAltText('Damage photo preview');
      await upload.setInputFiles({name:'broken.jpg',mimeType:'image/jpeg',buffer:Buffer.from('not an image')});
      await page.getByText(/cannot be opened/).waitFor();
      await click('Create repair');assert.equal((await jobs()).length,32);
      await click('Remove photo');
      await upload.setInputFiles(path.join(__dirname,'../assets/Q12-locator.png'));
      await preview.waitFor();
      await click('Remove photo');assert.equal(await preview.count(),0);
      await upload.setInputFiles(path.join(__dirname,'../assets/Q12-photo.jpg'));
      await preview.waitFor();
      const pixels=loc=>loc.evaluate(async img=>{
        await img.decode();
        const canvas=document.createElement('canvas');
        canvas.width=img.naturalWidth;canvas.height=img.naturalHeight;
        canvas.getContext('2d').drawImage(img,0,0);
        return canvas.toDataURL();
      });
      const shown=await pixels(preview);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
      if(shots&&persona==='devin')await page.locator('.damage-picker').screenshot({path:path.join(shots,'preview.png')});
      const posted=page.waitForRequest(req=>req.url().endsWith('/api/call')&&req.postDataJSON().name==='mendline.intake.create');
      await click('Create repair');
      const request=(await posted).postDataJSON().arguments;
      const transfer=request.damage_photo;
      const expected=Buffer.from(transfer.base64,'base64');
      assert.ok(expected.length<=12288);assert.equal(hash(expected),transfer.sha256);
      const list=await jobs();
      assert.equal(list.length,33,await page.locator('#status').textContent());
      const j=list.at(-1);
      assert.equal(j.item_id,item_id);assert.ok(j.damage_asset_id);
      assert.ok(!list.slice(0,-1).some(record=>record.damage_asset_id));
      const retry=await host.client.call('mendline.intake.create',request);
      assert.equal(retry.job?.damage_asset_id,j.damage_asset_id,retry.message);
      assert.equal((await jobs()).length,33);
      const rejected=await host.client.call('mendline.intake.create',{
        ...request,item_id:persona+'-item-4',request_id:'damaged-digest',
        expected_version:retry.version,damage_photo:{...transfer,sha256:'0'.repeat(64)}
      });
      assert.equal(rejected.status,'invalid_attachment',rejected.message);
      assert.deepEqual(await jobs(),list);
      const read=async id=>host.client.call('mendline.attachment.describe',{item_id:id,asset_id:j.damage_asset_id});
      const actual=await read(item_id);
      assert.equal(actual.status,'ok',actual.message);
      assert.equal(actual.sha256,hash(expected));
      assert.equal(actual.base64,expected.toString('base64'));
      assert.equal((await read(persona+'-item-2')).status,'not_available');
      const submitted=page.getByAltText('Damage photo · Repair #033',{exact:true});
      assert.ok(await pixels(submitted)===shown);
      await page.reload();assert.ok(await pixels(submitted)===shown);
      await click('Item details');assert.ok(await pixels(submitted)===shown);
      if(shots&&persona==='devin')await submitted.locator('..').screenshot({path:path.join(shots,'saved.png')});
      assert.deepEqual(errors,[]);
      await page.close();await host.close();host=await launch(options);
      assert.equal((await read(item_id)).sha256,actual.sha256);
      if(persona==='devin'){
        // This account's initial bundle has 25,902 bytes free. Reusing the
        // same test source in different requests still consumes the byte budget.
        const uploadAgain=async n=>{
          const version=(await host.client.call('mendline.jobs.list')).version;
          return host.client.call('mendline.intake.create',{...request,item_id:persona+'-item-'+n,
            request_id:'additional-'+n,expected_version:version});
        };
        const second=await uploadAgain(2);
        assert.equal(second.status,'committed',second.message);
        assert.notEqual(second.job.damage_asset_id,j.damage_asset_id);
        const prior=await jobs();
        const over=await uploadAgain(3);
        assert.equal(over.status,'invalid_bundle',over.message);
        assert.match(over.message,/bundle_size/);
        assert.deepEqual(await jobs(),prior);
      }
      const infra=new Client('mendline','infra',host.run,dir,'damage-review',{registry:path.resolve(__dirname,'../registry.json')});
      try{
        await infra.initialize();
        const before=await infra.call('env.snapshot');
        assert.equal((await infra.call('env.reset',{expected_version:before.version})).status,'ready');
        assert.equal((await jobs()).length,32);
        assert.equal((await read(item_id)).status,'not_available');
      }finally{await infra.close();}
      reports.push({persona,job:j.id,item_id,bytes:expected.length,sha256:actual.sha256,...dimensions(actual.base64)});
      await host.close();host=null;
    }
    console.log(JSON.stringify({passed:true,browser:browser.version(),fixture:'Synthetic Q12 image used to test transfer only',reports},null,2));
  }finally{await browser?.close();await host?.close();fs.rmSync(dir,{recursive:true,force:true});}
}
run().catch(e=>{console.error(e);process.exitCode=1;});
