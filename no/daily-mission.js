(() => {
  const intro=document.querySelector('[data-mission-intro]');
  const form=document.querySelector('[data-mission-form]');
  const result=document.querySelector('[data-mission-result]');
  if(!intro||!form||!result)return;

  const steps=[...form.querySelectorAll('[data-mission-step]')];
  const start=document.querySelector('[data-mission-start]');
  const next=document.querySelector('[data-mission-next]');
  const back=document.querySelector('[data-mission-back]');
  const restart=document.querySelector('[data-mission-restart]');
  const copy=document.querySelector('[data-mission-copy]');
  const progress=document.querySelector('[data-mission-progress]');
  const fill=document.querySelector('[data-mission-progress-fill]');
  const status=document.querySelector('[data-mission-status]');
  const copyStatus=document.querySelector('[data-mission-copy-status]');
  const context=document.querySelector('[data-mission-context]');
  const contextState=document.querySelector('[data-mission-context-state]');
  let step=0;

  const track=(name,meta)=>window.ExitMetrics?.track(name,meta);
  const selected=name=>form.querySelector(`input[name="${name}"]:checked`)?.value;
  const value=name=>form.elements[name]?.value?.trim();

  let mvdState='none';
  try{mvdState=sessionStorage.getItem('exit_mvd_state')||'none';}catch{}
  if(['green','yellow','red'].includes(mvdState)){
    context.hidden=false;
    contextState.textContent=({green:'GRØNN',yellow:'GUL',red:'RØD'})[mvdState];
  }

  const recommendedTimebox=()=>mvdState==='red'?'10':mvdState==='yellow'?'20':'45';
  const stateLabel=()=>mvdState==='red'?"RØD / stabilisering først":mvdState==='yellow'?"GUL / avgrenset belastning":mvdState==='green'?"GRØNN / kapasitet til fokusert arbeid":"Ingen tilstand fra dagsplanen er lastet";

  const categoryCopy={
    stabilize:"Reduser friksjon før du øker belastningen.",
    close:"Fullfør én synlig oppgave før du starter en ny.",
    contact:"Bruk én melding eller telefon for å redusere usikkerheten.",
    progress:"Flytt én viktig oppgave til neste synlige steg.",
    prepare:"Bruk innsats nå bare hvis det tydelig reduserer morgendagens friksjon."
  };

  const firstMove={
    stabilize:"Fjern den første kilden til friksjon du kan gjøre noe med.",
    close:"Åpne den konkrete oppgaven og gjennomfør det minste steget som faktisk gir fremgang.",
    contact:"Åpne meldingen eller slå nummeret før du skriver om planen.",
    progress:"Åpne arbeidet og fullfør det første konkrete delsteget.",
    prepare:"Gjør klar den konkrete tingen, filen eller endringen i omgivelsene du trenger i morgen."
  };

  const stopRule=()=>mvdState==='red'?"Stopp når den definerte mållinjen er nådd. Ikke legg til et nytt oppdrag.":mvdState==='yellow'?"Stopp ved mållinjen eller tidsgrensen. Vurder tilstanden før du tar på deg mer.":"Stopp ved mållinjen. Legg bare til mer etter en bevisst vurdering.";

  const showStep=()=>{
    steps.forEach((el,i)=>el.hidden=i!==step);
    progress.textContent=`${step+1} / ${steps.length}`;
    fill.style.width=`${((step+1)/steps.length)*100}%`;
    back.hidden=step===0;
    next.textContent=step===steps.length-1?"Lag oppdrag →":"Neste →";
    status.textContent='';
    if(step===2&&!selected('timebox')){
      const recommended=form.querySelector(`input[name="timebox"][value="${recommendedTimebox()}"]`);
      if(recommended) recommended.checked=true;
    }
  };

  const currentStepValid=()=>{
    if(step===0) return Boolean(selected('category'));
    if(step===1) return Boolean(value('mission'));
    if(step===2) return Boolean(value('done')&&selected('timebox'));
    return false;
  };

  const build=()=>{
    const category=selected('category');
    const mission=value('mission');
    const done=value('done');
    const timebox=selected('timebox');
    result.querySelector('[data-mission-state]').textContent=stateLabel();
    result.querySelector('[data-mission-output]').textContent=mission;
    result.querySelector('[data-mission-category-detail]').textContent=categoryCopy[category];
    result.querySelector('[data-mission-first]').textContent=firstMove[category];
    result.querySelector('[data-mission-done-output]').textContent=done;
    result.querySelector('[data-mission-timebox]').textContent=`${timebox} minutter`;
    result.querySelector('[data-mission-stop]').textContent=stopRule();
  };

  const cardText=()=>`EXIT OS — DAGENS OPPDRAG\nKontekst: ${result.querySelector('[data-mission-state]').textContent}\n\nOPPDRAG\n${result.querySelector('[data-mission-output]').textContent}\n${result.querySelector('[data-mission-category-detail]').textContent}\n\nFØRSTE STEG\n${result.querySelector('[data-mission-first]').textContent}\n\nFERDIG NÅR\n${result.querySelector('[data-mission-done-output]').textContent}\nTidsgrense: ${result.querySelector('[data-mission-timebox]').textContent}\n\nSTOPPREGEL\n${result.querySelector('[data-mission-stop]').textContent}`;

  start.addEventListener('click',()=>{
    intro.hidden=true;form.hidden=false;showStep();steps[0].querySelector('input')?.focus();track('mission_start',{has_mvd_state:mvdState!=='none'});
  });

  next.addEventListener('click',()=>{
    if(!currentStepValid()){
      status.textContent=step===1?"Skriv oppdraget i én setning før du fortsetter.":step===2?"Definer hva ferdig betyr, og velg en tidsgrense.":"Velg alternativet som betyr mest i dag.";
      steps[step].querySelector('input')?.focus();
      return;
    }
    track('mission_step_complete',{step:step+1});
    if(step<steps.length-1){step+=1;showStep();steps[step].querySelector('input,button')?.focus();return;}
    build();form.hidden=true;result.hidden=false;result.focus();track('mission_complete',{has_mvd_state:mvdState!=='none'});track('mission_result_view');
  });

  back.addEventListener('click',()=>{if(step>0)step-=1;showStep();});

  restart.addEventListener('click',()=>{
    form.reset();step=0;result.hidden=true;form.hidden=false;copyStatus.textContent='';showStep();steps[0].querySelector('input')?.focus();track('mission_restart');
  });

  copy.addEventListener('click',async()=>{
    try{await navigator.clipboard.writeText(cardText());copyStatus.textContent="Oppdragskortet er kopiert.";track('mission_copy');}
    catch{copyStatus.textContent="Kopiering er ikke tilgjengelig i denne nettleseren. Marker og kopier oppdragskortet manuelt.";}
  });

  track('mission_view',{has_mvd_state:mvdState!=='none'});
})();
