'use strict';
// Acciones: qué ocurre al tocar, cambiar o enviar algo.
const newId=()=>crypto.randomUUID();
const decimal=t=>{let v=String(t??'').trim().replace(/\s/g,'');if(/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(v))v=v.replaceAll('.','');return /^\d+([.,]\d+)?$/.test(v)?Number(v.replace(',','.')):NaN};
let toastTimer,undo=null,popped=null;
function hideToast(){const t=$('#toast');clearTimeout(toastTimer);t.style.display='none';try{t.hidePopover?.()}catch{}undo=null}
/** Va en la capa superior y, si hay una hoja abierta, dentro de ella: siempre se ve y «Deshacer» siempre responde. */
function toast(text,action,kind=''){
  const t=$('#toast'),host=document.querySelector('dialog[open]')||document.body;if(t.parentNode!==host)host.append(t);else try{t.hidePopover?.()}catch{}
  t.className=`${kind} ${text.length>44?'long':''}`;t.textContent=text;if(action){const b=document.createElement('button');b.dataset.act='undo';b.textContent='Deshacer';t.append(b)}else undo=null;
  t.style.display='flex';try{t.showPopover?.()}catch{}clearTimeout(toastTimer);toastTimer=setTimeout(hideToast,action?7000:3200)}
async function commit(message='Guardado'){const ok=await save();render();if(ok)toast(message,false,'good');return ok}
function goTo(t){tab=t;render();window.scrollTo(0,0)}
function download(content,type,name){const u=URL.createObjectURL(new Blob([content],{type})),a=document.createElement('a');a.href=u;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(u),10000)}

