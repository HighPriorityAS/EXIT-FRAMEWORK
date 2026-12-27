/* Generic Mímir Learning Engine UI adapter. Only local synthetic state is rendered. */
(function(root){
'use strict';
const esc=s=>String(s??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
function makeController(engine,storage){
  const key='mimir-learning-engine:v1:'+engine.programId, drafts=new Map();
  let state=engine.fresh(), blocked=false, message='';
  try { const saved=storage.getItem(key); if(saved)state=engine.validateState(JSON.parse(saved)); }
  catch { blocked=true;message='Eksisterende simuleringslogg kunne ikke leses. Nye forsøk beholdes midlertidig; lagre en eksport før du erstatter eller nullstiller loggen.'; }
  function persist(override=false){
    if(blocked&&!override)return false;
    try{storage.setItem(key,JSON.stringify(state));blocked=false;message='';return true;}
    catch{message='Simuleringsloggen kan ikke lagres i nettleseren. Eksporter før du lukker siden.';return false;}
  }
  function replace(next){state=engine.validateState(next);drafts.clear();persist(true);}
  function snapshot(){return engine.validateState(state);}
  function record(id,inputs,prediction,confidence){
    state=engine.record(state,id,inputs,prediction,confidence);persist();
    return engine.outcomes(id,state);
  }
  function progress(){return engine.ids().filter(id=>engine.outcomes(id,state).total>0).length;}
  function mount(container,id,gear,onRecord=()=>{}){
    if(!container)return;
    const spec=engine.spec(id),stats=engine.outcomes(id,state);
    if(!drafts.has(id))drafts.set(id,{inputs:stats.last?.inputs??engine.defaults(id),prediction:null,confidence:70,show:!!stats.last});
    let d=drafts.get(id),error='';
    function changed(a,b){return spec.inputs.filter(i=>a[i.id]!==b[i.id]).map(i=>i.label+': '+i.options.find(o=>o.value===a[i.id]).label+' → '+i.options.find(o=>o.value===b[i.id]).label);}
    function showResult(s){
      if(!d.show||!s.last)return '';
      const a=s.last, res=engine.evaluate(id,a.inputs),correct=a.prediction===a.outcome;
      const prev=s.previous;
      const difference=prev?changed(prev.inputs,a.inputs):[];
      const recommendation=engine.suggest(id,state,gear);
      const maximum=Math.max(1,...res.metrics.map(x=>Math.abs(x.value)));
      return '<div id="mle-result" class="mle-result '+(correct?'':'mle-mismatch')+'" tabindex="-1" role="region" aria-label="Resultat">'+
      '<div class="mle-result-top"><span class="mle-signal">'+(correct?'Treff':'Ny informasjon')+'</span><span class="small">Forutsagt: '+esc(engine.label(id,a.prediction))+' · '+a.confidence+' % sikker</span></div>'+
      '<h4>'+esc(engine.label(id,a.outcome))+'</h4><p>'+esc(res.observation)+'</p><p>'+esc(res.explanation)+'</p>'+
      (res.metrics.length?'<div class="mle-metrics">'+res.metrics.map(x=>'<div><div><span>'+esc(x.label)+'</span><strong>'+esc(x.value)+' '+esc(x.unit)+'</strong></div><span aria-hidden="true" class="mle-meter"><i style="width:'+Math.min(100,Math.abs(x.value)/maximum*100)+'%"></i></span></div>').join('')+'</div>':'')+
      (prev?'<details><summary>Sammenlign med forrige forsøk</summary><p>Forrige utfall: '+esc(engine.label(id,prev.outcome))+'</p><ul>'+(difference.length?difference.map(x=>'<li>'+esc(x)+'</li>').join(''):'<li>Samme betingelser. Gjentakelse teller ikke som et nytt scenario.</li>')+'</ul></details>':'')+'</div>'+
      '<div class="mle-advice"><h4>'+esc(recommendation.title)+'</h4><p>'+esc(recommendation.message)+'</p>'+
      (recommendation.next?'<button class="ghost" id="mle-next">Prøv én endring: '+esc(recommendation.next.label)+'</button>':'')+'</div>';
    }
    function render(focus){
      const s=engine.outcomes(id,state);
      container.className='card mle-lab';
      container.innerHTML='<div class="mle-lab-heading"><div><p class="eyebrow">Interaktiv simulering</p><h3>'+esc(spec.title)+'</h3></div><span class="mle-count">'+s.unique+' ulike scenarioer</span></div><p>'+esc(spec.scenario)+'</p><p class="small">Velg betingelser. Forutsi. Kjør. Endre én ting og sammenlign. Ingen ekte AI eller eksterne handlinger.</p>'+
      '<div class="mle-controls">'+spec.inputs.map(i=>'<div class="field"><label for="mle-input-'+esc(i.id)+'">'+esc(i.label)+'</label><select data-mle-input="'+esc(i.id)+'" id="mle-input-'+esc(i.id)+'">'+i.options.map(o=>'<option value="'+esc(o.value)+'" '+(d.inputs[i.id]===o.value?'selected':'')+'>'+esc(o.label)+'</option>').join('')+'</select></div>').join('')+'</div>'+
      '<div class="mle-flow" aria-hidden="true"><span>Betingelser</span><i>→</i><span>Kontrollregel</span><i>→</i><span>Resultat</span></div>'+
      '<div class="mle-predict"><div class="field"><label for="mle-prediction">'+esc(spec.question)+'</label><select id="mle-prediction"><option value="">Velg hva du tror</option>'+spec.outcomes.map(o=>'<option value="'+esc(o.id)+'" '+(d.prediction===o.id?'selected':'')+'>'+esc(o.label)+'</option>').join('')+'</select></div><div class="field"><label for="mle-confidence">Sikkerhet</label><select id="mle-confidence">'+[50,60,70,80,90,100].map(c=>'<option value="'+c+'" '+(d.confidence===c?'selected':'')+'>'+c+' %</option>').join('')+'</select></div></div><p role="alert" class="error" id="mle-error">'+esc(error)+'</p><button class="primary" id="mle-run">Kjør simulering</button>'+
      showResult(s)+(message?'<p class="small" role="status">'+esc(message)+'</p>':'')+
      '<p class="micro mle-foot">Øvingssignal: '+s.correct+' riktige prediksjoner på '+s.unique+' ulike scenarioer (siste svar per scenario). Dette er ikke en uavhengig kompetansevurdering.</p>';
      const qs=x=>container.querySelector(x);
      container.querySelectorAll('[data-mle-input]').forEach(el=>el.onchange=()=>{d.inputs={...d.inputs,[el.dataset.mleInput]:el.value};d.prediction=null;d.show=false;error='';render(el.id);});
      qs('#mle-prediction').onchange=e=>{d.prediction=e.target.value||null;error='';qs('#mle-error').textContent='';};
      qs('#mle-confidence').onchange=e=>{d.confidence=Number(e.target.value);};
      qs('#mle-run').onclick=()=>{
        if(!d.prediction){error='Velg først hva du tror vil skje.';qs('#mle-error').textContent=error;qs('#mle-prediction').focus();return;}
        try{record(id,d.inputs,d.prediction,d.confidence);d.show=true;error='';onRecord();render('mle-result');}
        catch(e){error=String(e.message).slice(0,200);qs('#mle-error').textContent=error;}
      };
      if(qs('#mle-next'))qs('#mle-next').onclick=()=>{
        const next=engine.suggest(id,state,gear).next;
        if(next){d.inputs=next.inputs;d.prediction=null;d.show=false;error='';render('mle-prediction');}
      };
      if(focus){const el=qs('#'+focus);if(el){el.focus({preventScroll:true});if(focus==='mle-result')el.scrollIntoView({block:'nearest',behavior:'auto'});}}
    }
    render();
  }
  return Object.freeze({snapshot,replace,reset:()=>replace(engine.fresh()),record,progress,mount,message:()=>message});
}
const api={makeController};if(typeof module==='object'&&module.exports)module.exports=api;else root.MimirLearningUI=api;
})(typeof globalThis!=='undefined'?globalThis:this);
