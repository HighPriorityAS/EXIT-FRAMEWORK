(() => {
  const intro = document.querySelector('[data-audit-intro]');
  const form = document.querySelector('[data-audit-form]');
  const result = document.querySelector('[data-audit-result]');
  if (!intro || !form || !result) return;

  const steps = [...form.querySelectorAll('[data-audit-step]')];
  const start = document.querySelector('[data-audit-start]');
  const next = document.querySelector('[data-audit-next]');
  const back = document.querySelector('[data-audit-back]');
  const restart = document.querySelector('[data-audit-restart]');
  const progress = document.querySelector('[data-audit-progress]');
  const fill = document.querySelector('[data-audit-progress-fill]');
  const status = document.querySelector('[data-audit-status]');
  const emailContinue = document.querySelector('[data-email-continue]');
  const mvdContinue = document.querySelector('[data-mvd-continue]');
  let step = 0;

  const track = (name, meta) => window.ExitMetrics?.track(name, meta);
  const showStep = () => {
    steps.forEach((el, i) => { el.hidden = i !== step; });
    progress.textContent = `${step + 1} / ${steps.length}`;
    fill.style.width = `${((step + 1) / steps.length) * 100}%`;
    back.hidden = step === 0;
    next.textContent = step === steps.length - 1 ? "Se resultatet mitt →" : "Neste →";
    status.textContent = '';
  };

  const selected = name => form.querySelector(`input[name="${name}"]:checked`)?.value;

  const buildResult = () => {
    const pressure = selected('pressure');
    const overload = Number(selected('overload') || 1);
    const lever = selected('lever');
    const capacity = selected('capacity');
    const need = selected('need');

    const pressureCopy = {
      capacity: ["Ustabil kapasitet", "Det ser ut til at grunnleggende kapasitet er den største begrensningen akkurat nå. Beskytt grunnlaget før du øker belastningen."],
      obligations: ["Press fra uavsluttede oppgaver", "Uavsluttede praktiske forpliktelser ser ut til å skape unødvendig motstand og bakgrunnsstress."],
      substance: ["Ustabil recovery", "Du valgte rusbruk eller press knyttet til recovery som dagens viktigste utfordring."],
      relationships: ["Relasjonspress", "Konflikt, isolasjon eller relasjonsstress ser ut til å bruke mye av den tilgjengelige kapasiteten."],
      environment: ["Ustabile omgivelser", "Omgivelsene eller de praktiske boforholdene dine ser ut til å gjøre alt annet vanskeligere."]
    };

    const actionCopy = {
      rest: ["Beskytt grunnlaget i 24 timer", "Reduser belastningen. Prioriter det grunnleggende du faktisk kan gjennomføre: en mulighet for søvn, mat, foreskrevet medisin, vann eller en annen konkret handling som støtter recovery."],
      task: ["Løs én akutt oppgave", "Velg den ene praktiske forpliktelsen som skaper mest press videre. Gjør handlingen liten nok til å fullføre i dag."],
      support: ["Ta én trygg kontakt", "Kontakt én person eller tjeneste som kan redusere isolasjon, usikkerhet eller praktisk risiko. Én melding eller én telefon er nok."],
      environment: ["Fjern én kilde til friksjon", "Endre én del av omgivelsene som gjør det uønskede mønsteret lettere: fjern en trigger, forbered det du trenger, reduser støy eller fjern en hindring."]
    };

    const [title, summaryBase] = pressureCopy[pressure] || ["Overbelastning", "Flere deler av livet ser ut til å konkurrere om den samme begrensede kapasiteten."];
    let summary = summaryBase;
    if (overload === 3) summary += " Alt føles akutt, så det første målet er å redusere ustabilitet fremfor å legge flere planer.";
    if (capacity === 'low') summary += " Kapasiteten din er lav, så neste steg bør være bevisst lite.";
    if (need === 'clarity') summary += " Klarhet betyr mer enn mengde akkurat nå.";

    const [action, detail] = actionCopy[lever] || actionCopy.task;
    result.querySelector('[data-result-title]').textContent = title;
    result.querySelector('[data-result-summary]').textContent = summary;
    result.querySelector('[data-result-action]').textContent = action;
    result.querySelector('[data-result-detail]').textContent = detail;
  };

  start.addEventListener('click', () => {
    intro.hidden = true;
    form.hidden = false;
    showStep();
    steps[0].querySelector('input')?.focus();
    track('audit_start');
  });

  next.addEventListener('click', () => {
    const fieldset = steps[step];
    const checked = fieldset.querySelector('input:checked');
    if (!checked) {
      status.textContent = "Velg alternativet som ligger nærmest. Det finnes ikke et perfekt svar.";
      fieldset.querySelector('input')?.focus();
      return;
    }
    track('audit_step_complete', { step: step + 1 });
    if (step < steps.length - 1) {
      step += 1;
      showStep();
      steps[step].querySelector('input')?.focus();
      return;
    }
    buildResult();
    form.hidden = true;
    result.hidden = false;
    result.focus();
    track('audit_complete');
    track('result_view');
  });

  back.addEventListener('click', () => {
    if (step > 0) step -= 1;
    showStep();
  });

  restart.addEventListener('click', () => {
    form.reset();
    step = 0;
    result.hidden = true;
    form.hidden = false;
    showStep();
    steps[0].querySelector('input')?.focus();
    track('audit_restart');
  });

  emailContinue?.addEventListener('click', () => track('email_continue'));
  mvdContinue?.addEventListener('click', () => track('audit_mvd_continue'));
  track('audit_view');
})();