async function removeItem(kind,id){
  if(kind==='goals'){const old=s.goals[id];delete s.goals[id];closeSheet();undo=()=>{s.goals[id]=old};onboarding=true}
  else if(kind==='habitList'){const h=s.habitList.find(x=>x.id===id);h.archived=true;undo=()=>{const x=s.habitList.find(x=>x.id===id);if(x)delete x.archived};sheetHabits()}
  else{const i=s[kind].findIndex(x=>x.id===id);if(i<0)return;const [item]=s[kind].splice(i,1);Coros.hide(id);undo=()=>{Coros.show(id);s[kind].splice(i,0,item)}}
  const restore=undo;if(await save()){render();toast('Eliminado',true);undo=restore}else render();
}
const ACTIONS={
  settings:()=>goTo('ajustes'),font(b){Look.set('font',b.dataset.id);render()},theme(b){Look.set('theme',b.dataset.id);render()},moreRuns(){moreRuns+=20;render()},
  quote:b=>sheetQuote(b.dataset.id),
  async quoteSave(b){const id=b.dataset.id,on=!s.quotes.includes(id);s.quotes=on?[id,...s.quotes]:s.quotes.filter(x=>x!==id);await save();sheetQuote(id);toast(on?'Cita guardada':'Cita quitada')},
  quoteWrite(b){const q=QUOTES.find(x=>x.id===b.dataset.id);closeSheet();diaryView='diario';goTo('diario');const x=$('#journalform textarea');x.value=`«${q.text}» ${q.author}\n\n`;x.dispatchEvent(new Event('input',{bubbles:true}));x.focus()},
  quoteShare(b){const q=QUOTES.find(x=>x.id===b.dataset.id);return navigator.share({text:`«${q.text}»\n${q.author}, ${q.work}`}).catch(()=>{})},
  grow(b){growView=b.dataset.id;tab==='crecer'?render():goTo('crecer')},tip(b){tipStep[b.dataset.id]++;render();window.scrollTo(0,0)},
  tipAt(b){const k=b.dataset.id,n=(k==='ingles'?ENGLISH:SPEAKING).length;tipStep[k]=((Number(b.dataset.n)-dayNumber()*7)%n+n)%n||n;render();window.scrollTo(0,0)},say:b=>say(b.dataset.text),talk,
  book:b=>sheetBook(b.dataset.id),bookDone:b=>sheetBook(b.dataset.id,'leido'),bookRemove(b){closeSheet();return removeItem('books',b.dataset.id)},coverSearch,coverPhoto:()=>$('#coverFile').click(),gymDay:b=>sheetGym(b.dataset.id),gymSet:b=>gymSet(b.dataset.id,b.dataset.abs==='1'),gymClear:b=>gymSet(b.dataset.id,null),gymWeek(b){gymBack=Math.min(8,Math.max(0,gymBack+Number(b.dataset.n)));render()},async startReading(){startReading(true);await commit('Listo. También lo tienes en Hoy')},screen:sheetScreen,screenSee:sheetScreenWeek,money:sheetMoney,moneyStart:sheetMoneyStart,planSetup:sheetPlan,session:b=>sheetSession(b.dataset.id),move:b=>moveSession(b.dataset.from,b.dataset.to),calSetup:sheetCal,calSync:()=>calUpdate(),async calOff(){delete s.gcal;await commit('Calendario desconectado. Puedes borrar el script en script.google.com.')},async sessionReset(b){delete s.plan.custom[b.dataset.id];await save();closeSheet();render();toast('Día devuelto al plan')},
  scan:()=>sheetScan(),scanPhoto:()=>$('#scanFile').click(),bookNext(b){bookAgain=true;b.form.requestSubmit()},
  log:b=>b.dataset.type==='book'?sheetBook(null,'leido'):b.dataset.type==='saving'?sheetMoney():sheetLog(b.dataset.type||(tab==='entreno'?'km':metricShown)),closeSheet,
  editFocus(){viewToday.edit=true;render();viewToday.edit=false;$('#focusform input').focus()},
  goal:b=>sheetGoal(b.dataset.id),newGoal:()=>sheetGoal(),habits:sheetHabits,targets:sheetTargets,milestone:sheetMilestone,race:b=>sheetRace(b.dataset.id),goalView:b=>sheetGoalView(b.dataset.id),weekMove(b){weekBack=Math.max(0,weekBack+Number(b.dataset.n));render();$(`.weeknav [data-n="${b.dataset.n}"]:not([disabled])`)?.focus()},
  async stepIdeas(b){const g=s.goals[b.dataset.id];g.steps=stepIdeas(goalData(b.dataset.id)).map(x=>({id:newId(),...x}));await save();render();sheetGoalView(b.dataset.id)},
  async stepRemove(b){const g=s.goals[b.dataset.id];g.steps=g.steps.filter(x=>x.id!==b.dataset.step);await save();render();sheetGoalView(b.dataset.id)},
  raceView:b=>sheetRaceView(b.dataset.id),raceFound:b=>sheetFound(b.dataset.id),raceFind(){raceFind=!raceFind;findMore=15;render();window.scrollTo(0,0)},raceMore(){findMore+=15;render()},
  raceCal(b){const r=s.races.find(x=>x.id===b.dataset.id);download(raceCalendar(r),'text/calendar','carrera.ics')},
  split(b){if(b.dataset.k==='goal')splitGoal=b.dataset.v;else splitMode=b.dataset.v;$('#splits').innerHTML=splitTable(s.races.find(r=>r.id===b.dataset.id));Feel.thumbs($('#splits'));$(`#splits [data-v="${b.dataset.v}"]`).focus()},
  diary(b){diaryView=b.dataset.id;render()},train(b){trainView=b.dataset.id;render()},remove:b=>removeItem(b.dataset.kind,b.dataset.id),
  async undo(){const f=undo;undo=null;if(!f)return;f();if($('#sheet').open&&$('.habitform'))sheetHabits();await commit('Recuperado')},
  corosInfo:sheetCoros,corosSync:()=>corosUpdate(),corosReport:sheetCorosReport,
  async corosConnect(b){b.disabled=true;const e=$('#sheet .error');e.textContent='Abriendo COROS…';try{await Coros.connect()}catch(err){e.textContent=err.message;b.disabled=false}},
  async corosOff(){const ok=await Coros.disconnect();render();toast(ok?'COROS desconectado':'Desconectado aquí. Retira también el permiso en COROS.')},
  lock:lockVault,password:changePasswordDialog,import:()=>$('#importFile').click(),importTraining:()=>$('#trainingFile').click(),
  async export(){download(await exportVault(),'application/json','norte-copia-'+day()+'.json');s.lastExport=day();await commit('Comprueba que la copia está en Archivos')},
  async copyPrompt(){const p=$('#prompt');try{await navigator.clipboard.writeText(p.value);toast('Copiado')}catch{p.select();toast('Mantén pulsado para copiar el texto')}},
};
document.addEventListener('click',async e=>{
  const b=e.target.closest('button');if(!b)return;
  if(b.dataset.discard){dropDraft(b.dataset.discard);const inSheet=b.closest('#sheet');if(inSheet)closeSheet();await save();render();return}
  if(b.dataset.tab){goTo(b.dataset.tab);return}
  await ACTIONS[b.dataset.act]?.(b);
});
// Deslizadores: el texto cambia al mover y se guarda al soltar
document.addEventListener('input',e=>{
  const x=e.target;if(x.type!=='range')return;const n=Number(x.value),out=x.closest('.slider').querySelector('output');x.closest('.slider').classList.remove('unset');x.style.setProperty('--v',(n-x.min)/(x.max-x.min)*100+'%');
  if(x.dataset.mood)out.textContent=WORDS[x.dataset.mood][n-1];else if(x.id==='simmonth'){simMonthly=n;out.textContent=euro(n);$('#simtext').textContent=simText(moneyFacts(day()),n)}else out.textContent=n+' %';
});
// Puntos del carrusel
document.addEventListener('scroll',e=>{const c=e.target;if(!c.classList?.contains('carousel'))return;const i=Math.round(c.scrollLeft/(c.firstElementChild.offsetWidth+12));[...c.nextElementSibling.children].forEach((d,k)=>d.classList.toggle('on',k===i));fitCarousel(c,i)},{capture:true,passive:true});
document.addEventListener('toggle',e=>{const c=e.target.closest?.('.carousel');if(c)fitCarousel(c)},true);
document.addEventListener('change',async e=>{
  const x=e.target;
  if(x.id==='bstatus'){$('#readbox').hidden=x.value!=='leido';$('#startbox').hidden=x.value!=='leyendo'}
  if(x.id==='bend'&&x.value)$('#byear').value=x.value.slice(0,4);
  if(x.id==='byear'&&$('#bend').value.slice(0,4)!==x.value)$('#bend').value='';
  if(x.id==='scanFile'){const f=x.files[0];if(f)await scanPhoto(f);x.value='';return}
  if(x.dataset.mood){(s.mood[day()]??={})[x.dataset.mood]=Number(x.value);await save();return}
  if(x.dataset.book){const b=s.books.find(b=>b.id===x.dataset.book);if(b){b.progress=Number(x.value);await save()}return}
  if(x.id==='looksize'){Look.set('size',Number(x.value));return}
  if(x.dataset.check){popped=x.dataset.check;const d=x.dataset.date||day();(s.checks[d]??={})[x.dataset.check]=x.checked;await save();render();return}
  if(x.dataset.step){s.goals[x.dataset.id].steps.find(i=>i.id===x.dataset.step).done=x.checked;await save();render();sheetGoalView(x.dataset.id);return}
  if(x.id==='factor'){factor=x.value;render();$('#factor').focus();return}
  if(x.dataset.prep){const r=s.races.find(r=>r.id===x.dataset.id);(r.prep??={})[x.dataset.prep]=x.checked;await save();const l=PREP.filter(p=>!p[2]||r.km>=p[2]),n=l.filter(p=>r.prep[p[0]]).length;x.closest('section').querySelector('.soft').textContent=`${n} de ${l.length} listo${n===1?'':'s'}`;return}
  if(['findkm','findwhere','findmonth'].includes(x.id)){if(x.id==='findkm')findKm=x.value;else if(x.id==='findwhere')findWhere=x.value;else findMonth=x.value;findMore=15;render();$('#'+x.id).focus();return}
  if(x.dataset.close){s.closed[x.dataset.close]=x.checked;await save();render();return}
  if(x.id==='metricShown'){metricShown=x.value;render();$('#metricShown').focus()}
  else if(x.id==='yearShown'){yearShown=x.value;render();$('#yearShown').focus()}
  else if(x.id==='logtype')sheetLog(x.value);
  else if(x.id==='targetYear'){targetYear=x.value;sheetTargets();render()}
  else if(x.id==='rdist')$('#rcustom').hidden=x.value!=='otra';
  else if(x.id==='importFile'){const f=x.files[0];if(f)await importData(f);x.value=''}
  else if(x.id==='coverFile'){const f=x.files[0];if(f)await coverPhoto(f);x.value=''}
  else if(x.id==='trainingFile'){const f=[...x.files];if(f.length)await importTraining(f);x.value=''}
});

