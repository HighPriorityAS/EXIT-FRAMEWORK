'use strict';
const CURRICULUM = JSON.parse(document.getElementById('curriculum').textContent);
const MODULES=CURRICULUM.modules, PHASES=CURRICULUM.phases;
const KEY='mission-transition:v0.1', SCHEMA='mission-transition.log.v1';
// RC1 augments the existing course log; old v0.1 logs remain readable.
const LEARNING=typeof MimirLearningEngine!=='undefined'&&typeof MimirLearningUI!=='undefined'&&typeof MimirMissionTransition!=='undefined'?MimirLearningEngine.create(MimirMissionTransition):null;
const LEARNING_UI=LEARNING?MimirLearningUI.makeController(LEARNING,{getItem:k=>localStorage.getItem(k),setItem:(k,v)=>localStorage.setItem(k,v)}):null;
function simulationProgress(){const n=document.getElementById('simProgressLabel');if(n&&LEARNING_UI)n.textContent=LEARNING_UI.progress()+' av '+LEARNING.ids().length+' simuleringer prøvd';}
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const limited=(x,max=4000)=>typeof x==='string'?x.slice(0,max):'';
const validInt=(n,min,max)=>Number.isInteger(n)&&n>=min&&n<=max;
const now=()=>new Date().toISOString();
const newMission=()=>({prediction:null,cases:{},transfer:null,artifact:'',self:'',postConfidence:75,disconfirmer:'',loggedAt:null,review:'',reviewDue:null,caseIndex:0});
const defaultState=()=>({schema:SCHEMA,version:'0.1.0',gear:'normal',active:0,records:{},history:[]});
let state=defaultState(), storageAvailable=true, storageBlocked=false, inLedger=false, saveTimer;
function validAttempt(m,x){
  if(!x||typeof x!=='object'||Array.isArray(x))throw Error('Ugyldig mission-record');
  const a=newMission();
  const choice=(v,q)=>{if(!v||typeof v!=='object'||!validInt(v.choice,0,q.options.length-1)||!validInt(v.confidence,50,100))throw Error('Ugyldig svar');return {choice:v.choice,confidence:v.confidence,reason:limited(v.reason),at:limited(v.at,40)}};
  if(x.prediction!==null&&x.prediction!==undefined)a.prediction=choice(x.prediction,m.prediction);
  if(x.cases&&typeof x.cases==='object'&&!Array.isArray(x.cases))for(const k of Object.keys(x.cases)){
    if(!/^[0-2]$/.test(k))throw Error('Ugyldig lab-case');
    const n=x.cases[k];if(!n||!validInt(n.choice,0,m.lab.options.length-1))throw Error('Ugyldig lab-svar');
    a.cases[k]={choice:n.choice,at:limited(n.at,40)};
  }
  if(x.transfer!==null&&x.transfer!==undefined)a.transfer=choice(x.transfer,m.transfer);
  a.artifact=limited(x.artifact,12000);a.self=['repeat','explain','transfer'].includes(x.self)?x.self:'';
  a.postConfidence=validInt(x.postConfidence,50,100)?x.postConfidence:75;
  a.disconfirmer=limited(x.disconfirmer);a.loggedAt=typeof x.loggedAt==='string'&&Number.isFinite(Date.parse(x.loggedAt))?x.loggedAt:null;
  a.review=limited(x.review);a.reviewDue=typeof x.reviewDue==='string'&&Number.isFinite(Date.parse(x.reviewDue))?x.reviewDue:null;
  a.caseIndex=validInt(x.caseIndex,0,2)?x.caseIndex:0;
  if((Object.keys(a.cases).length||a.transfer||a.loggedAt)&&!a.prediction)throw Error('Logg mangler prediksjon');
  if(a.transfer&&!Object.keys(a.cases).length)throw Error('Logg mangler labforsøk');
  if(a.loggedAt&&(!a.artifact.trim()||!a.self||!Object.keys(a.cases).length||!a.disconfirmer.trim()))throw Error('Ufullstendig logg');
  return a;
}
function validateState(raw){
  if(!raw||raw.schema!==SCHEMA||raw.version!=='0.1.0')throw Error('Dette er ikke en logg for Mission Transition v0.1');
  if(!raw.records||typeof raw.records!=='object'||Array.isArray(raw.records)||!Array.isArray(raw.history)||raw.history.length>120)throw Error('Ugyldig loggformat');
  const st=defaultState();st.gear=['low','normal','high'].includes(raw.gear)?raw.gear:'normal';st.active=validInt(raw.active,0,MODULES.length-1)?raw.active:0;
  for(const id of Object.keys(raw.records)){const m=MODULES.find(q=>q.id===id);if(!m)throw Error('Ukjent mission-ID');st.records[id]=validAttempt(m,raw.records[id]);}
  st.history=raw.history.map(h=>{const m=MODULES.find(q=>q.id===h?.id);if(!m)throw Error('Ukjent historikk-ID');return {id:m.id,closedAt:limited(h.closedAt,40),attempt:validAttempt(m,h.attempt)}});
  return st;
}
try{const saved=localStorage.getItem(KEY);if(saved){try{state=validateState(JSON.parse(saved));}catch(e){storageBlocked=true;storageAvailable=false;}}}catch(e){storageAvailable=false;}
const status=(msg)=>{$('storageMsg').textContent=msg;};
function save(override=false){
  clearTimeout(saveTimer);saveTimer=null;
  if(storageBlocked&&!override){status('Eksisterende logg kunne ikke leses og blir ikke overskrevet. Eksporter nye forsøk eller importer/nullstill eksplisitt.');return false;}
  try{localStorage.setItem(KEY,JSON.stringify(state));storageAvailable=true;storageBlocked=false;status('Logg lagret i denne nettleseren.');return true;}
  catch(e){storageAvailable=false;status('Lokal lagring utilgjengelig. Bruk Eksport for å bevare arbeidet.');return false;}
}
function getRec(){const m=MODULES[state.active];return state.records[m.id]??(state.records[m.id]=newMission());}
function labCount(r){return Object.keys(r.cases).length}
function labCorrect(m,r){return Object.entries(r.cases).filter(([i,a])=>a.choice===m.lab.cases[Number(i)].correct).length}
function passed(m,r){return !!(r?.loggedAt&&r.transfer&&r.transfer.choice===m.transfer.correct&&labCorrect(m,r)>=2&&r.artifact.trim()&&r.disconfirmer.trim())}
function priorComplete(m){const r=state.records[m.id];return !!r?.loggedAt||state.history.some(h=>h.id===m.id&&h.attempt.loggedAt)}
function priorPassed(m){return passed(m,state.records[m.id])||state.history.some(h=>h.id===m.id&&passed(m,h.attempt))}
function refreshChrome(){
  simulationProgress();
  document.body.classList.toggle('low',state.gear==='low');
  document.querySelectorAll('[data-gear]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.gear===state.gear)));
  const count=MODULES.filter(priorComplete).length, tests=MODULES.filter(priorPassed).length;
  $('progressLabel').textContent=count+' av '+MODULES.length+' økter loggført';
  $('reviewLabel').textContent=tests+' selvtester bestått';
  $('progressTrack').setAttribute('aria-valuenow',count);$('progressFill').style.width=(count/MODULES.length*100)+'%';
  $('modeHint').textContent=state.gear==='low'?'Kort: én gjetning, én øvelse og en kort forklaring. Resten kan vente.':state.gear==='high'?'Fordypning: prøv alle tre øvelsene, et nytt eksempel og forklar hva som kan vise at du tar feil.':'Vanlig: gjør minst to øvelser, prøv et nytt eksempel og forklar med egne ord.';
  let html='';
  PHASES.forEach((p,i)=>{html+='<div class="phase">'+esc(p.label)+'</div>';MODULES.forEach((m,j)=>{if(m.phase!==i)return;html+='<button class="mission-nav" data-mission="'+j+'" '+(state.active===j&&!inLedger?'aria-current="step"':'')+'><span class="id">'+esc(m.id.slice(2))+'</span><span>'+esc(m.title)+'</span><span class="nav-check">'+(priorPassed(m)?'✓':priorComplete(m)?'•':'')+'</span></button>';});});
  $('missionNav').innerHTML=html;$('missionSelect').innerHTML=MODULES.map((m,i)=>'<option value="'+i+'" '+(i===state.active?'selected':'')+'>'+esc(m.id+' · '+m.title)+(priorComplete(m)?' · loggført':'')+'</option>').join('');
  document.querySelectorAll('[data-mission]').forEach(b=>b.onclick=()=>openMission(Number(b.dataset.mission)));
}
function openMission(n){if(!validInt(n,0,MODULES.length-1))return;state.active=n;inLedger=false;save();render();$('missionContent').scrollIntoView({block:'start',behavior:'auto'});$('missionContent').focus({preventScroll:true});}
function optionHTML(q,name,sel=null,disabled=false){return '<div class="options">'+q.options.map((o,i)=>'<label class="choice"><input type="radio" name="'+name+'" value="'+i+'" '+(sel===i?'checked ':'')+(disabled?'disabled':'')+'><span>'+esc(o)+'</span></label>').join('')+'</div>';}
function feedback(q,answer,id=''){const right=answer===q.correct;return '<div '+(id?'id="'+id+'" ':'')+'tabindex="-1" class="feedback '+(right?'':'wrong')+'"><p><strong>'+ (right?'Treff.':'Se forskjellen.')+'</strong> Riktig vurdering: '+esc(q.options[q.correct])+'</p><p>'+esc(q.reason)+'</p></div>'}
function confidence(field,val=75,locked=false){return '<label for="'+field+'">Hvor sikker er du? (50–100 %)</label><input id="'+field+'" type="number" min="50" max="100" step="5" value="'+val+'" '+(locked?'disabled':'')+'>'}
function stageBar(stage){return '<div class="stagebar" aria-label="Læringstrinn">'+['Gjett','Prøv','Bruk','Forklar'].map((s,i)=>'<span class="stage '+(i===stage?'active':i<stage?'done':'')+'">'+esc(s)+'</span>').join('')+'</div>'}
function getChoice(name){const x=document.querySelector('input[name="'+name+'"]:checked');return x?Number(x.value):null}
function getConfidence(id){const a=$(id);return a&&a.value.trim()!==''?Number(a.value):NaN}
function focusAt(id){const el=$(id);if(el){el.focus({preventScroll:true});el.scrollIntoView({block:'nearest',behavior:'auto'});}}
function err(id,msg){const n=$(id);if(n)n.textContent=msg}
function render(){
  refreshChrome();if(inLedger){renderLedger();return;}
  const m=MODULES[state.active],r=getRec(),low=state.gear==='low',required=state.gear==='high'?3:state.gear==='normal'?2:1,lc=labCount(r);
  let stage=!r.prediction?0:lc<required?1:!r.transfer?2:3;
  const hasLog=!!r.loggedAt, readyTransfer=!!r.prediction&&lc>=required;
  $('missionContent').innerHTML='<div class="mission-head"><div><div class="eyebrow">'+esc(PHASES[m.phase].label+' / Økt '+(state.active+1)+' av '+MODULES.length)+'</div><h2>'+esc(m.title)+'</h2><p class="goal">'+esc(m.goal)+'</p></div><span class="tag">'+(hasLog?'Loggført':'Åpen økt')+'</span></div>'+stageBar(stage)+(low?'':'<p class="small">'+esc(m.why)+'</p>')+
    (r.prediction?'<details '+(lc===0?'open':'')+'><summary id="mt-prediction-result" tabindex="-1">Ditt første svar · '+(r.prediction.choice===m.prediction.correct?'Riktig':'Ikke helt')+'</summary><p>Du valgte: '+esc(m.prediction.options[r.prediction.choice])+'</p><p class="small">Din opprinnelige sikkerhet: '+r.prediction.confidence+' %</p>'+feedback(m.prediction,r.prediction.choice)+'</details>':'<section class="card"><h3>Hva tror du?</h3><div class="scenario"><p>'+esc(m.prediction.scenario)+'</p></div><fieldset><legend>'+esc(m.prediction.question)+'</legend>'+optionHTML(m.prediction,'predict',r.prediction?.choice??null,!!r.prediction)+'</fieldset>'+(r.prediction?'<p class="small">Din opprinnelige sikkerhet: '+r.prediction.confidence+' %'+(r.prediction.reason?' · '+esc(r.prediction.reason):'')+'</p><p class="small">Din opprinnelige sikkerhet: '+r.prediction.confidence+' %</p>'+feedback(m.prediction,r.prediction.choice):'<div class="field-row"><div class="field">'+confidence('preConfidence')+'</div><div class="field"><label for="preReason">Hvorfor? (valgfritt)</label><textarea id="preReason" maxlength="4000" placeholder="Din første forklaring"></textarea></div></div><div id="predictError" class="error" role="alert"></div><button id="lockPrediction" class="primary">Sjekk svaret og fortsett</button>')+'</section>')+
    (r.prediction?'<section class="card"><h3 id="mt-model" tabindex="-1">Dette er poenget</h3><p>'+esc(m.short)+'</p><details '+(state.gear==='high'?'open':'')+'><summary>Vil du forstå mer?</summary><p>'+esc(m.concept)+'</p><div class="terms">'+m.terms.map(t=>'<div class="term"><strong>'+esc(t[0])+'</strong><span>'+esc(t[1])+'</span></div>').join('')+'</div><p class="micro">'+esc(m.link)+'</p></details></section>'+(LEARNING_UI?'<section id="mle-simulation" aria-label="Simuleringslab"></section>':'')+labHTML(m,r,required,low)+(readyTransfer?transferHTML(m,r):'<p class="small">Gjør '+(required-lc)+' '+(required-lc===1?'øvelse til':'øvelser til')+' for å prøve en ny situasjon.</p>')+((lc>=1)?artifactHTML(m,r,readyTransfer,low):''):'')+
    '<div class="nav-footer"><button id="prevMission" class="ghost" '+(state.active===0?'disabled':'')+'>← Forrige</button><button id="nextMission" class="ghost" '+(state.active===MODULES.length-1?'disabled':'')+'>Neste økt →</button></div><div class="actions"><button id="restartMission" class="ghost">Prøv økten på nytt</button><span class="small">Tidligere forsøk kan beholdes i historikken.</span></div>';
  wireMission(m,r,required);
  if(LEARNING_UI&&r.prediction)LEARNING_UI.mount($('mle-simulation'),m.id,state.gear,simulationProgress);
}
function labHTML(m,r,required,low){
  const idx=r.caseIndex,c=m.lab.cases[idx],ans=r.cases[idx];
  return '<section class="card"><h3>Prøv selv · '+labCount(r)+' av 3 prøvd</h3><p class="small">'+(low?'Velg et eksempel og svar.':'Prøv to eller tre ulike situasjoner. Hva endrer svaret?')+' Eksemplene er oppdiktede.</p><div class="case-tabs" role="group" aria-label="Labvariant">'+m.lab.cases.map((x,i)=>'<button data-case="'+i+'" aria-pressed="'+(i===idx)+'">'+esc(x.name)+(r.cases[i]?' · ✓':'')+'</button>').join('')+'</div><div class="scenario"><p>'+esc(c.facts)+'</p></div><fieldset><legend>'+esc(m.lab.question)+'</legend>'+optionHTML(m.lab,'labChoice',ans?.choice??null,!!ans)+'</fieldset>'+(ans?feedback({...c,options:m.lab.options},ans.choice,'mt-lab-feedback'):'<div id="labError" class="error" role="alert"></div><button id="runLab" class="primary">Sjekk svaret</button>')+'<p class="micro" style="margin-top:12px">Resultatet følger av den avgrensede regelen i treningscaset. Ingen modell, verktøy eller ekte system kjører.</p></section>'
}
function transferHTML(m,r){return '<section class="card"><h3>Prøv i en ny situasjon</h3><div class="scenario"><p>'+esc(m.transfer.scenario)+'</p></div><fieldset><legend>'+esc(m.transfer.question)+'</legend>'+optionHTML(m.transfer,'transferChoice',r.transfer?.choice??null,!!r.transfer)+'</fieldset>'+(r.transfer?'<p class="small">Sikkerhet før fasit: '+r.transfer.confidence+' %'+(r.transfer.reason?' · '+esc(r.transfer.reason):'')+'</p>'+feedback(m.transfer,r.transfer.choice,'mt-transfer-feedback'):'<div class="field-row"><div class="field">'+confidence('transferConfidence')+'</div><div class="field"><label for="transferReason">Forklar mekanismen (valgfritt)</label><textarea id="transferReason" maxlength="4000"></textarea></div></div><div id="transferError" class="error" role="alert"></div><button id="checkTransfer" class="primary">Sjekk mitt svar</button>')+'</section>'}
function artifactHTML(m,r,ready,low){
  const after=r.loggedAt?'Oppdater læringsnotat':'Lagre læringsnotatet';
  const msg=r.loggedAt?'Loggført '+new Date(r.loggedAt).toLocaleDateString('nb-NO')+' · '+(passed(m,r)?'Selvtest bestått (ikke uavhengig kompetansevurdering).':'Øving loggført; full selvtest ikke bestått/utført.'):'Logg kan lagres også om du trenger en ny runde.';
  return '<section class="card"><h3>Forklar med egne ord</h3><p>'+esc(low?m.low:m.artifact)+'</p><div class="notice small">Bruk kun syntetiske, ikke-sensitive eksempler. Dette feltet lagres lokalt og kan inngå i en manuell eksport.</div><div class="field"><label for="artifact">Min forklaring</label><textarea id="artifact" maxlength="12000" placeholder="Forklar med egne ord.">'+esc(r.artifact)+'</textarea></div><div class="field"><label for="disconfirmer">Hva kunne vist at du tok feil?</label><textarea id="disconfirmer" maxlength="4000" placeholder="For eksempel: en pålitelig kilde viser noe annet.">'+esc(r.disconfirmer)+'</textarea></div><div class="field-row"><div class="field"><label for="selfReview">Egenvurdering</label><select id="selfReview"><option value="">Velg</option>'+[['repeat','Trenger ny runde'],['explain','Kan forklare mekanismen'],['transfer','Kan bruke i et nytt tilfelle']].map(x=>'<option value="'+x[0]+'" '+(r.self===x[0]?'selected':'')+'>'+x[1]+'</option>').join('')+'</select></div><div class="field">'+confidence('postConfidence',r.postConfidence)+'</div></div><details '+(low?'':'open')+'><summary>Vurderingsgrunnlag</summary><p>'+esc(m.review)+'</p><p class="small">Rekonstruksjon, mekanisme, diskriminering, overføring og kalibrering vurderes separat av deg eller en menneskelig veileder. Kursmotoren måler kun faste svar og registrerer egenforklaring.</p></details><div id="logError" class="error" role="alert"></div><div class="actions"><button class="primary" id="logAttempt">'+after+'</button><span class="small" id="logStatus" tabindex="-1">'+esc(msg)+'</span></div>'+(r.reviewDue?'<p class="small" id="reviewDueText">Foreslått repetisjon: '+esc(new Date(r.reviewDue).toLocaleDateString('nb-NO'))+' (fleksibelt)</p>':'')+'</section>';
}
function wireMission(m,r,required){
  const bind=(id,fn)=>{const b=$(id);if(b)b.onclick=fn};
  bind('prevMission',()=>openMission(state.active-1));bind('nextMission',()=>openMission(state.active+1));
  bind('lockPrediction',()=>{const n=getChoice('predict'),c=getConfidence('preConfidence');if(n===null||!validInt(c,50,100)){err('predictError','Velg et svar og sikkerhet mellom 50 og 100.');return}r.prediction={choice:n,confidence:c,reason:limited($('preReason').value),at:now()};if(state.gear==='low')r.caseIndex=1;save();render();focusAt('mt-prediction-result');});
  document.querySelectorAll('[data-case]').forEach(b=>b.onclick=()=>{r.caseIndex=Number(b.dataset.case);save();render();document.querySelector('[data-case="'+r.caseIndex+'"]')?.focus();});
  bind('runLab',()=>{const n=getChoice('labChoice');if(n===null){err('labError','Velg et svar først.');return}r.cases[r.caseIndex]={choice:n,at:now()};save();render();focusAt('mt-lab-feedback');});
  bind('checkTransfer',()=>{const n=getChoice('transferChoice'),c=getConfidence('transferConfidence');if(n===null||!validInt(c,50,100)){err('transferError','Velg et svar og sikkerhet mellom 50 og 100.');return}r.transfer={choice:n,confidence:c,reason:limited($('transferReason').value),at:now()};save();render();focusAt('mt-transfer-feedback');});
  const fields=[['artifact','artifact'],['disconfirmer','disconfirmer'],['selfReview','self'],['postConfidence','postConfidence']];
  for(const [id,key] of fields){const a=$(id);if(a)a.addEventListener('input',()=>{const v=key==='postConfidence'?getConfidence(id):a.value;if(key==='postConfidence'&&!validInt(v,50,100))return;if(r[key]===v)return;
    if(r.loggedAt){if(state.history.length>=120){a.value=r[key];err('logError','Historikkgrense nådd. Eksporter og start med en ny logg.');return;}state.history.push({id:m.id,closedAt:now(),attempt:JSON.parse(JSON.stringify(r))});r.loggedAt=null;r.reviewDue=null;$('logStatus').textContent='Endret utkast. Forrige logg er arkivert; loggfør på nytt.';$('logAttempt').textContent='Lagre læringsnotatet';if($('reviewDueText'))$('reviewDueText').remove();refreshChrome();}
    r[key]=v;clearTimeout(saveTimer);saveTimer=setTimeout(()=>{saveTimer=null;save();},150);});}
  bind('logAttempt',()=>{const conf=getConfidence('postConfidence');if(!r.artifact.trim()||!r.disconfirmer.trim()||!r.self||!validInt(conf,50,100)){err('logError','Fyll inn forklaring, hva som kan vise at du tok feil, egenvurdering og sikkerhet.');return}
    r.postConfidence=conf;r.loggedAt=now();const days=r.self==='repeat'?1:r.self==='explain'?4:14;r.reviewDue=new Date(Date.now()+days*86400000).toISOString();save();render();focusAt('logStatus');});
  bind('restartMission',()=>{if(r.prediction||r.artifact||r.loggedAt){if(!confirm('Start et nytt forsøk? Dette forsøket beholdes i historikken.'))return;if(state.history.length>=120){alert('Historikkgrense nådd. Eksporter loggen før du renser den.');return;}state.history.push({id:m.id,closedAt:now(),attempt:JSON.parse(JSON.stringify(r))});}state.records[m.id]=newMission();save();render();});
}
function renderLedger(){
  let logged=MODULES.filter(priorComplete).length,pass=MODULES.filter(priorPassed).length;
  $('missionContent').innerHTML='<div class="eyebrow">Din progresjon</div><h2>Læringslogg</h2><p class="goal">Loggførte forsøk: '+logged+' · Beståtte selvtester: '+pass+'. Dette er egenregistrert dokumentasjon, ikke sertifisering. En fast selvtest kan være riktig ved gjetting; be en veileder sjekke forklaringen og overføring uavhengig.</p><div class="card"><h3>Mission-status</h3><div class="ledger-cards">'+MODULES.map((m,i)=>{const r=state.records[m.id];return '<div class="ledger-item"><div><strong>'+esc(m.id+' '+m.title)+'</strong><br><span>'+ (priorPassed(m)?'Selvtest bestått':priorComplete(m)?'Forsøk loggført':r?.prediction?'Påbegynt':'Ikke påbegynt')+(LEARNING_UI?' · '+LEARNING.outcomes(m.id,LEARNING_UI.snapshot()).unique+' scenarioer':'')+(r?.reviewDue?' · Repetisjon '+esc(new Date(r.reviewDue).toLocaleDateString('nb-NO')):'')+'</span></div><button data-review-mission="'+i+'">Åpne</button></div>'}).join('')+'</div></div><div class="card"><h3>Veileder: fem kriterier</h3><ol><li>Kan eleven gjenskape modellen uten å se teksten?</li><li>Kan eleven forklare hvorfor mekanismen fungerer?</li><li>Kan eleven skille når den gjelder og ikke gjelder?</li><li>Kan eleven bruke den i et nytt, ukjent tilfelle?</li><li>Justeres sikkerhet når kontrollbevis endres?</li></ol><p class="small">Gå videre når rekonstruksjon og mekanisme er pålitelige, minst én av diskriminering/overføring er pålitelig, og eventuell betydelig overkonfidens er korrigert. Registrer veilederens vurdering separat fra denne loggen.</p></div><div class="card"><h3>Portabel historikk</h3><p>'+state.history.length+' tidligere forsøk arkivert. Manuell eksport inneholder svar, forklaringer, simuleringer og egenvurdering. Du velger selv om du deler filen.</p><div class="actions"><button id="ledgerExport" class="primary">Last ned JSON</button><button id="clearLog" class="ghost">Nullstill lokal logg</button></div></div><button id="resume" class="primary">Tilbake til mission</button>';
  document.querySelectorAll('[data-review-mission]').forEach(b=>b.onclick=()=>openMission(Number(b.dataset.reviewMission)));
  $('ledgerExport').onclick=download;$('resume').onclick=()=>{inLedger=false;render();};$('clearLog').onclick=()=>{if(confirm('Nullstill all lokal fremdrift, simuleringer og historikk? Eksporter først hvis du vil beholde kopien.')){clearTimeout(saveTimer);state=defaultState();if(LEARNING_UI)LEARNING_UI.reset();inLedger=true;const saved=save(true);render();if(!saved||LEARNING_UI?.message())status('Nullstilt i denne økten, men ikke bekreftet lagret i nettleseren.');}};
}
function download(){
  const blob=new Blob([JSON.stringify({...state,...(LEARNING_UI?{mimirLearning:LEARNING_UI.snapshot()}:{}),exportedAt:now()},null,2)],{type:'application/json'}),u=URL.createObjectURL(blob),a=document.createElement('a');a.href=u;a.download='Mission_Transition_Log_'+new Date().toISOString().slice(0,10)+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),1000);status('Eksport klargjort. Filen inneholder din lokale læringslogg og eventuelle simuleringer.');
}
$('missionSelect').onchange=e=>openMission(Number(e.target.value));
document.querySelectorAll('[data-gear]').forEach(b=>b.onclick=()=>{state.gear=b.dataset.gear;save();render();});
$('ledgerBtn').onclick=()=>{inLedger=!inLedger;render();$('missionContent').scrollIntoView({block:'start'});};
$('exportBtn').onclick=download;$('importBtn').onclick=()=>$('importFile').click();
$('importFile').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{if(f.size>32*1024*1024)throw Error('Filen er større enn 32 MB');const raw=JSON.parse(await f.text());const incoming=validateState(raw);const incomingSimulation=LEARNING_UI&&Object.prototype.hasOwnProperty.call(raw,'mimirLearning')?LEARNING.validateState(raw.mimirLearning):null;if(!confirm(incomingSimulation?'Importer læringsloggen og simuleringene, og erstatt lokale data? Eksporter først.':'Importer læringsloggen? Eksisterende simuleringer beholdes dersom filen er fra v0.1.'))return;clearTimeout(saveTimer);if(incomingSimulation)LEARNING_UI.replace(incomingSimulation);state=incoming;inLedger=false;const saved=save(true);render();status(saved&&!LEARNING_UI?.message()?'Lokal logg importert.':'Logg importert for denne økten. Lagring ikke bekreftet; eksporter før du lukker.');}catch(ex){status('Import avvist: '+String(ex.message).slice(0,180));}finally{e.target.value='';}};
render();if(storageBlocked)status('Eksisterende logg kunne ikke leses og blir ikke overskrevet. Eksporter nye forsøk eller importer/nullstill eksplisitt.');else if(!storageAvailable)status('Lokal lagring er utilgjengelig. Bruk Eksport.');

if(typeof window!=='undefined')window.addEventListener('pagehide',()=>{if(saveTimer){clearTimeout(saveTimer);saveTimer=null;save();}});
