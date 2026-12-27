'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');

const html=fs.readFileSync(path.join(__dirname,'..','mission-transition.html'),'utf8');
const match=html.match(/<script id="curriculum" type="application\/json">([\s\S]*?)<\/script>/);
assert.ok(match,'HTML contains inert course data');
const C=JSON.parse(match[1]);
assert.equal(JSON.parse(match[1]).modules.length,12);
assert.equal(html.includes('__APP_JS__'),false);
const elements=new Map(),ls=new Map(),answers={};
const el=id=>{if(!elements.has(id))elements.set(id,{id,textContent:'',innerHTML:'',value:'',style:{},dataset:{},attrs:{},setAttribute(k,v){this.attrs[k]=v},addEventListener(k,fn){this['on'+k]=fn},scrollIntoView(){},focus(){},remove(){},click(){this.onclick?.()}});return elements.get(id)};
el('curriculum').textContent=match[1];
const gear=['low','normal','high'].map(g=>({...el('gear-'+g),dataset:{gear:g}}));
const sandbox={document:{getElementById:el,body:{classList:{toggle(){}},append(){}},querySelectorAll(q){return q==='[data-gear]'?gear:[]},querySelector(q){const m=q.match(/name="([^"]+)"/);return m&&answers[m[1]]!==undefined?{value:String(answers[m[1]])}:null},createElement:()=>el('download-link')},localStorage:{getItem:k=>ls.get(k)??null,setItem:(k,v)=>ls.set(k,v)},console,confirm:()=>true,alert:()=>{},setTimeout:(f)=>{f();return 0},clearTimeout:()=>{},Date,Blob,URL};
vm.createContext(sandbox);vm.runInContext(fs.readFileSync(path.join(__dirname,'..','mission-transition.js'),'utf8'),sandbox);
const run=x=>vm.runInContext(x,sandbox);
const state=()=>JSON.parse(run('JSON.stringify(state)'));
const getHtml=()=>el('missionContent').innerHTML;
const click=id=>{assert.equal(typeof el(id).onclick,'function','missing '+id);el(id).onclick()};
const input=(id,value)=>{el(id).value=String(value);el(id).oninput?.()};
assert.match(getHtml(),/Hva tror du/);
assert.doesNotMatch(getHtml(),/id="runLab"/);
click('lockPrediction');assert.match(el('predictError').textContent,/Velg/);
for(let i=0;i<C.modules.length;i++){
  const m=C.modules[i];run('openMission('+i+')');
  answers.predict=m.prediction.correct;input('preConfidence',75);input('preReason','Syntetisk');
  click('lockPrediction');assert.match(getHtml(),/Prøv selv/);assert.doesNotMatch(getHtml(),/id="checkTransfer"/);
  for(let c=0;c<3;c++){
    run('getRec().caseIndex='+c+';render()');answers.labChoice=c===2?(m.lab.cases[c].correct+1)%m.lab.options.length:m.lab.cases[c].correct;click('runLab');
    assert.equal(state().records[m.id].cases[c].choice,answers.labChoice);
    if(c===0)assert.doesNotMatch(getHtml(),/id="checkTransfer"/);
  }
  answers.transferChoice=m.transfer.correct;input('transferConfidence',80);input('transferReason','Test');
  click('checkTransfer');assert.match(getHtml(),/Forklar med egne ord/);
  input('postConfidence',75);click('logAttempt');assert.match(el('logError').textContent,/Fyll inn/);
  input('artifact','Syntetisk bevis');input('disconfirmer','Nye data');input('selfReview','explain');click('logAttempt');
  assert.match(getHtml(),/Selvtest bestått/);assert.ok(state().records[m.id].loggedAt);
  assert.equal(run('passed(MODULES['+i+'],state.records["'+m.id+'"])'),true);
  console.log('PASS '+m.id+' — prediction, 3 cases, transfer, evidence and log');
}
assert.equal(run('MODULES.filter(priorPassed).length'),12);
input('artifact','');assert.equal(state().records.MT12.loggedAt,null);assert.equal(state().history.length,1);
assert.equal(run('MODULES.filter(priorPassed).length'),12);
input('artifact','Revidert bevis');click('logAttempt');
const portable=state();assert.deepEqual(JSON.parse(run('JSON.stringify(validateState(state))')),portable);
assert.throws(()=>run('validateState({schema:"invalid"})'),/ikke en logg/);
assert.throws(()=>run('validateState({...state,records:{...state.records,BAD:{}}})'),/Ukjent mission/);
assert.throws(()=>run('validateState({...state,records:{MT01:{artifact:"x",loggedAt:new Date().toISOString()}}})'),/mangler prediksjon/);
assert.equal(JSON.parse(ls.get('mission-transition:v0.1')).records.MT12.artifact,'Revidert bevis');
assert.equal(run('esc("<img src=x onerror=alert(1)>")'),'&lt;img src=x onerror=alert(1)&gt;');
assert.equal(run('esc(String.fromCharCode(38,34,39))'),'&amp;&quot;&#39;');
console.log('PASS state validation, invalid logs, preserved evidence history, persistence and escaping');
run('state=defaultState();state.gear="low";render()');
answers.predict=0;input('preConfidence',75);click('lockPrediction');assert.equal(state().records.MT01.caseIndex,1);assert.match(getHtml(),/Vil du forstå mer/);
answers.labChoice=C.modules[0].lab.cases[1].correct;click('runLab');
input('artifact','Kort forklaring');input('disconfirmer','Ny kilde');input('selfReview','explain');input('postConfidence',75);click('logAttempt');
assert.equal(run('MODULES.filter(priorComplete).length'),1);assert.equal(run('MODULES.filter(priorPassed).length'),0);
run('state.gear="high";render()');assert.doesNotMatch(getHtml(),/id="checkTransfer"/);assert.match(getHtml(),/Gjør 2 øvelser til/);
run('state=defaultState();render()');answers.predict=0;input('preConfidence',75);click('lockPrediction');
for(let c=0;c<2;c++){run('getRec().caseIndex='+c+';render()');answers.labChoice=(C.modules[0].lab.cases[c].correct+1)%C.modules[0].lab.options.length;click('runLab')}
answers.transferChoice=C.modules[0].transfer.correct;input('transferConfidence',75);click('checkTransfer');
input('artifact','Test');input('disconfirmer','Test');input('selfReview','transfer');input('postConfidence',75);click('logAttempt');assert.equal(run('MODULES.filter(priorPassed).length'),0);
click('restartMission');assert.equal(state().history.length,1);assert.equal(state().records.MT01.prediction,null);
assert.equal(run('MODULES.filter(priorComplete).length'),1);
console.log('PASS short/high mode, insufficient evidence denied, wrong lab denied, restart history');
assert.match(html,/connect-src 'none'/);assert.doesNotMatch(html,/<script[^>]+src=["']https?:/);assert.match(html,/<script src="mission-transition.js" defer>/);
console.log('PASS site-local assets and network CSP');
console.log('CORE: all tests passed; DOM stub, not a real browser.');