// Cada formulario devuelve un mensaje al guardar o lanza un error que se muestra junto al botón.
const need=(ok,message,field)=>{if(!ok)throw Object.assign(Error(message),{field})};
const FORMS={
  welcomeform(v,f){const keys=new FormData(f).getAll('goal');need(keys.length,'Elige al menos uno.');for(const k of keys){const t=templateOf(k);s.goals[k]={title:t[2],desc:'',next:'',baseline:'',status:'En curso',category:t[1],metric:t[4]||''}}tab='objetivos';return 'Toca cada objetivo para concretarlo'},
  focusform(v){need(v.focus.trim(),'Escribe tu prioridad.','focus');s.focus[day()]=v.focus.trim();return 'Prioridad fijada'},
  addtask(v){need(v.text.trim(),'Escribe la tarea.','text');s.tasks.push({id:newId(),text:v.text.trim(),date:day()});return 'Tarea añadida'},
  logform(v){
    const n=decimal(v.value);need(validDate(v.date)&&v.date<=day(),'Elige una fecha de hoy o anterior.','date');need(validMetric(v.type,n)&&n>0,'Escribe una cantidad válida, por ejemplo 7,5.','value');
    metricShown=v.type;yearShown=v.date.slice(0,4);
    if(v.type==='km'){
      need(n<=2000,'Esa distancia es demasiado grande. Escríbela en kilómetros.','value');const sec=Training.parseTime(v.time);need(!Number.isNaN(sec),'Escribe el tiempo como 45:30 o 1:32:10.','time');need(!sec||sec/n>=120,'Ese ritmo no parece posible. Revisa distancia y tiempo.','time');
      const a={id:'manual:'+newId(),date:v.date,sport:'run',km:n,sec:sec||0,source:'manual'};if(v.effort)a.effort=Number(v.effort);s.activities.push(a);
    }else{
      if(M[v.type][2])s.logs=s.logs.filter(l=>l.type!==v.type||l.date!==v.date);
      s.logs.push({id:newId(),type:v.type,date:v.date,value:n});
    }
    closeSheet();return 'Registrado'},
  goalform(v,f){need(v.title.trim(),'Ponle un nombre.',v.name===undefined?'title':'name');const old=s.goals[f.dataset.id]||{};s.goals[f.dataset.id]={...old,title:v.title.trim(),desc:v.desc,next:v.next,baseline:v.baseline,status:v.status,category:v.category};return 'Objetivo guardado'},
  newgoal(v){need(v.title.trim(),'Ponle un nombre.',v.name===undefined?'title':'name');s.goals['g-'+newId()]={title:v.title.trim(),desc:v.desc,next:v.next,baseline:v.baseline,status:v.status,category:v.category};return 'Objetivo creado'},
  newhabit(v){need(v.text.trim(),'Escribe el hábito.');s.habitList.push({id:'h-'+newId(),text:v.text.trim()});return 'Hábito añadido'},
  // Si cambian las páginas del hábito, empieza uno nuevo: lo ya leído conserva su cuenta
  habitform(v,f){const i=s.habitList.findIndex(h=>h.id===f.dataset.id),h=s.habitList[i],a=Metas.pagesOf(h.text),text=v.text.trim();need(text,'Escribe el hábito.');if(a!==Metas.pagesOf(text)&&Object.values(s.checks).some(c=>c[h.id])){h.archived=true;s.habitList.splice(i,0,{id:'h-'+newId(),text})}else h.text=text;return 'Hábito guardado'},
  async screenform(v,f){const x=screenData(),h=decimal(v.h),m=v.m.trim()?decimal(v.m):0;need(Number.isInteger(h)&&h>=0&&h<24,'Escribe las horas, de 0 a 23.','h');need(Number.isInteger(m)&&m>=0&&m<60,'Los minutos van de 0 a 59.','m');need(h+m>0,'Escribe tu media de la semana.','h');
    s.logs=s.logs.filter(l=>l.type!=='phone'||l.date!==x.due);s.logs.push({id:newId(),type:'phone',date:x.due,value:h*60+m,week:true});clearDraft(f);if(await commit('Media apuntada'))sheetScreenWeek();return null},
  targetform(v){const t={};for(const k of YEARLY){if(!v[k]?.trim())continue;const n=decimal(v[k]);need(n>0&&n<=1e9,`Revisa la cifra de ${M[k][0].toLowerCase()}. Escríbela así: 21000 o 12,5.`);t[k]=n}s.targetsByYear[targetYear]={...Object.fromEntries(Object.entries(s.targetsByYear[targetYear]||{}).filter(([k])=>RETIRED.has(k))),...t};if(targetYear==='2027')s.targets=t;return 'Metas guardadas'},
  milestoneform(v){need(v.title.trim()&&validDate(v.date),'Indica qué y cuándo.');s.milestones.push({id:'d-'+newId(),title:v.title.trim(),date:v.date});return 'Fecha guardada'},
  raceform(v,f){const km=v.dist==='otra'?decimal(v.km):Number(v.dist),sec=Training.parseTime(v.time);need(v.name.trim(),'Ponle un nombre.',v.name===undefined?'title':'name');need(km>=.1&&km<=1000,'Revisa los kilómetros.','km');need(!Number.isNaN(sec),'Escribe el tiempo como 45:30 o 1:32:10.','time');need(!sec||sec/km>=120,'Ese ritmo no parece posible.','time');
    const extra={};for(const [k,t] of [['dream',v.dream],['result',v.result]]){const n=Training.parseTime(t);need(!Number.isNaN(n)&&(!n||n/km>=120),'Revisa los tiempos. Escríbelos como 45:30 o 1:32:10.');if(n)extra[k]=n}need(!extra.result||v.date&&v.date<=day(),'Para apuntar un resultado, indica la fecha de la carrera.','date');
    const r={id:f.dataset.id||newId(),name:v.name.trim(),km,date:v.date,...extra};if(sec)r.sec=sec;const was=s.races.find(x=>x.id===r.id);for(const k of ['ref','prep'])if(was?.[k])r[k]=was[k];if(v.status)r.status=v.status;s.races=[...s.races.filter(x=>x.id!==r.id),r];return 'Carrera guardada'},
  stepform(v,f){need(v.text.trim(),'Escribe la etapa.','text');const k=f.dataset.id,g=s.goals[k],x={id:newId(),text:v.text.trim()};if(v.date)x.date=v.date;g.steps=[...(g.steps||[]),x].sort((a,b)=>(a.date||'9').localeCompare(b.date||'9'));return 'Etapa añadida'},
  foundform(v,f){const b=Racebook.BOOK.find(x=>x.id===f.dataset.id),km=Number(v.km);need(b.km.includes(km),'Elige una distancia.');s.races.push({id:newId(),name:b.name,km,date:b.date,status:v.status,ref:b.id});return 'Carrera guardada'},
  bookform(v,f){need(v.title.trim(),'Escribe el título.','title');if(v.status!=='leido'){v.end='';v.year=''}need(!v.start||!v.end||v.start<=v.end,'La fecha de fin es anterior a la de inicio.');const id=f.dataset.id||'b-'+newId(),b={id,title:v.title.trim(),author:v.author.trim(),status:v.status,start:v.start,end:v.end||'',note:v.note.trim()};const was=s.books.find(x=>x.id===id);if(was?.progress&&v.status==='leyendo')b.progress=was.progress;if(v.rating)b.rating=Number(v.rating);if(coverDraft)b.cover=coverDraft;if(v.isbn)b.isbn=v.isbn;if(v.year)b.year=Number(v.year);if(bookAgain){bookAgain=false;const keep={status:v.status,...(v.year?{year:Number(v.year)}:{})};(function next(){$('#sheet').open?setTimeout(next,40):sheetScan(keep)})()}s.books=[...s.books.filter(x=>x.id!==id),b];coverDraft=null;return 'Libro guardado'},
  moneyform(v){const n=decimal(v.value);need(n>0&&n<=1e9,'Escribe una cantidad, por ejemplo 350 o 1.750,50.','value');need(validDate(v.date)&&v.date<=day(),'Elige una fecha de hoy o anterior.');const l={id:newId(),type:'saving',date:v.date,value:v.kind==='out'?-n:n};if(v.note.trim())l.note=v.note.trim();s.logs.push(l);return v.kind==='out'?'Retirada apuntada':'Ahorro apuntado'},
  moneystart(v){if(!v.start.trim()){delete s.savingStart;return 'Saldo inicial quitado'}const n=decimal(v.start);need(Number.isFinite(n)&&n<=1e9,'Escribe una cantidad, por ejemplo 12.000.');s.savingStart=n;return 'Saldo inicial guardado'},
  planform(v){const km=decimal(v.km);need(km>=5&&km<=250,'Indica entre 5 y 250 km por semana.','km');const m=Training.monday(day()),cfg={days:Number(v.days),km,start:m};if(v.race)cfg.race=v.race;if(Plan.phase(cfg,null,s.races,m)==='recuperacion')cfg.start=Training.addDays(m,7);if(s.plan?.km===km)cfg.start=s.plan.start;if(s.plan?.custom)cfg.custom=s.plan.custom;s.plan=cfg;return 'Plan listo'},
  async moveform(v,f){await moveSession(f.dataset.id,v.date);return null},
  async calform(v){const url=v.url.trim();need(Cal.URL_OK.test(url),'Pega la dirección completa: empieza por https://script.google.com/macros/s/ y acaba en /exec.','url');const t=day();await Cal.call({url,key:s.gcal.key},{accion:'listar',desde:t,hasta:Training.addDays(t,1)});s.gcal={key:s.gcal.key,url};if(!await save())throw Error('No se ha podido guardar.');closeSheet();render();calUpdate();return null},
  sessionform(v,f){const km=v.km.trim()?decimal(v.km):0,min=v.min.trim()?decimal(v.min):0,run=['easy','hard','long'].includes(v.kind);need(km>=0&&km<=200&&min>=0&&min<=1440,'Revisa los kilómetros y los minutos.');const c={kind:v.kind,title:KINDS.find(k=>k[0]===v.kind)[1],text:v.text.trim(),km:run?km:0};if(min&&v.kind!=='rest')c.min=min;const was=s.plan.custom?.[f.dataset.id];if(was?.gid){c.gid=was.gid;c.own=true}(s.plan.custom??={})[f.dataset.id]=c;return 'Día cambiado'},
  async isbnform(v){const c=Barcode.clean(v.isbn);need(c,'Ese ISBN no es correcto. Son 13 cifras y empieza por 978 o 979.','isbn');await foundIsbn(c);return null},
  journalform(v){need(v.text.trim(),'Escribe algo antes de guardar.');s.journal.push({id:newId(),date:day(),type:'Reflexión',text:v.text.trim(),next:v.next.trim()});return 'Entrada guardada'},
  reviewform(v){need(v.text.trim(),'Escribe algo antes de guardar.');s.journal.push({id:newId(),date:day(),type:'Balance semanal',text:v.text.trim(),next:v.next.trim()});return 'Revisión guardada en tu diario'},
  decisionform(v){need(v.title.trim()&&v.reason.trim()&&validDate(v.review)&&v.review>=day(),'Completa la decisión y elige una fecha futura.');s.decisions.push({id:newId(),title:v.title.trim(),reason:v.reason.trim(),review:v.review,outcome:''});return 'Decisión guardada'},
  outcomeform(v,f){s.decisions.find(d=>d.id===f.dataset.id).outcome=v.outcome.trim();return 'Resultado guardado'},
  reminderform(v){download(calendarReminders(v.dailytime,v.monthlytime),'text/calendar;charset=utf-8','norte-avisos.ics');toast('Abre el archivo con Calendario');return null},
  mentorform(v){
    const p=['Actúa como mentor. '+FOCUS_MODES[v.mode],'Sé objetivo, cuestiona supuestos y no inventes datos.','Mi pregunta: '+(v.question.trim()||'Ayúdame a priorizar.')];
    if(v.goals)p.push('Objetivos:\n'+goalList().map(g=>`- ${g.title} (${g.status}): ${g.desc} Siguiente paso: ${g.next||'sin definir'}`).join('\n')+'\nMetas por año: '+JSON.stringify(s.targetsByYear));
    if(v.training)p.push('Carreras que preparo: '+JSON.stringify(s.races.map(({name,km,date,sec})=>({name,km,date,tiempo_objetivo_s:sec})))+'\nEntrenamientos de 12 semanas: '+JSON.stringify([...s.activities,...runs().filter(r=>r.log)].filter(a=>daysTo(a.date)>=-84).map(({date,sport,km,sec,hr,elev,effort})=>({date,sport,km,sec,hr,elev,effort}))));
    if(v.logs)p.push('Registros de 90 días: '+JSON.stringify(s.logs.filter(l=>daysTo(l.date)>=-90).map(({date,type,value})=>({date,type,value}))));
    if(v.journal)p.push('Diario de 90 días: '+JSON.stringify(s.journal.filter(j=>daysTo(j.date)>=-90).map(({date,text,next})=>({date,text,next}))));
    $('#prompt').value=p.join('\n\n');$('#promptbox').hidden=false;$('#promptbox').scrollIntoView({block:'start'});return null},
};
const KEEP_SHEET=new Set(['newhabit','habitform']);
document.addEventListener('submit',async e=>{
  e.preventDefault();const f=e.target,name=FORMS[f.id]?f.id:Object.keys(FORMS).find(k=>f.classList.contains(k));if(!name)return;
  Feel.calm(f);
  let message;try{message=await Feel.wait(e.submitter,()=>FORMS[name](Object.fromEntries(new FormData(f)),f))}catch(err){Feel.fail(f,err);return}
  if(message===null)return;
  clearDraft(f);if(f.closest('#sheet')){if(KEEP_SHEET.has(name))sheetHabits();else closeSheet()}
  await commit(message);
});
Feel.bind($('#sheet'));
$('#sheet').addEventListener('cancel',e=>{e.preventDefault();closeSheet()});
$('#sheet').addEventListener('click',e=>{const r=e.currentTarget.getBoundingClientRect();if(e.target===e.currentTarget&&(e.clientY<r.top||e.clientY>r.bottom||e.clientX<r.left||e.clientX>r.right))closeSheet()});

