/* End-to-end complete course journey through the public site's entry, using only synthetic data. */
'use strict';
const assert=require('node:assert/strict'), {chromium}=require('playwright'), fs=require('node:fs');
const base=process.env.MT_TEST_URL||'http://127.0.0.1:4174', origin=new URL(base).origin;
const COURSE_KEY='mission-transition:v0.1', SIM_KEY='mimir-learning-engine:v1:mission-transition';
const buffer=raw=>({name:'learning-log.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(raw))});
const has=(page,id,text)=>page.waitForFunction(({id,text})=>document.getElementById(id)?.textContent.includes(text),{id,text});
const pick=async(page,group,value)=>page.locator('input[name="'+group+'"][value="'+value+'"]').check();
async function enter(page){
  await page.goto(base+'/index.html',{waitUntil:'domcontentloaded'});
  await page.locator('a.portal-cta-primary[href="framework.html"]').click();
  await page.waitForURL('**/framework.html');
  await page.locator('main .mt-entry a[href="mission-transition.html"]').click();
  await page.waitForURL('**/mission-transition.html');
  await page.locator('#lockPrediction').waitFor();
}
async function exported(page){
  const event=page.waitForEvent('download');await page.locator('#exportBtn').click();
  return JSON.parse(fs.readFileSync(await (await event).path(),'utf8'));
}
async function fullJourney(browser,width){
  const ctx=await browser.newContext({viewport:{width,height:900},acceptDownloads:true});
  const page=await ctx.newPage(), errors=[], external=[], bad=[];
  let course=false;
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('request',r=>{if(course&&/^https?:/.test(r.url())&&new URL(r.url()).origin!==origin)external.push(r.url());});
  page.on('response',r=>{if(course&&r.status()>=400&&r.url().startsWith(origin+'/'))bad.push(r.status()+' '+r.url());});
  page.on('framenavigated',f=>{if(f===page.mainFrame()&&f.url().includes('/mission-transition.html'))course=true;});
  await enter(page);
  const data=await page.evaluate(()=>JSON.parse(document.getElementById('curriculum').textContent));
  assert.equal(data.modules.length,12);
  await page.locator('[data-gear="high"]').click();
  await page.locator('a[href="#training"]').click();
  for(let i=0;i<data.modules.length;i++){
    const m=data.modules[i];
    await has(page,'missionContent','Økt '+(i+1)+' av 12');
    assert.equal(await page.locator('#mle-run').count(),0);
    await pick(page,'predict',m.prediction.correct);
    await page.locator('#lockPrediction').click();
    // Two distinct correct outcomes, with no direct manipulation of the stored state.
    const expected=async()=>page.evaluate(id=>{
      const e=MimirLearningEngine.create(MimirMissionTransition);
      return e.evaluate(id,Object.fromEntries([...document.querySelectorAll('[data-mle-input]')].map(n=>[n.dataset.mleInput,n.value]))).outcome;
    },m.id);
    const right=await expected();
    await page.locator('#mle-prediction').selectOption(right);
    await page.locator('#mle-run').click();
    assert.match(await page.locator('#mle-result').textContent(),/Treff/);
    await page.locator('#mle-next').click();
    const other=await expected();
    assert.notEqual(other,right,'each lesson must provide an outcome-changing counterfactual: '+m.id);
    await page.locator('#mle-prediction').selectOption(other);
    await page.locator('#mle-run').click();
    assert.match(await page.locator('.mle-advice').textContent(),/Prøv en ny situasjon/);
    for(let c=0;c<3;c++){
      await page.locator('[data-case="'+c+'"]').click();
      await pick(page,'labChoice',m.lab.cases[c].correct);
      await page.locator('#runLab').click();
      assert.match(await page.locator('#mt-lab-feedback').textContent(),/Treff/);
    }
    await pick(page,'transferChoice',m.transfer.correct);
    await page.locator('#checkTransfer').click();
    await page.locator('#artifact').fill('Syntetisk læringsbevis for '+m.id);
    await page.locator('#disconfirmer').fill('Nytt, kontrollert moteksempel.');
    await page.locator('#selfReview').selectOption('transfer');
    await page.locator('#logAttempt').click();
    await has(page,'logStatus','Selvtest bestått');
    await has(page,'progressLabel',(i+1)+' av 12');
    await has(page,'reviewLabel',(i+1)+' selvtester bestått');
    await has(page,'simProgressLabel',(i+1)+' av 12');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true,'overflow '+m.id+' '+width);
    if(i===5){await page.reload();await has(page,'progressLabel','6 av 12');await has(page,'simProgressLabel','6 av 12');await has(page,'missionContent','Økt 6 av 12');}
    if(i<11)await page.locator('#nextMission').click();
    console.log('PASS JOURNEY '+width+'px '+m.id);
  }
  await page.locator('#ledgerBtn').click();
  assert.equal(await page.locator('.ledger-item').count(),12);
  assert.equal(await page.locator('.ledger-item').filter({hasText:'Selvtest bestått · 2 scenarioer'}).count(),12);
  await page.screenshot({path:'qa-mimir-learning/complete-journey-'+width+'.png',fullPage:false});
  const log=await exported(page);
  assert.equal(Object.keys(log.records).length,12);
  assert.equal(Object.values(log.records).reduce((s,r)=>s+Object.keys(r.cases).length,0),36);
  assert.equal(Object.values(log.mimirLearning.attempts).flat().length,24);
  assert.ok(Object.values(log.mimirLearning.attempts).flat().every(a=>a.prediction===a.outcome));
  const dismiss=dialog=>dialog.dismiss(); page.on('dialog',dismiss);
  await page.locator('#clearLog').click();
  await has(page,'progressLabel','12 av 12');page.off('dialog',dismiss);
  page.on('dialog',d=>d.accept());
  await page.locator('#clearLog').click();
  await has(page,'progressLabel','0 av 12');await has(page,'simProgressLabel','0 av 12');
  await page.reload();await has(page,'progressLabel','0 av 12');await has(page,'simProgressLabel','0 av 12');
  assert.deepEqual(errors,[]);assert.deepEqual(external,[]);assert.deepEqual(bad,[]);
  await ctx.close();
  // Fresh browser profile: no copying localStorage, only the user's portable file.
  const fresh=await browser.newContext({viewport:{width,height:900},acceptDownloads:true});
  const restored=await fresh.newPage();restored.on('dialog',d=>d.accept());
  await restored.goto(base+'/mission-transition.html');await has(restored,'progressLabel','0 av 12');
  await restored.setInputFiles('#importFile',buffer(log));
  await has(restored,'storageMsg','Lokal logg importert.');
  await has(restored,'progressLabel','12 av 12');await has(restored,'simProgressLabel','12 av 12');
  await restored.reload();
  const roundtrip=await exported(restored);
  assert.deepEqual(roundtrip.records,log.records);assert.deepEqual(roundtrip.mimirLearning,log.mimirLearning);
  await fresh.close();
  console.log('PASS COMPLETE '+width+'px: home → framework → 12/12 lessons, 36 lab cases, 24 simulation receipts, reload, cancellation/reset, fresh profile import, zero external requests');
}
async function recovery(browser){
  const ctx=await browser.newContext({acceptDownloads:true});
  const page=await ctx.newPage();
  await page.goto(base+'/mission-transition.html');
  await page.evaluate(({c,s})=>{localStorage.setItem(c,'{invalid course');localStorage.setItem(s,'{invalid simulation');},{c:COURSE_KEY,s:SIM_KEY});
  await page.reload();await has(page,'storageMsg','blir ikke overskrevet');
  await page.locator('[data-gear="low"]').click();await pick(page,'predict',0);await page.locator('#lockPrediction').click();
  await page.locator('#mle-prediction').selectOption({index:1});
  await page.locator('#mle-run').click();
  assert.match(await page.locator('#mle-simulation').textContent(),/kunne ikke leses/);
  assert.deepEqual(await page.evaluate(({c,s})=>[localStorage.getItem(c),localStorage.getItem(s)],{c:COURSE_KEY,s:SIM_KEY}),['{invalid course','{invalid simulation']);
  const log=await exported(page);assert.equal(log.mimirLearning.attempts.MT01.length,1);
  page.on('dialog',d=>d.accept());await page.setInputFiles('#importFile',buffer(log));await has(page,'storageMsg','Lokal logg importert.');
  await page.reload();await has(page,'simProgressLabel','1 av 12');await ctx.close();
  const blocked=await browser.newContext({acceptDownloads:true});
  await blocked.addInitScript(()=>{Storage.prototype.setItem=function(){throw new DOMException('Synthetic storage failure','QuotaExceededError');};});
  const p=await blocked.newPage();p.on('dialog',d=>d.accept());await p.goto(base+'/mission-transition.html');
  await p.setInputFiles('#importFile',buffer(log));await has(p,'storageMsg','Lagring ikke bekreftet');
  assert.equal((await exported(p)).mimirLearning.attempts.MT01.length,1);
  await blocked.close();
  console.log('PASS RECOVERY: corrupt course + simulation preserved until explicit replacement; failed storage import reported honestly with export available');
}
(async()=>{
  fs.mkdirSync('qa-mimir-learning',{recursive:true});
  const browser=await chromium.launch({headless:true});
  try{for(const width of [390,768,1440])await fullJourney(browser,width);await recovery(browser);}
  finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
