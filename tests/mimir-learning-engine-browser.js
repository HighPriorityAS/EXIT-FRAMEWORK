'use strict';
const assert=require('node:assert/strict'),{chromium}=require('playwright'),fs=require('node:fs');
const base=process.env.MT_TEST_URL||'http://127.0.0.1:4174';
(async()=>{
 const browser=await chromium.launch({headless:true});
 try{
  fs.mkdirSync('qa-mimir-learning',{recursive:true});
  for(const width of [390,768,1440]){
   const ctx=await browser.newContext({viewport:{width,height:900},acceptDownloads:true});
   const page=await ctx.newPage(),errors=[],outbound=[];
   page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(base).origin)outbound.push(r.url())});
   await page.goto(base+'/mission-transition.html',{waitUntil:'networkidle'});
   await page.locator('a[href="#training"]').click();
   const answerFirst=async()=>{await page.locator('input[name="predict"][value="0"]').check();await page.locator('#lockPrediction').click();};
   await answerFirst();
   await page.locator('#mle-run').click();assert.match(await page.locator('#mle-error').textContent(),/Velg først/);
   assert.equal(await page.locator('#mle-result').count(),0);
   await page.locator('#mle-prediction').selectOption('supported');await page.locator('#mle-confidence').selectOption('90');await page.locator('#mle-run').click();
   assert.match(await page.locator('#mle-result').textContent(),/Ubekreftet/);
   assert.match(await page.locator('.mle-advice').textContent(),/Juster sikkerheten/);
   assert.equal(await page.locator('#mle-result').evaluate(x=>x===document.activeElement),true);
   const old=await page.locator('[data-mle-input]').evaluateAll(nodes=>nodes.map(n=>n.value));
   await page.locator('#mle-next').click();
   assert.equal(await page.locator('#mle-result').count(),0);
   const newValues=await page.locator('[data-mle-input]').evaluateAll(nodes=>nodes.map(n=>n.value));
   assert.equal(newValues.filter((n,i)=>n!==old[i]).length,1);
   assert.equal(await page.locator('#mle-prediction').inputValue(),'');
   const right=await page.evaluate(()=>{const e=MimirLearningEngine.create(MimirMissionTransition);const v=Object.fromEntries([...document.querySelectorAll('[data-mle-input]')].map(n=>[n.dataset.mleInput,n.value]));return e.evaluate('MT01',v).outcome;});
   await page.locator('#mle-prediction').selectOption(right);await page.locator('#mle-run').click();
   assert.match(await page.locator('#simProgressLabel').textContent(),/1 av 12/);
   assert.match(await page.locator('.mle-count').textContent(),/2 ulike/);
   await page.reload();assert.match(await page.locator('.mle-count').textContent(),/2 ulike/);
   await page.locator('[data-gear="low"]').click();assert.match(await page.locator('.mle-advice').textContent(),/stoppe her/);
   const select=async i=>{
     const picker=page.locator('#missionSelect');
     if(await picker.isVisible())await picker.selectOption(String(i));else await page.locator('[data-mission="'+i+'"]').click();
     if(await page.locator('#lockPrediction').count())await answerFirst();
   };
   await select(5);
   await page.locator('#mle-input-draft').selectOption('slow');await page.locator('#mle-input-review').selectOption('heavy');
   await page.locator('#mle-prediction').selectOption('loss');await page.locator('#mle-run').click();
   assert.match(await page.locator('.mle-metrics').textContent(),/38 min/);assert.match(await page.locator('.mle-metrics').textContent(),/-8 min/);
   await select(11);
   await page.locator('#mle-input-scope').selectOption('external');
   await page.locator('#mle-prediction').selectOption('stop');await page.locator('#mle-run').click();
   assert.match(await page.locator('#mle-result').textContent(),/mangler godkjenning/);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2),true,'course horizontal overflow');
   await page.screenshot({path:'qa-mimir-learning/sim-'+width+'.png',fullPage:false});
   // Validate that export includes simulation evidence and tampering cannot overwrite the local log.
   const dl=page.waitForEvent('download');await page.locator('#exportBtn').click();const download=await dl;
   const file=JSON.parse(fs.readFileSync(await download.path(),'utf8'));assert.equal(file.mimirLearning.programId,'mission-transition');
   assert.equal(Object.keys(file.mimirLearning.attempts).length,3);
   const bad=JSON.parse(JSON.stringify(file));bad.mimirLearning.attempts.MT01[0].outcome='broken';
   await page.setInputFiles('#importFile',{name:'bad.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(bad))});
   await page.waitForFunction(()=>document.getElementById('storageMsg').textContent.includes('Import avvist'));
   assert.match(await page.locator('#simProgressLabel').textContent(),/3 av 12/);
   page.on('dialog',d=>d.accept());
   const legacy={...file};delete legacy.mimirLearning;
   await page.setInputFiles('#importFile',{name:'legacy.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(legacy))});
   await page.waitForFunction(()=>document.getElementById('storageMsg').textContent.includes('importert'));
   assert.match(await page.locator('#simProgressLabel').textContent(),/3 av 12/);
   await page.setInputFiles('#importFile',{name:'bundle.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(file))});
   await page.waitForFunction(()=>document.getElementById('storageMsg').textContent.includes('importert'));
   assert.match(await page.locator('#simProgressLabel').textContent(),/3 av 12/);
   assert.deepEqual(errors,[]);assert.deepEqual(outbound,[]);
   console.log('PASS '+width+'px: prediction guard, one-variable counterfactual, adaptive advice, local reload, numeric metrics, authority gate, export and safe import; no external requests.');
   await ctx.close();
  }
 }finally{await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