// COROS: al abrir se actualiza en silencio; con el botón, se cuenta el resultado.
async function corosUpdate(work=()=>Coros.sync()){
  const job=work();render();
  try{const r=await job;if(!unlocked||locking||!r)return;refreshView();
    if(r.odd)toast('COROS ha respondido con un formato que no reconozco. Mira el informe en Ajustes.');
    else if(r.empty)toast('COROS no tiene entrenamientos de este año. Comprueba que el reloj esté sincronizado.');
    else toast(r.added?`${plural(r.added,'entrenamiento nuevo','entrenamientos nuevos')} de COROS`:'COROS al día');
  }catch(err){if(unlocked&&!locking){refreshView();if(err.message!=='Bloqueado')toast(err.message)}}
}
function refreshView(){if(!$('#view').contains(document.activeElement)||!/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))render()}
function corosAuto(){if(Coros.arriving||Coros.due())corosUpdate(()=>Coros.unlockedNow())}
async function importTraining(files){
  let all=[],skipped=0;const errors=[];toast('Leyendo entrenamientos…');
  for(const f of files){try{const r=await Training.readFile(f);all.push(...r.items);skipped+=r.skipped}catch(err){errors.push(`${f.name}: ${err.message}`)}}
  if(!unlocked||locking)return;
  const future=all.length;all=all.filter(a=>a.date<=day());skipped+=future-all.length;
  const r=Training.merge(s.activities,all,s.logs);
  if(r.added){s.activities=r.activities;s.logs=r.logs;tab='entreno';if(!await save()){render();return}render()}
  const lines=[`${plural(r.added,'entrenamiento añadido','entrenamientos añadidos')}.`];
  if(r.duplicates)lines.push(`${r.duplicates} ya estaban y no se han repetido.`);if(r.replaced)lines.push(`${plural(r.replaced,'registro manual sustituido','registros manuales sustituidos')} por el entrenamiento completo.`);if(skipped)lines.push(`${plural(skipped,'fila sin datos válidos','filas sin datos válidos')}.`);
  $('#toast').style.display='none';
  openSheet(r.added?'Importación terminada':'No hay nada nuevo',`${lines.map(l=>`<p>${esc(l)}</p>`).join('')}${errors.map(x=>`<p class="error">${esc(x)}</p>`).join('')}<div class="actions"><button class="primary" data-act="closeSheet">Entendido</button></div>`);
}
async function importData(file){
  try{
    need(file.size<=20_000_000,'El archivo supera 20 MB.');let x;try{x=JSON.parse(await file.text())}catch{throw Error('No es una copia de NORTE.')}
    if(x?.kind==='norte-encrypted'){x=await openEncryptedCopy(x);if(x===null)return}
    if(!unlocked||locking)return;const setup=x?.kind==='setup';
    try{validateState(x)}catch{throw Error('El archivo no es compatible o está dañado.')}
    x=normalize(x);
    const hasData=Object.keys(s.goals).length||s.logs.length||s.journal.length||s.activities.length||s.tasks.length;
    if(hasData&&!setup){
      const mode=await openModal({title:'Importar copia',text:'Combinar conserva lo que tienes y añade lo de la copia. Si algo existe en ambos sitios, se queda la versión de la copia.',submit:'Combinar',onSubmit:async()=>'merge'});if(!mode||!unlocked)return;
    }
    if(x.update&&x.plan&&s.plan)x.plan={...x.plan,...s.plan,race:x.plan.race,custom:{...(s.plan.custom||{}),...(x.plan.custom||{})}};
    if(setup){const known=(list,item,...k)=>list.some(y=>k.every(p=>y[p]===item[p]));x.habitList=x.habitList.filter(h=>!known(s.habitList,h,'text')).map(h=>({...h,id:'h-'+newId()}));x.milestones=x.milestones.filter(m=>!known(s.milestones,m,'date','title')).map(m=>({...m,id:'d-'+newId()}));x.races=x.update?x.races.map(r=>{const o=s.races.find(o=>o.id===r.id)||s.races.find(o=>o.name===r.name);return {...o,...r,id:o?.id||r.id}}):x.races.filter(r=>!known(s.races,r,'name'));x.tasks=x.tasks.filter(t=>!known(s.tasks,t,'date','text'));x.journal=x.journal.filter(j=>!known(s.journal,j,'text'))}
    const before=s;s=normalize(mergeStates(s,x));if(!await save()){s=before;render();return}
    tab='hoy';const years=Object.keys(x.targetsByYear);if(years.length&&!Object.keys(targetsFor(targetYear)).length)targetYear=years.sort().at(-1);
    render();toast(setup?'Hoja de ruta incorporada':'Copia importada');
  }catch(err){toast(err.message||'No se pudo importar.')}
}

