/* Mímir Learning Engine RC1 — deterministic, provider-neutral and local-first. */
(function (root, factory) {
  const api=factory();
  if(typeof module==='object' && module.exports) module.exports=api;
  else root.MimirLearningEngine=api;
})(typeof globalThis!=='undefined'?globalThis:this,function(){
  'use strict';
  const SCHEMA='mimir.learning.simulations.v1', MAX=48, own=(o,k)=>Object.prototype.hasOwnProperty.call(o,k);
  const clone=o=>JSON.parse(JSON.stringify(o));
  const invariant=(c,m)=>{if(!c)throw new Error(m);};
  const obj=o=>!!o&&typeof o==='object'&&!Array.isArray(o);
  const identifier=x=>typeof x==='string'&&/^[A-Za-z][A-Za-z0-9_-]{0,39}$/.test(x)&&!['constructor','prototype','__proto__'].includes(x);
  const nonempty=s=>typeof s==='string'&&s.trim().length>0&&s.length<=3000;
  function combinations(inputs){
    return inputs.reduce((acc,i)=>acc.flatMap(v=>i.options.map(o=>({...v,[i.id]:o.value}))),[{}]);
  }
  function checkInputs(m,v){
    invariant(obj(v)&&Object.keys(v).length===m.inputs.length,'Ugyldig scenario');
    const out={};
    for(const i of m.inputs){invariant(own(v,i.id)&&i.options.some(o=>o.value===v[i.id]),'Ugyldig scenariovalg');out[i.id]=v[i.id];}
    return out;
  }
  function matches(rule,inputs){return Object.entries(rule.when).every(([k,vals])=>vals.includes(inputs[k]));}
  function result(m,values){const inputs=checkInputs(m,values),rule=m.rules.find(r=>matches(r,inputs));invariant(rule,'Ingen simuleringsregel');return {outcome:rule.outcome,explanation:rule.explanation,observation:rule.observation,metrics:rule.metrics??[],inputs};}
  function validateProgram(raw){
    invariant(obj(raw)&&raw.schema==='mimir.learning.program.v1'&&identifier(raw.id)&&nonempty(raw.title),'Ugyldig program');
    invariant(Array.isArray(raw.simulations)&&raw.simulations.length>0&&raw.simulations.length<=100,'Ugyldig antall simuleringer');
    const ids=new Set();
    for(const m of raw.simulations){
      invariant(identifier(m.id)&&!ids.has(m.id)&&nonempty(m.title)&&nonempty(m.scenario)&&nonempty(m.question),'Ugyldig simulering');ids.add(m.id);
      invariant(Array.isArray(m.inputs)&&m.inputs.length>=1&&m.inputs.length<=5,'Ugyldige kontrollvalg');
      const keys=new Set();
      for(const i of m.inputs){
        invariant(identifier(i.id)&&!keys.has(i.id)&&nonempty(i.label)&&Array.isArray(i.options)&&i.options.length>=2&&i.options.length<=5,'Ugyldig kontroll');keys.add(i.id);
        const vals=new Set();
        for(const o of i.options){invariant(identifier(o.value)&&!vals.has(o.value)&&nonempty(o.label),'Ugyldig kontrollverdi');vals.add(o.value);}
        invariant(vals.has(i.default),'Manglende standardvalg');
      }
      invariant(Array.isArray(m.outcomes)&&m.outcomes.length>=2&&m.outcomes.length<=8,'Ugyldige utfall');
      const outs=new Set();
      for(const o of m.outcomes){invariant(identifier(o.id)&&!outs.has(o.id)&&nonempty(o.label),'Ugyldig utfall');outs.add(o.id);}
      invariant(Array.isArray(m.rules)&&m.rules.length>=2&&m.rules.length<=100,'Ugyldige regler');
      for(const r of m.rules){
        invariant(obj(r.when)&&outs.has(r.outcome)&&nonempty(r.explanation)&&nonempty(r.observation),'Ugyldig regel');
        for(const [k,v] of Object.entries(r.when)){const i=m.inputs.find(i=>i.id===k);invariant(i&&Array.isArray(v)&&v.length&&v.every(x=>i.options.some(o=>o.value===x)),'Ugyldig regelvilkår');}
        invariant(!r.metrics||(Array.isArray(r.metrics)&&r.metrics.length<=6&&r.metrics.every(x=>nonempty(x.label)&&Number.isFinite(x.value)&&Math.abs(x.value)<=1e6&&nonempty(x.unit))),'Ugyldige målinger');
      }
      invariant(Object.keys(m.rules.at(-1).when).length===0,'Siste regel må dekke resten');
      invariant(m.rules.slice(0,-1).every(r=>Object.keys(r.when).length>0),'Reserveløsning må være sist');
      const combos=combinations(m.inputs);invariant(combos.length<=1024,'For stor simulering');
      const reachable=new Set(combos.map(v=>result(m,v).outcome));
      invariant(reachable.size===outs.size,'Noen utfall kan ikke nås');
      const rules=new Set(combos.map(v=>m.rules.findIndex(r=>matches(r,v))));
      invariant(rules.size===m.rules.length,'En regel er utilgjengelig');
    }
    return clone(raw);
  }
  function create(program){
    const p=validateProgram(program),byId=new Map(p.simulations.map(m=>[m.id,m]));
    const get=id=>{invariant(byId.has(id),'Ukjent simulering');return byId.get(id);};
    const fresh=()=>({schema:SCHEMA,programId:p.id,version:1,attempts:{}});
    const fingerprint=(id,values)=>JSON.stringify(checkInputs(get(id),values));
    const label=(id,outcome)=>{const o=get(id).outcomes.find(x=>x.id===outcome);invariant(o,'Ukjent utfall');return o.label;};
    function attempt(id,raw){
      const m=get(id);invariant(obj(raw),'Ugyldig forsøk');
      const inputs=checkInputs(m,raw.inputs);
      invariant(m.outcomes.some(o=>o.id===raw.prediction),'Mangler gyldig prediksjon');
      invariant([50,60,70,80,90,100].includes(raw.confidence),'Ugyldig sikkerhet');
      const outcome=result(m,inputs).outcome;
      invariant(typeof raw.at==='string'&&raw.at.length<=40&&Number.isFinite(Date.parse(raw.at)),'Ugyldig tidspunkt');
      if(own(raw,'outcome'))invariant(raw.outcome===outcome,'Manipulert resultat');
      return {inputs,prediction:raw.prediction,confidence:raw.confidence,outcome,at:new Date(raw.at).toISOString()};
    }
    function validateState(raw){
      invariant(obj(raw)&&raw.schema===SCHEMA&&raw.programId===p.id&&raw.version===1&&obj(raw.attempts),'Ugyldig simuleringslogg');
      const out=fresh();
      for(const [id,rows] of Object.entries(raw.attempts)){
        get(id);invariant(Array.isArray(rows)&&rows.length<=MAX,'For mange forsøk');
        out.attempts[id]=rows.map(r=>attempt(id,r));
      }
      return out;
    }
    function record(raw,id,inputs,prediction,confidence,at=new Date().toISOString()){
      const state=validateState(raw),rows=state.attempts[id]??[];
      invariant(rows.length<MAX,'48 forsøk nådd. Eksporter før du nullstiller loggen.');
      rows.push(attempt(id,{inputs,prediction,confidence,at}));
      state.attempts[id]=rows;return state;
    }
    function outcomes(id,raw){
      const rows=validateState(raw).attempts[id]??[],distinct=new Map();
      for(const a of rows)distinct.set(fingerprint(id,a.inputs),a);
      const unique=[...distinct.values()],correct=unique.filter(a=>a.prediction===a.outcome);
      return {total:rows.length,unique:unique.length,correct:correct.length,correctOutcomes:new Set(correct.map(a=>a.outcome)).size,last:rows.at(-1)??null,previous:rows.at(-2)??null};
    }
    function suggest(id,raw,gear='normal'){
      const m=get(id),s=outcomes(id,raw);invariant(['low','normal','high'].includes(gear),'Ugyldig tempo');
      if(!s.last)return {kind:'start',title:'Ett forsøk er nok til å starte',message:'Velg betingelser og gjett hva som skjer før du kjører simuleringen.',next:null};
      const last=s.last, wrong=last.prediction!==last.outcome;
      const variants=m.inputs.flatMap(i=>i.options.filter(o=>o.value!==last.inputs[i.id]).map(o=>({inputs:{...last.inputs,[i.id]:o.value},label:i.label+' → '+o.label})));
      // Prefer an unseen counterfactual with different consequence. Do not disclose its outcome before prediction.
      const seen=new Set((raw.attempts[id]??[]).map(r=>fingerprint(id,r.inputs)));
      const unseen=variants.filter(x=>!seen.has(fingerprint(id,x.inputs)));
      const candidates=unseen.length?unseen:variants;
      const next=candidates.find(x=>result(m,x.inputs).outcome!==last.outcome)??candidates[0]??null;
      if(wrong&&last.confidence>=80)return {kind:'calibrate',title:'Juster sikkerheten',message:'Du var ganske sikker, men resultatet ble annerledes. Les begrunnelsen og endre én betingelse før du gjetter på nytt.',next};
      if(wrong)return {kind:'retry',title:'Prøv én endring',message:'Dette var et nyttig forsøk. Endre én betingelse og sammenlign resultatet.',next};
      if(gear==='low')return {kind:'pause',title:'Du kan stoppe her',message:'Én gjennomført simulering er nyttig. Du kan komme tilbake og prøve en annen betingelse senere.',next};
      if(s.correctOutcomes>=2&&s.correct>=2)return {kind:'transfer',title:'Prøv en ny situasjon',message:'Du har forutsett ulike utfall i minst to scenarioer. Prøv overføringsoppgaven med egne ord. Dette er et øvingssignal, ikke dokumentert kompetanse.',next};
      return {kind:'contrast',title:'Test forskjellen',message:'Du traff i dette forsøket. Test en annen betingelse; ett riktig svar viser ikke at regelen alltid gjelder.',next};
    }
    return Object.freeze({programId:p.id,ids:()=>[...byId.keys()],spec:id=>clone(get(id)),defaults:id=>Object.fromEntries(get(id).inputs.map(i=>[i.id,i.default])),evaluate:(id,v)=>clone(result(get(id),v)),label,fresh,validateState,record,outcomes,suggest,fingerprint});
  }
  return Object.freeze({create,validateProgram,SCHEMA,MAX,combinations});
});
