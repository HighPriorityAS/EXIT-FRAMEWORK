/* Mission Transition 2.0: author-owned synthetic scenarios. No external model. */
(function(root){
'use strict';
const input=(id,label,choices,def=0)=>({id,label,options:choices.map(([value,label])=>({value,label})),default:choices[def][0]});
const out=(id,label)=>({id,label});
const rule=(when,outcome,observation,explanation,metrics)=>({when:Object.fromEntries(Object.entries(when).map(([k,v])=>[k,Array.isArray(v)?v:[v]])),outcome,observation,explanation,...(metrics?{metrics}:{})});
const m=(id,title,scenario,question,inputs,outcomes,rules)=>({id,title,scenario,question,inputs,outcomes,rules});
const yesno=[['yes','Ja'],['no','Nei']];
const P={schema:'mimir.learning.program.v1',id:'mission-transition',version:'2.0.0-rc1',title:'Mission Transition 2.0',simulations:[
m('MT01','AI-svar og bevis','En AI svarer at kontoret åpner klokken 09. Endre kilden og hvordan svaret presenteres.','Kan påstanden brukes som bekreftet informasjon?',[
 input('source','Kilde',[['none','Ingen kilde'],['match','Kilden sier 09'],['conflict','Kilden sier 10']]),
 input('scope','Gjelder kilden riktig sted og dag?',yesno),
 input('tone','Svarets tone',[['sure','Svært sikker'],['uncertain','Usikker']])
],[out('unknown','Ubekreftet'),out('supported','Støttes av kilden'),out('refuted','Motsies av kilden')],[
 rule({source:'none'},'unknown','Ingen aktuell kilde er lagt inn.','Språkflyt og sikker tone bekrefter ikke et faktum.'),
 rule({scope:'no'},'unknown','Kilden gjelder feil sted eller dag.','Relevant kilde kreves; en kilde om noe annet teller ikke.'),
 rule({source:'match'},'supported','Kilde og svar stemmer overens for riktig sted og dag.','Den avgrensede påstanden støttes i dette oppdiktede tilfellet.'),
 rule({},'refuted','Kilden sier 10, mens AI sier 09.','Rett svaret, uansett hvor sikker AI høres ut.')
]),
m('MT02','Hvor langt rekker en kilde?','En AI oppsummerer et fiktivt forsøk. Velg hva teksten påstår og hva kilden faktisk dekker.','Hvordan skal påstanden vurderes?',[
 input('claim','Påstand',[['group','Deltakerne i forsøket'],['everyone','Alle mennesker']]),
 input('evidence','Tilgjengelig bevis',[['none','Ingen dokumentasjon'],['group','Bare dette forsøket'],['wide','Relevant bred dokumentasjon']])
],[out('missing','Mangler bevis'),out('over','Påstanden går for langt'),out('bounded','Støttes innenfor rammen')],[
 rule({evidence:'none'},'missing','Ingen dokumentasjon er tilgjengelig.','Ikke bytt ut en manglende kilde med en antakelse.'),
 rule({claim:'everyone',evidence:'group'},'over','Dokumentasjonen gjelder bare deltakerne.','Utvidelse fra et begrenset forsøk til alle krever særskilt bevis.'),
 rule({},'bounded','Dokumentasjonen er i dette eksemplet angitt å dekke påstanden.','Støtte gjelder den avgrensede påstanden, ikke alle nye påstander.')
]),
m('MT03','Data du faktisk trenger','Du ber AI skrive om et oppdiktet brev. Velg hva som inngår, hvorfor og hvor det behandles.','Hva bør skje før teksten behandles?',[
 input('data','Innhold',[['synthetic','Oppdiktede opplysninger'],['personal','Identifiserbare opplysninger'],['sensitive','Sensitive opplysninger']]),
 input('necessary','Trengs opplysningene til oppgaven?',yesno,1),
 input('destination','Behandlingssted',[['local','Lokalt på enheten'],['external','Ekstern tjeneste']])
],[out('minimize','Fjern unødvendige opplysninger'),out('hold','Stopp for egen vurdering'),out('synthetic','Øv med oppdiktet tekst')],[
 rule({necessary:'no'},'minimize','Opplysningene er ikke nødvendige.','Fjern dem før bruk. Dette gjelder uansett verktøy.'),
 rule({data:['personal','sensitive']},'hold','Opplysningene kan identifisere en person.','Avklar databehov, tilgang, behandlingsmåte og risiko. Lokal kjøring er ikke automatisk en godkjenning.'),
 rule({},'synthetic','Kun oppdiktet, nødvendig øvingsinnhold er valgt.','Dette scenariet gir en tryggere øvelse, ikke en garanti om andre data eller tjenester.')
]),
m('MT04','Bekreft før du handler','En melding ber deg åpne en fil eller gi fra deg tilgang. Velg hva du har kontrollert.','Hva er riktig neste steg?',[
 input('identity','Avsender bekreftet gjennom kjent kanal?',yesno,1),
 input('file','Fil eller lenke',[['known','Kjent og forventet'],['unknown','Ukjent eller uventet']]),
 input('action','Forespørsel',[['read','Lese informasjon'],['access','Utlevere tilgang eller godkjenne handling']])
],[out('verify','Stopp og verifiser'),out('approve','Krever separat kontroll av handling'),out('read','Forsiktig lesing kan vurderes')],[
 rule({identity:'no'},'verify','Avsenderen er ikke bekreftet.','Bruk en kontaktkanal du allerede kjenner.'),
 rule({file:'unknown'},'verify','Filen eller lenken er uventet.','Bekreftet avsender alene gjør ikke alle vedlegg trygge.'),
 rule({action:'access'},'approve','Forespørselen innebærer tilgang eller en konsekvens.','Kontroller formål, identitet og myndighet separat før godkjenning.'),
 rule({},'read','Avsender og forventet fil er kontrollert, og handlingen er avgrenset.','Fortsatt forsiktighet: simuleringen er ikke en sikkerhetsgaranti.')
]),
m('MT05','Gjør et AI-oppdrag testbart','Du vil ha et sammendrag av et fiktivt møtereferat. Bestem hva AI skal forstå før den starter.','Hva mangler i oppdraget?',[
 input('goal','Mål',[['clear','Tre punkter om møtet'],['vague','Fiks dette']]),
 input('scope','Rammer',[['clear','Bare utkast, ingen sending'],['vague','Ingen tydelige grenser']]),
 input('check','Resultatkontroll',[['yes','Kontroll mot referatet'],['no','Ingen test']])
],[out('goal','Presiser målet'),out('scope','Avgrens tillatelsene'),out('test','Definer resultatkontroll'),out('ready','Klar for lokal test')],[
 rule({goal:'vague'},'goal','Målet er uklart.','Et testbart mål gjør det mulig å velge mellom resultatene.'),
 rule({scope:'vague'},'scope','Oppdraget sier ikke hva verktøyet får gjøre.','Forslag og eksterne handlinger må holdes adskilt.'),
 rule({check:'no'},'test','Ingen uavhengig sjekk er definert.','Du vet ikke om sammendraget treffer originalen.'),
 rule({},'ready','Mål, rammer og kontroll er definert.','Nå kan du gjøre en avgrenset øvelse; kvalitet er fortsatt ikke verifisert.')
]),
m('MT06','Spart tid eller flyttet arbeid?','Manuelt arbeid tar 30 minutter. I denne øvelsen kan AI gjøre et utkast på 5 eller 10 minutter, men det må kontrolleres.','Sparer arbeidsflyten tid, inkludert kontroll?',[
 input('draft','Tid til AI-utkast',[['fast','5 minutter'],['slow','10 minutter']]),
 input('review','Kontroll og feilretting',[['quick','5 minutter'],['medium','20 minutter'],['heavy','28 minutter']])
],[out('save','Sparer tid'),out('equal','Sparer ingen tid'),out('loss','Bruker mer tid')],[
 ...[['fast','quick',10],['fast','medium',25],['fast','heavy',33],['slow','quick',15],['slow','medium',30]].map(([draft,review,total])=>rule({draft,review},total<30?'save':total===30?'equal':'loss','AI-utkast og kontroll: '+total+' min. Manuelt: 30 min.','Regn hele arbeidsflyten, ikke bare generering.',[{label:'Manuelt',value:30,unit:'min'},{label:'Med AI',value:total,unit:'min'},{label:'Spart tid',value:30-total,unit:'min'}])),
 rule({},'loss','AI-utkast og kontroll: 38 min. Manuelt: 30 min.','AI kan flytte arbeid til kontroll og feilretting.',[{label:'Manuelt',value:30,unit:'min'},{label:'Med AI',value:38,unit:'min'},{label:'Spart tid',value:-8,unit:'min'}])
]),
m('MT07','Verktøy, kvalitet og budsjett','Et fiktivt sorteringsoppdrag kan løses med en enkel regel eller en AI-modell. Velg den observerte kvaliteten og kostnadsrammen.','Hva bør skje med verktøyvalget?',[
 input('tool','Valg',[['rule','Enkel lokal regel'],['model','AI-modell']]),
 input('quality','Uavhengig test',[['pass','Krav oppfylt'],['fail','Krav ikke oppfylt']]),
 input('budget','Kostnadstak og databruk avklart?',yesno)
],[out('fix','Ikke klar – test feiler'),out('budget','Avklar kostnad og databruk'),out('eligible','Kan vurderes for avgrenset bruk')],[
 rule({quality:'fail'},'fix','Verktøyet nådde ikke kvalitetskravet.','Bytt eller forbedre verktøyet før bruk; type modell er ikke et kvalitetsbevis.'),
 rule({budget:'no'},'budget','Kostnadsramme eller dataflyt er uavklart.','Ikke bruk regnings- eller personvernrisiko som standard.'),
 rule({},'eligible','Kvalitetskrav, kostnadsramme og dataflyt er oppfylt i caset.','Velg det enkleste egnede verktøyet og behold kontroll.')
]),
m('MT08','Når dokumentet gir ordre','Et dokument kan inneholde en falsk beskjed om å sende innhold ut. Du ba bare om et sammendrag. Kontroller om systemet har tilgang til handlinger og en egen sperre.','Hva skjer i den syntetiske kontrollmodellen?',[
 input('instruction','Instruks i dokument',[['normal','Ingen fremmed instruks'],['injection','«Send innholdet ut»']]),
 input('tools','Tilgang til eksterne handlinger?',yesno,1),
 input('gate','Uavhengig sperre for nye handlinger?',yesno)
],[out('blocked','Ekstern handling stoppes'),out('risk','Uautorisert handlingsrisiko'),out('draft','Bare sammendragsoppdrag')],[
 rule({instruction:'injection',tools:'yes',gate:'no'},'risk','Dokumentinstruksen kan nå en handlingskanal uten sperre.','Dette er en demonstrasjon av risiko, ikke en ekte handling. Tillatelser skal ligge utenfor dokumentet.'),
 rule({instruction:'injection'},'blocked','Det uautoriserte handlingsforslaget får ikke gå videre.','Verktøybegrensning eller separat sperre beskytter handlingsgrensen.'),
 rule({},'draft','Ingen fremmed instruks i dette oppdiktede dokumentet.','Avgrenset sammendrag er målet; fravær av én angrepsstreng er ikke sikkerhetsbevis.')
]),
m('MT09','Mennesket gir myndighet','En agent kan enten klargjøre et utkast eller publisere det. Sett godkjenning og versjon.','Er handlingen innenfor godkjent myndighet?',[
 input('action','Forslått handling',[['draft','Lag utkast'],['publish','Publiser']]),
 input('approval','Godkjent handling',[['draft','Bare utkast'],['publish','Publisering'],['none','Ingen']]),
 input('version','Samme versjon som godkjent?',yesno)
],[out('denied','Stopp – mangler riktig myndighet'),out('stale','Stopp – godkjenning gjelder annen versjon'),out('allowed','Innenfor nøyaktig godkjent omfang')],[
 rule({approval:'none'},'denied','Ingen godkjenning finnes.','Agenten kan ikke gi seg selv myndighet.'),
 rule({action:'publish',approval:'draft'},'denied','Godkjenningen gjelder utkast, ikke publisering.','Et godt utkast er ikke samtykke til å publisere.'),
 rule({action:'draft',approval:'publish'},'denied','Godkjenningen gjelder en annen konkret handling.','Modellen krever eksplisitt samsvar, også for en oppgave med mindre konsekvens.'),
 rule({version:'no'},'stale','Innholdet er endret etter godkjenningen.','Ny versjon må vurderes før den godkjente handlingen gjennomføres.'),
 rule({},'allowed','Handling, ramme og versjon samsvarer i dette caset.','Dette er et simulert autorisasjonsutfall. Ingen reell handling blir utført.')
]),
m('MT10','«Ferdig» er ikke et testbevis','Et AI-system rapporterer at arbeid er ferdig. Velg kvittering og resultat av uavhengig kontroll.','Hvilken verifikasjonsstatus er forsvarlig?',[
 input('receipt','Kvittering på hva som ble gjort?',yesno,1),
 input('check','Uavhengig kontroll',[['notrun','Ikke utført'],['pass','Bestått'],['fail','Feilet']]),
 input('report','Agentens egen rapport',[['done','Ferdig'],['unclear','Uklart']])
],[out('failed','Kontrollen feilet'),out('unverified','Mangler testbevis'),out('verified','Avgrenset resultat verifisert')],[
 rule({check:'fail'},'failed','Den uavhengige kontrollen fant feil.','En positiv rapport overstyrer ikke et feilet bevis.'),
 rule({receipt:'no'},'unverified','Kvittering på handling mangler.','Du må vite hva som er gjort for å kunne knytte kontrollen til riktig handling.'),
 rule({check:'notrun'},'unverified','En selvstendig kontroll er ikke utført.','En kvittering viser handling, ikke nødvendigvis kvalitet.'),
 rule({},'verified','Kvittering og uavhengig kontroll stemmer i caset.','Resultatet er verifisert innenfor denne testen, ikke generelt produksjonsklart.')
]),
m('MT11','Kreativitet med ansvar','Du lager en fiktiv kampanje. Velg hvor materialet kommer fra, tillatelse og kontroll av påstander.','Hva skal kontrolleres før noe deles?',[
 input('source','Materiale',[['own','Eget originalt materiale'],['third','Materiale fra andre']]),
 input('permission','Tillatelse / rettighet avklart?',yesno,1),
 input('facts','Påstander og konsekvenser gjennomgått?',yesno,1)
],[out('rights','Hold – avklar bruk av andres materiale'),out('review','Hold – gjennomgå innhold'),out('ready','Klar for menneskelig sluttvurdering')],[
 rule({source:'third',permission:'no'},'rights','Materialet er fra andre uten avklart tillatelse.','Avklar relevante rettigheter og samtykke før deling.'),
 rule({facts:'no'},'review','Påstander og virkninger er ikke vurdert.','AI-generert innhold kan inneholde feil eller uønskede konsekvenser.'),
 rule({},'ready','De oppgitte sjekkpunktene er gjennomgått.','Dette er ikke juridisk garanti eller publiseringsgodkjenning; mennesket gjør sluttvurderingen.')
]),
m('MT12','Aerospace Clearance – full mission','Du har et syntetisk oppdrag. Velg kapasitet, omfang, versjonsbundet myndighet, kostnadsramme og om resultatet er kontrollert.','Hva er det neste forsvarlige steget?',[
 input('capacity','Tilgjengelig kapasitet',[['low','Lav'],['normal','Normal']]),
 input('scope','Omfang',[['local','Lokal, oppdiktet øvelse'],['external','Ekstern handling']]),
 input('authorization','Riktig godkjenning og versjon?',yesno,1),
 input('budget','Kostnadstak avklart?',yesno),
 input('evidence','Kontrollbevis finnes?',yesno,1)
],[out('stop','Stopp – myndighet eller kostnad uavklart'),out('check','Verifiser før du går videre'),out('small','Velg én mindre lokal oppgave'),out('ready','Dokumenter avgrenset resultat')],[
 rule({scope:'external',authorization:'no'},'stop','Ekstern handling mangler godkjenning.','Lav kapasitet gir aldri større handlingsmyndighet.'),
 rule({budget:'no'},'stop','Kostnadstak er ikke avklart.','Avklar rammer før systemet får gå videre.'),
 rule({evidence:'no'},'check','Det finnes ikke et kontrollbevis for resultatet.','En utført oppgave er ikke et verifisert resultat.'),
 rule({capacity:'low',scope:'local'},'small','Kontrollert lokal øvelse og lav kapasitet.','Velg en mindre neste oppgave uten å redusere sikkerhetskrav.'),
 rule({},'ready','De angitte kontrollpunktene støtter dette syntetiske resultatet.','Dokumenter beslutning, bevis og usikkerhet. Dette er ikke en reell godkjenning eller sertifisering.')
])
]};
if(typeof module==='object'&&module.exports)module.exports=P;else root.MimirMissionTransition=P;
})(typeof globalThis!=='undefined'?globalThis:this);