function calendarReminders(daily,monthly,now=new Date()){
  need([daily,monthly].every(t=>/^([01]\d|2[0-3]):[0-5]\d$/.test(t)),'Revisa las horas.');
  const stamp=now.toISOString().replace(/[-:]|\.\d{3}/g,''),at=(d,t)=>{const x=new Date(d);x.setHours(Number(t.slice(0,2)),Number(t.slice(3)),0,0);return x};
  const event=(key,title,time,date,rule)=>['BEGIN:VEVENT','UID:norte-'+key+'@norte.local','DTSTAMP:'+stamp,'DTSTART:'+Training.localDay(date).replaceAll('-','')+'T'+time.replace(':','')+'00','DURATION:PT5M','RRULE:'+rule,'SUMMARY:'+title,'BEGIN:VALARM','ACTION:DISPLAY','TRIGGER:PT0M','DESCRIPTION:Abrir NORTE','END:VALARM','END:VEVENT'];
  let d=at(now,daily);if(d<=now)d.setDate(d.getDate()+1);let m=at(new Date(now.getFullYear(),now.getMonth(),1),monthly);if(m<=now)m=at(new Date(now.getFullYear(),now.getMonth()+1,1),monthly);
  return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//NORTE//ES','CALSCALE:GREGORIAN',...event('daily','NORTE: revisión del día',daily,d,'FREQ=DAILY'),...event('monthly','NORTE: revisión del mes',monthly,m,'FREQ=MONTHLY;BYMONTHDAY=1'),'END:VCALENDAR',''].join('\r\n');
}
if('serviceWorker' in navigator&&location.protocol==='https:'){
  const updating=!!navigator.serviceWorker.controller;navigator.serviceWorker.register('./sw.js').catch(()=>{});
  navigator.serviceWorker.addEventListener('controllerchange',()=>{if(updating)toast('Hay una versión nueva. Cierra NORTE y vuelve a abrirla.')});
}
