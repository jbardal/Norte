'use strict';
// Pantallas. Todo texto del usuario pasa por esc() antes de llegar al HTML.
const $=q=>document.querySelector(q);
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const day=()=>Training.localDay(new Date());
const fmt=(x,max=1)=>Number(x).toLocaleString('es-ES',{maximumFractionDigits:max});
const showDate=(d,opts={day:'numeric',month:'short',year:'numeric'})=>new Date(d+'T12:00:00').toLocaleDateString('es-ES',opts);
const daysTo=d=>Math.round((Date.parse(d+'T00:00:00Z')-Date.parse(day()+'T00:00:00Z'))/86400000);
const inDays=d=>{const n=daysTo(d);return n===0?'hoy':n===1?'mañana':n===-1?'ayer':n>0?`en ${n} días`:`hace ${-n} días`};
const plural=(n,one,many)=>`${fmt(n)} ${n===1?one:many}`;

const svg=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICON={hoy:svg('<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M18.7 5.3l-1.4 1.4M6.7 17.3l-1.4 1.4"/>'),objetivos:svg('<path d="M5 21.5V3.5h12.5l-2.8 4.3 2.8 4.2H5"/>'),entreno:svg('<path d="M2.5 12.5h4l3-8 5 15 3-7h4"/>'),progreso:svg('<path d="M4 20v-6M10 20V9M16 20v-8M21.500 20V4"/>'),diario:svg('<path d="M5 3.500h12a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H5zM9 3.500v17M12.500 8.500h3"/>'),plus:svg('<path d="M12 5v14M5 12h14"/>'),gear:svg('<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2.200"/><circle cx="9" cy="17" r="2.200"/>')};
const TABS=[['hoy','Hoy'],['objetivos','Objetivos'],['entreno','Entreno'],['progreso','Progreso'],['diario','Diario']];

// Indicadores: [nombre, unidad, se muestra como media]
const M={km:['Carrera','km'],gym:['Gimnasio','sesiones'],saving:['Ahorro','€'],book:['Lectura','libros'],english:['Inglés','min'],speech:['Oratoria','min'],ia:['Formación en IA','min'],quiet:['Tiempo sin pantallas','min'],sleep:['Sueño','h',true],phone:['Uso del móvil','min',true]};
const YEARLY=Object.keys(M).filter(k=>!M[k][2]);
const CATEGORIES=['Movimiento','Hábitos','Finanzas','Aprendizaje','Crecimiento','Nutrición','Descanso','Experiencias','Otros'];
// Plantillas: clave, categoría, título, orientación, indicador vinculado
const TEMPLATES=[['carrera','Movimiento','Correr','¿Qué distancia o carrera quieres preparar?','km'],['gimnasio','Movimiento','Fuerza y gimnasio','¿Qué quieres ganar con el entrenamiento de fuerza?','gym'],['nutricion','Nutrición','Comer mejor','¿Qué cambio concreto quieres notar?'],['sueño','Descanso','Dormir mejor','¿Qué horario y descanso necesitas?','sleep'],['uñas','Hábitos','Dejar de morderme las uñas','¿Cuándo te ocurre más?'],['alcohol','Hábitos','Beber menos alcohol','¿Qué hábito quieres mantener?'],['movil','Hábitos','Usar menos el móvil','¿Qué quieres hacer con ese tiempo?','phone'],['ahorro','Finanzas','Ahorrar','¿Cuánto y para qué?','saving'],['inversion','Finanzas','Hipoteca o inversión','¿Qué decisión tienes que tomar?'],['lectura','Aprendizaje','Leer más','¿Qué te apetece leer?','book'],['ingles','Aprendizaje','Mejorar mi inglés','¿Para qué lo necesitas?','english'],['ia','Aprendizaje','Aprender IA','¿Qué quieres saber hacer?','ia'],['oratoria','Crecimiento','Hablar mejor en público','¿En qué situaciones?','speech'],['profesional','Crecimiento','Crecer en mi profesión','¿Qué significa crecer para ti?'],['viajes','Experiencias','Viajar','¿Qué lugares quieres conocer?']];
const templateOf=k=>TEMPLATES.find(t=>t[0]===k);
const goalData=k=>{const t=templateOf(k),g=s.goals[k]||{};return {key:k,title:g.title||t?.[2]||'Objetivo',desc:g.desc||'',next:g.next||'',baseline:g.baseline||'',status:g.status||'En curso',category:g.category||t?.[1]||'Otros',metric:g.metric??t?.[4]??''}};
const goalList=()=>Object.keys(s.goals).map(goalData);

let tab='hoy',metricShown='km',yearShown=String(new Date().getFullYear()),targetYear=yearShown,diaryView='diario',onboarding=false;
function resetViews(){tab='hoy';diaryView='diario';onboarding=false;$('#view').replaceChildren();closeSheet();$('#importFile').value='';$('#trainingFile').value='';$('#toast').style.display='none';$('#toast').replaceChildren();undo=null}
function showApp(on){for(const q of ['main','nav','#fab'])$(q).hidden=!on}

const runs=()=>[...s.activities.filter(a=>a.sport==='run'),...s.logs.filter(l=>l.type==='km').map(l=>({id:l.id,date:l.date,km:l.value,sec:0,sport:'run',log:true}))];
/** Registros de un indicador. Carrera y gimnasio suman también los entrenamientos importados. */
function series(type){
  if(type==='km')return runs().map(r=>({id:r.id,date:r.date,value:r.km}));
  const logs=s.logs.filter(l=>l.type===type);
  return type==='gym'?[...logs,...s.activities.filter(a=>a.sport==='gym').map(a=>({id:a.id,date:a.date,value:1}))]:logs;
}
const inYear=(type,y)=>series(type).filter(x=>x.date.startsWith(y)&&x.date<=day());
const total=(type,y)=>{const l=inYear(type,y),t=l.reduce((a,x)=>a+x.value,0);return M[type][2]?(l.length?t/l.length:null):t};
const targetsFor=y=>s.targetsByYear[y]||{};

function rumbo(type,y,title=true){
  const target=targetsFor(y)[type],[label,unit]=M[type],done=total(type,y),p=Training.yearProgress(done,target,y,day());
  let text;
  if(p.state==='future')text=`Empieza ${p.starts===1?'mañana':`en ${p.starts} días`}. Serán unos ${fmt(target/(365.25/7))} ${unit} por semana.`;
  else if(done>=target)text='<span class="ok">Meta conseguida.</span>';
  else if(p.state==='closed')text=`El año terminó con el ${fmt(p.percent,0)} % de la meta.`;
  else text=(p.delta>=0?`<span class="ok">${fmt(p.delta)} ${unit} por delante</span> de tu ritmo.`:`${fmt(-p.delta)} ${unit} por detrás de tu ritmo.`)+` Necesitas ${fmt(p.weekly)} ${unit} por semana.`;
  return `<div class="rumbo">${title?`<div class="title"><h3>${label}</h3><span class="num soft">${p.state==='future'?'':fmt(done)+' de '}${fmt(target)} ${unit}</span></div>`:''}
  <div class="track" role="img" aria-label="${label}: ${fmt(done)} de ${fmt(target)} ${unit}${p.state==='active'?`; hoy tocaría ir por ${fmt(p.expected)}`:''}"><i style="width:${Math.min(100,done/target*100)}%"></i>${p.state==='active'?`<b style="left:${p.marker}%"></b>`:''}</div>
  <p class="soft">${text}</p></div>`;
}
function rumboYear(){const y=String(new Date().getFullYear()),next=String(Number(y)+1);return Object.keys(targetsFor(y)).length?y:Object.keys(targetsFor(next)).length?next:null}
const heading=(title,sub,button='')=>`<header class="top"><div><h1>${title}</h1>${sub?`<p class="soft">${sub}</p>`:''}</div>${button}</header>`;
const discard=(kind,id,label)=>`<button class="icon quiet" data-act="remove" data-kind="${kind}" data-id="${esc(id)}" aria-label="Eliminar ${esc(label)}">${svg('<path d="M6 6l12 12M18 6L6 18"/>')}</button>`;
const options=(list,sel)=>list.map(([v,l])=>`<option value="${esc(v)}" ${String(v)===String(sel)?'selected':''}>${esc(l)}</option>`).join('');

function viewWelcome(){return heading('¿Hacia dónde vas?','Elige lo que quieras mejorar. Podrás cambiarlo cuando quieras.')+
  `<form id="welcomeform"><div class="chips">${TEMPLATES.map(t=>`<label><input type="checkbox" name="goal" value="${esc(t[0])}"><span>${esc(t[2])}</span></label>`).join('')}</div><p class="error" role="status"></p><button class="primary">Crear mis objetivos</button></form>
  <section class="block panel"><h3>¿Ya tenías objetivos?</h3><p class="soft">Importa tu hoja de ruta o una copia cifrada de NORTE.</p><div class="actions"><button data-act="import">Importar archivo</button></div></section>`}

function habitRow(h){
  const checked=!!s.checks[day()]?.[h.id],week=Array.from({length:7},(_,i)=>Training.addDays(day(),i-6)),n=week.filter(d=>s.checks[d]?.[h.id]).length;
  return `<li><label class="line check"><input type="checkbox" data-check="${esc(h.id)}" ${checked?'checked':''}><i></i><span class="grow"><span>${esc(h.text)}</span></span><span class="dots" role="img" aria-label="${n} de los últimos 7 días">${week.map(d=>`<b class="${s.checks[d]?.[h.id]?'on':''}"></b>`).join('')}</span></label></li>`}
function viewToday(){
  const t=day(),focus=s.focus[t],habits=s.habitList.filter(h=>!h.archived),tasks=s.tasks.filter(x=>x.date===t),late=s.tasks.filter(x=>x.date<t&&!s.checks[x.date]?.[x.id]&&daysTo(x.date)>=-30),next=s.milestones.filter(m=>!s.closed[m.id]&&m.date>=t).sort((a,b)=>a.date.localeCompare(b.date))[0],y=rumboYear();
  const date=showDate(t,{weekday:'long',day:'numeric',month:'long'});
  const box=(x,d)=>`<li class="line"><label class="line check grow"><input type="checkbox" data-check="${esc(x.id)}" data-date="${d}" ${s.checks[d]?.[x.id]?'checked':''}><i></i><span class="grow"><span>${esc(x.text)}</span>${d<t?`<span class="soft"> (${inDays(d)})</span>`:''}</span></label>${discard('tasks',x.id,x.text)}</li>`;
  const pick=dailyPick(t);
  return heading('Hoy',date[0].toUpperCase()+date.slice(1),`<button class="icon" data-act="settings" aria-label="Ajustes">${ICON.gear}</button>`)+
  `<figure class="hero"><img src="${pick.photo}" alt=""><figcaption>${esc(pick.phrase)}</figcaption></figure>
  <form id="focusform" class="focus"><p>Tu prioridad de hoy</p>${focus&&!viewToday.edit?`<h2>${esc(focus)}</h2><div class="actions"><button type="button" class="plain" data-act="editFocus">Cambiar</button></div>`:`<h2>¿Qué merece tu atención?</h2><div class="inline"><input name="focus" aria-label="Prioridad de hoy" maxlength="180" required value="${esc(focus)}" placeholder="Una sola cosa"><button>Fijar</button></div>`}</form>
  ${bodyToday()}${backupDue()?`<div class="note warn"><h3>Guarda una copia de tus datos</h3><p class="soft">${s.lastExport?`La última es del ${showDate(s.lastExport)}.`:'Aún no tienes ninguna.'} Si borras la app o el navegador, se pierde todo.</p><button class="plain" data-act="export">Exportar copia cifrada</button></div>`:''}
  <section class="block"><div class="head"><h2>Hábitos</h2><button class="plain" data-act="habits">Editar</button></div>${habits.length?`<ul class="list">${habits.map(habitRow).join('')}</ul>`:'<p class="soft">Añade uno o dos hábitos pequeños que quieras repetir.</p>'}</section>
  <section class="block"><div class="head"><h2>Tareas</h2></div>${tasks.length||late.length?`<ul class="list">${late.map(x=>box(x,x.date)).join('')}${tasks.map(x=>box(x,t)).join('')}</ul>`:''}<form id="addtask" class="inline"><input name="text" aria-label="Nueva tarea para hoy" placeholder="Nueva tarea para hoy" required maxlength="160"><button>Añadir</button></form></section>
  ${y?`<section class="block"><div class="head"><h2>Rumbo ${y}</h2><button class="plain" data-tab="progreso">Ver todo</button></div>${Object.keys(targetsFor(y)).slice(0,3).map(k=>rumbo(k,y)).join('')}</section>`:''}
  ${next?`<section class="block"><div class="head"><h2>Próxima fecha</h2></div><div class="line"><div class="grow"><h3>${esc(next.title)}</h3><p class="soft">${showDate(next.date)}</p></div><span class="num">${inDays(next.date)}</span></div></section>`:''}`}

function viewGoals(){
  const goals=goalList(),y=targetYear,active=Object.keys(targetsFor(y)),dates=s.milestones.slice().sort((a,b)=>a.date.localeCompare(b.date));
  const groups=CATEGORIES.map(c=>[c,goals.filter(g=>(CATEGORIES.includes(g.category)?g.category:'Otros')===c)]).filter(([,l])=>l.length);
  return heading('Objetivos',goals.length?plural(goals.filter(g=>g.status==='En curso').length,'objetivo en curso','objetivos en curso'):'',`<button data-act="newGoal">Añadir</button>`)+
  (groups.length?groups.map(([c,l],i)=>`<section class="${i?'block':''}"><h2 class="head">${c}</h2><ul class="list">${l.map(g=>`<li><button class="line" data-act="goal" data-id="${esc(g.key)}"><span class="grow"><h3>${esc(g.title)}</h3>${g.next?`<span class="soft">${esc(g.next)}</span>`:''}</span>${g.status==='En curso'?'':`<span class="soft">${esc(g.status)}</span>`}</button></li>`).join('')}</ul></section>`).join(''):'<p class="soft">Todavía no tienes objetivos. Añade el primero.</p>')+
  `<section class="block"><div class="head"><h2>Metas de ${y}</h2><button class="plain" data-act="targets">Editar</button></div>${active.length?active.map(k=>rumbo(k,y)).join(''):'<p class="soft">Pon una cifra anual a lo que quieras medir, por ejemplo kilómetros o libros.</p>'}</section>
  <section class="block"><div class="head"><h2>Fechas</h2><button class="plain" data-act="milestone">Añadir</button></div>${dates.length?`<ul class="list">${dates.map(m=>`<li class="line"><label class="line check grow"><input type="checkbox" data-close="${esc(m.id)}" ${s.closed[m.id]?'checked':''}><i></i><span class="grow"><span>${esc(m.title)}</span><br><span class="soft">${showDate(m.date)}, ${inDays(m.date)}</span></span></label>${discard('milestones',m.id,m.title)}</li>`).join('')}</ul>`:'<p class="soft">Apunta carreras, entregas o viajes con fecha.</p>'}</section>`}

const SPORTS={run:'Carrera',ride:'Bicicleta',swim:'Natación',gym:'Gimnasio',hike:'Caminata',other:'Otro'};
function raceText(r,p){
  const need=r.sec?`Para lograrlo necesitas ir a ${Training.fmtPace(r.sec/r.km)}. `:'';
  if(!p)return need+`Falta una carrera reciente, con tiempo, de al menos ${fmt(Math.max(5,r.km/4))} km para estimar tu marca.`;
  const est=`Tu mejor referencia reciente (${fmt(p.from.km)} km el ${showDate(p.from.date,{day:'numeric',month:'short'})}) apunta a <b class="num">${Training.fmtTime(p.sec)}</b>. `;
  if(!r.sec)return est;
  const gap=p.sec-r.sec;return need+est+(gap<=0?'<span class="ok">Estás en tiempos de conseguirlo.</span>':`Te faltan unos ${Math.ceil(gap/r.km)} segundos por kilómetro.`)}
// Datos corporales de COROS
function bodyAdvice(b){const r=parseFloat(b.recovery);return Number.isNaN(r)?'':r<40?'COROS te ve poco recuperado. Si tocaba entrenar fuerte, valora dejarlo suave.':r<70?'Recuperación a medias. Un día suave encaja mejor que uno exigente.':'Según COROS, estás recuperado para entrenar con normalidad.'}
function bodyFacts(b,keys){
  const rows=[...Coros.FACTS.filter(([k])=>keys.includes(k)&&b[k]).map(([k,l])=>[l,b[k]])];
  if(keys.includes('sleep')&&b.sleep)rows.push([b.sleepDate===day()?'Sueño de anoche':`Sueño, ${showDate(b.sleepDate,{day:'numeric',month:'short'})}`,`${Math.floor(b.sleep)} h ${Math.round(b.sleep%1*60)} min`]);
  if(keys.includes('hrv')&&b.hrv)rows.push(['Variabilidad (VFC)',b.hrv+' ms']);
  return rows.length?`<dl class="facts">${rows.map(([l,v])=>`<div><dt>${esc(l)}</dt><dd>${esc(String(v).replace('.',','))}</dd></div>`).join('')}</dl>`:''}
function bodyToday(){
  const b=s.coros?.body;if(!b||b.date!==day())return '';const facts=bodyFacts(b,['recovery','sleep','hrv']);
  return facts?`<section class="block"><div class="head"><h2>Cómo estás</h2><button class="plain" data-tab="entreno">Ver más</button></div>${facts}<p class="soft" style="margin-top:10px">${bodyAdvice(b)}</p></section>`:''}
function corosPanel(){
  const c=s.coros;
  if(!c?.access)return `<div class="panel"><h3>${c?'Vuelve a conectar COROS':'Conecta tu COROS'}</h3><p class="soft">Tus entrenamientos, tu sueño y tu recuperación llegarán solos cada vez que abras NORTE.</p><div class="actions"><button class="primary" data-act="corosInfo">Conectar COROS</button></div></div>`;
  const b=c.body,facts=b?bodyFacts(b,['recovery','full','sleep','hrv','vo2','level','tpace','thr','p10','p21','p42','load','ratio']):'';
  return facts?`<section class="block" style="margin-bottom:34px"><h2>Tu cuerpo, según COROS</h2>${facts}<p class="soft" style="margin-top:10px">Datos del ${showDate(b.date)}. Son estimaciones del reloj, no un diagnóstico.</p></section>`:''}
function corosSub(){const c=s.coros;return !c?.access?'':Coros.busy?'Actualizando desde COROS…':c.last?`COROS, actualizado ${c.last.slice(0,10)===new Date().toISOString().slice(0,10)?'a las '+new Date(c.last).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}):'el '+showDate(Training.localDay(new Date(c.last)))}`:'COROS conectado'}
function sheetCoros(){openSheet('Conectar COROS',`<p>Se abrirá la página de COROS. Inicia sesión allí y acepta: NORTE nunca ve tu contraseña.</p><ul class="plainlist"><li>NORTE leerá entrenamientos, sueño, variabilidad y recuperación.</li><li>El permiso y los datos se guardan cifrados en este dispositivo.</li><li>El permiso de COROS es único e incluye crear entrenamientos. NORTE no lo usa.</li><li>Al volver, te pedirá tu contraseña de NORTE.</li></ul><p class="error" role="status"></p><div class="actions"><button class="primary" data-act="corosConnect">Ir a COROS</button><button data-act="closeSheet">Ahora no</button></div>`)}
function sheetCorosReport(){openSheet('Informe técnico',Coros.samples.length?`<p>Muestra la forma de las respuestas de COROS, con todas las cifras cambiadas por ceros. Revísalo antes de compartirlo.</p><label for="prompt2">Informe</label><textarea id="prompt2" readonly rows="12">${esc(Coros.samples.join('\n\n---\n'))}</textarea><div class="actions"><button class="primary" data-act="closeSheet">Cerrar</button></div>`:`<p>Actualiza COROS desde Entreno y vuelve aquí. El informe no se guarda.</p><div class="actions"><button class="primary" data-act="closeSheet">Entendido</button></div>`)}
function viewTraining(){
  const t=day(),list=runs(),y=String(new Date().getFullYear()),target=targetsFor(y).km?y:targetsFor(String(Number(y)+1)).km?String(Number(y)+1):null;
  const importer=s.coros?.access?`<button data-act="corosSync" ${Coros.busy?'disabled':''}>Actualizar</button>`:`<button data-act="importTraining">Importar</button>`;
  if(!s.activities.length&&!list.length)return heading('Entreno',corosSub(),importer)+corosPanel()+`<div class="panel"><h3>Trae tus entrenamientos</h3><p class="soft">NORTE los comparará con tus metas de kilómetros y con las carreras que prepares.</p><div class="actions"><button data-act="importTraining">Importar archivos</button><button data-act="log" data-type="km">Apuntar a mano</button></div></div><div class="note"><h3>De dónde sacarlos</h3><p class="soft">Todo el historial: en la web de Strava, Ajustes, Mi cuenta, Descargar o eliminar tu cuenta, solicita tu archivo. No hace falta eliminar nada. Importa el fichero activities.csv.</p><p class="soft">Un entrenamiento: expórtalo como FIT, TCX o GPX desde COROS o Strava.</p></div>`+races(list,t);
  const w=Training.weeks(list,t),max=Math.max(1,...w.map(x=>x.km)),sum=Training.summary(list,t);
  const load=sum.change===null?'Con cuatro semanas de registros podré comparar tu carga.':sum.change>.3?`Has corrido un ${fmt(sum.change*100,0)} % más que tu media de las cuatro semanas anteriores. Si no estaba previsto, valora aflojar.`:sum.change<-.3?`Has corrido un ${fmt(-sum.change*100,0)} % menos que tu media. Puede ser descanso o una semana complicada.`:'Vas en línea con tus cuatro semanas anteriores.';
  const pace=sum.pace&&sum.previousPace?Math.round(sum.pace-sum.previousPace):null;
  return heading('Entreno',corosSub(),importer)+corosPanel()+
  `<p class="big">${fmt(sum.week)} <small>km en 7 días</small></p>
  <ul class="bars" aria-label="Kilómetros por semana">${w.map((x,i)=>`<li class="${i===w.length-1?'now':''}"><span>${x.km?fmt(x.km,0):''}</span><i style="height:${x.km/max*76}%"></i><span>${showDate(x.from,{day:'numeric',month:'numeric'})}</span></li>`).join('')}</ul>
  <div class="note ${sum.change>.3?'warn':''}"><p>${load}</p></div>
  <h2 style="margin-top:34px">Últimas 4 semanas</h2><dl class="facts"><div><dt>Media semanal previa</dt><dd>${fmt(sum.base)} km</dd></div><div><dt>Tirada más larga</dt><dd>${sum.longest?fmt(sum.longest)+' km':'Sin datos'}</dd></div><div><dt>Ritmo medio</dt><dd>${sum.pace?Training.fmtPace(sum.pace):'Sin tiempos'}</dd></div><div><dt>Frente al mes anterior</dt><dd>${pace===null?'Sin datos':pace===0?'Igual':Math.abs(pace)+' s '+(pace<0?'más rápido':'más lento')}</dd></div></dl>
  ${target?`<section class="block"><h2>Meta de ${target}</h2>${rumbo('km',target)}</section>`:''}${races(list,t)}
  <section class="block"><h2 class="head">Últimos entrenamientos</h2><ul class="list">${[...s.activities,...s.logs.filter(l=>l.type==='km').map(l=>({...l,km:l.value,sec:0,sport:'run',log:true}))].sort((a,b)=>(b.start||b.date).localeCompare(a.start||a.date)).slice(0,25).map(a=>`<li class="line"><span class="grow"><h3>${esc(a.name||SPORTS[a.sport])}</h3><span class="soft">${showDate(a.date)}${a.sec&&a.sport==='run'&&a.km?', '+Training.fmtPace(a.sec/a.km):''}${a.hr?`, ${a.hr} ppm`:''}${a.elev?`, ${fmt(a.elev,0)} m+`:''}${a.effort?`, esfuerzo ${a.effort}/10`:''}</span></span><span class="num">${a.km?fmt(a.km,2)+' km':Training.fmtTime(a.sec)}</span>${discard(a.log?'logs':'activities',a.id,'entrenamiento')}</li>`).join('')}</ul></section>`}
function races(list,t){const l=s.races.slice().sort((a,b)=>(a.date||'9').localeCompare(b.date||'9'));
  return `<section class="block"><div class="head"><h2>Carreras que preparas</h2><button class="plain" data-act="race">Añadir</button></div>${l.length?`<ul class="list">${l.map(r=>`<li><div class="line"><button class="line grow" data-act="race" data-id="${esc(r.id)}"><span class="grow"><h3>${esc(r.name)}</h3><span class="soft">${fmt(r.km,2)} km${r.sec?`, objetivo ${Training.fmtTime(r.sec)}`:''}. ${r.date?`${showDate(r.date)}, ${inDays(r.date)}`:'Sin fecha'}</span></span></button>${discard('races',r.id,r.name)}</div>${r.date&&r.date<t?'':`<p style="padding:0 0 16px">${raceText(r,Training.predict(list,r.km,t))}</p>`}</li>`).join('')}</ul><p class="soft" style="margin-top:12px">Las marcas son estimaciones con la fórmula de Riegel. No tienen en cuenta desnivel, calor ni fatiga.</p>`:'<p class="soft">Añade una carrera con tu tiempo objetivo y te diré a qué distancia estás.</p>'}</section>`}

const PAIRS=[['sleep','km'],['sleep','phone'],['phone','english'],['phone','book'],['quiet','speech']];
function viewProgress(){
  const type=metricShown,[label,unit,avg]=M[type],list=inYear(type,yearShown),value=total(type,yearShown),years=[...new Set([String(new Date().getFullYear()),yearShown,...Object.keys(M).flatMap(k=>series(k).map(x=>x.date.slice(0,4)))])].sort().reverse();
  const months=Array.from({length:12},(_,i)=>{const l=list.filter(x=>Number(x.date.slice(5,7))===i+1),t=l.reduce((a,x)=>a+x.value,0);return avg?(l.length?t/l.length:0):t}),max=Math.max(1e-9,...months),now=yearShown===day().slice(0,4)?Number(day().slice(5,7))-1:-1;
  const from=Training.addDays(day(),-89),links=PAIRS.map(([a,b])=>[a,b,Training.correlation(series(a).filter(x=>x.date>=from&&x.date<=day()),series(b).filter(x=>x.date>=from&&x.date<=day()))]).filter(([,,c])=>c.r!==null&&Math.abs(c.r)>=.3);
  return heading('Progreso')+`<div class="two"><div><label for="metricShown" style="margin-top:0">Qué quieres ver</label><select id="metricShown">${options(Object.entries(M).map(([k,m])=>[k,m[0]]),type)}</select></div><div><label for="yearShown" style="margin-top:0">Año</label><select id="yearShown">${options(years.map(y=>[y,y]),yearShown)}</select></div></div>
  <p class="big" style="margin-top:28px">${list.length?fmt(value):'0'} <small>${unit}${avg?' de media':''}</small></p>
  ${targetsFor(yearShown)[type]?rumbo(type,yearShown,false):''}
  <ul class="bars" aria-label="${label} por mes">${months.map((v,i)=>`<li class="${i===now?'now':''}"><span>${v?fmt(v,v<10?1:0):''}</span><i style="height:${v/max*76}%"></i><span>${'EFMAMJJASOND'[i]}</span></li>`).join('')}</ul>
  <section class="block"><div class="head"><h2>Registros</h2><button class="plain" data-act="log" data-type="${type}">Añadir</button></div>${list.length?`<ul class="list">${list.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,20).map(x=>`<li class="line"><span class="grow">${showDate(x.date)}</span><span class="num">${fmt(x.value,2)} ${unit}</span>${discard(s.logs.some(l=>l.id===x.id)?'logs':'activities',x.id,'registro')}</li>`).join('')}</ul>`:`<p class="soft">Sin registros en ${yearShown}.</p>`}</section>
  <section class="block"><h2 class="head">Relaciones</h2>${links.length?`<ul class="list">${links.map(([a,b,c])=>`<li class="line"><span class="grow">Con más ${M[a][0].toLowerCase()} suele haber ${c.r>0?'más':'menos'} ${M[b][0].toLowerCase()}<br><span class="soft">${c.n} días comparados</span></span><span class="num">${fmt(c.r,2)}</span></li>`).join('')}</ul><p class="soft" style="margin-top:10px">Que dos datos coincidan no significa que uno cause el otro.</p>`:'<p class="soft">Cuando tengas al menos 14 días con dos datos a la vez, aquí verás si van unidos.</p>'}</section>`}

const FOCUS_MODES={'Revisar mi semana':'Hagamos balance. Empieza por lo que más me ocupe, no supongas resultados y ayúdame a elegir dos o tres prioridades.','Revisar mis entrenamientos':'Analiza mis entrenamientos frente a mis carreras y metas. Señala riesgos de sobrecarga y qué datos faltan. No sustituyes a un entrenador ni a un médico.','Cuestionar una decisión':'Cuestiona mis supuestos, busca alternativas y dime qué evidencia me haría cambiar de opinión.','Practicar inglés':'Pídeme explicar un reto reciente en inglés y corrige claridad, vocabulario y gramática sin interrumpir demasiado.','Practicar oratoria':'Dame un tema para un minuto, ayúdame a estructurarlo y pide mi transcripción antes de evaluar.'};
function weekFacts(){
  const from=Training.addDays(day(),-6),recent=l=>l.filter(x=>x.date>=from&&x.date<=day()),days=Array.from({length:7},(_,i)=>Training.addDays(from,i)),facts=[];
  const km=recent(runs());if(km.length)facts.push(`${fmt(km.reduce((a,r)=>a+r.km,0))} km en ${plural(km.length,'carrera','carreras')}`);
  for(const k of ['gym','saving','book','english','speech','ia','quiet']){const v=recent(series(k)).reduce((a,x)=>a+x.value,0);if(v)facts.push(`${M[k][0]}: ${fmt(v)} ${M[k][1]}`)}
  for(const h of s.habitList.filter(h=>!h.archived)){const n=days.filter(d=>s.checks[d]?.[h.id]).length;if(n)facts.push(`${h.text}: ${plural(n,'día','días')}`)}
  const done=recent(s.tasks).filter(t=>s.checks[t.date]?.[t.id]).length;if(done)facts.push(plural(done,'tarea terminada','tareas terminadas'));
  return facts}
function viewDiary(){
  const seg=`<div class="seg">${[['diario','Diario'],['revision','Semana'],['decisiones','Decisiones']].map(([k,l])=>`<button data-act="diary" data-id="${k}" aria-pressed="${diaryView===k}">${l}</button>`).join('')}</div>`;
  if(diaryView==='revision'){const f=weekFacts();return heading('Diario')+seg+`<h2>Tus últimos 7 días</h2>${f.length?`<ul class="list" style="margin-top:12px">${f.map(x=>`<li class="line">${esc(x)}</li>`).join('')}</ul>`:'<p class="soft" style="margin-top:8px">No hay registros esta semana. Eso no significa que no hicieras nada.</p>'}
    <form id="reviewform"><label for="reviewtext">¿Qué es lo que más te ocupa? ¿Qué quieres mantener o cambiar?</label><textarea id="reviewtext" name="text" required maxlength="15000"></textarea><label for="reviewnext">Lo más importante de la próxima semana</label><input id="reviewnext" name="next" maxlength="500"><div class="actions"><button class="primary">Guardar revisión</button></div></form>
    <section class="block"><h2>Llevarlo a una IA</h2><p class="soft" style="margin-top:6px">NORTE prepara el texto y tú decides dónde pegarlo. No se envía nada.</p><form id="mentorform"><label for="mentormode">Para qué</label><select id="mentormode" name="mode">${Object.keys(FOCUS_MODES).map(k=>`<option>${k}</option>`).join('')}</select><label for="mentorq">Tu pregunta</label><textarea id="mentorq" name="question" maxlength="3000"></textarea><div class="chips">${[['goals','Objetivos'],['training','Entrenamientos'],['logs','Registros'],['journal','Diario']].map(([k,l])=>`<label><input type="checkbox" name="${k}"><span>Incluir ${l.toLowerCase()}</span></label>`).join('')}</div><button>Preparar texto</button></form><div id="promptbox" hidden><label for="prompt">Revísalo antes de compartirlo</label><textarea id="prompt" readonly rows="8"></textarea><div class="actions"><button class="primary" data-act="copyPrompt">Copiar</button></div></div></section>`}
  if(diaryView==='decisiones')return heading('Diario')+seg+`<form id="decisionform"><label for="dtitle" style="margin-top:0">Decisión</label><input id="dtitle" name="title" required maxlength="160"><label for="dreason">Alternativas y motivos</label><textarea id="dreason" name="reason" required maxlength="3000"></textarea><label for="dreview">¿Cuándo sabrás si acertaste?</label><input id="dreview" name="review" type="date" min="${day()}" value="${Training.addDays(day(),30)}" required><p class="error" role="status"></p><button class="primary">Guardar decisión</button></form>
    ${s.decisions.slice().reverse().map(d=>`<article class="panel"><h3>${esc(d.title)}</h3><p class="soft">Revisar el ${showDate(d.review)}${d.review<=day()&&!d.outcome?'. Ya toca.':''}</p><p class="entry">${esc(d.reason)}</p><form class="outcomeform" data-id="${esc(d.id)}"><label>Qué pasó y qué aprendiste<textarea name="outcome" maxlength="3000" style="margin-top:6px;font-weight:400">${esc(d.outcome)}</textarea></label><div class="actions"><button>Guardar resultado</button>${discard('decisions',d.id,d.title)}</div></form></article>`).join('')}`;
  return heading('Diario')+seg+`<form id="journalform"><textarea name="text" aria-label="Nueva entrada" required maxlength="15000" placeholder="¿Qué ha ido bien? ¿Qué te cuesta? ¿Qué viene después?"></textarea><div class="inline"><input name="next" aria-label="Próxima acción" maxlength="500" placeholder="Próxima acción (opcional)"><button class="primary">Guardar</button></div></form>
    <section class="block">${s.journal.length?`<ul class="list">${s.journal.slice().reverse().map(j=>`<li class="line" style="align-items:flex-start"><article class="grow"><h3>${showDate(j.date)}${j.type&&j.type!=='Reflexión'?`, ${esc(j.type.toLowerCase())}`:''}</h3><p class="entry">${esc(j.text)}</p>${j.next?`<p class="soft" style="margin-top:6px">Siguiente: ${esc(j.next)}</p>`:''}</article>${discard('journal',j.id,'entrada')}</li>`).join('')}</ul>`:'<p class="soft">Solo tú puedes leer lo que escribas aquí.</p>'}</section>`}

function viewSettings(){return heading('Ajustes','',`<button data-tab="hoy">Listo</button>`)+
  `<h2>Copias de seguridad</h2><p class="soft" style="margin-top:6px">${s.lastExport?`Última copia: ${showDate(s.lastExport)}.`:'Aún no tienes ninguna copia.'} Tus datos solo están en este dispositivo: si eliminas NORTE de la pantalla de inicio, se borran.</p><div class="actions"><button class="primary" data-act="export">Exportar copia cifrada</button><button data-act="import">Importar</button></div>
  <section class="block"><h2>Seguridad</h2><p class="soft" style="margin-top:6px">NORTE se cierra tras 5 minutos sin uso.</p><div class="actions"><button data-act="password">Cambiar contraseña</button><button data-act="lock">Cerrar ahora</button></div></section>
  <section class="block"><h2>Entrenamientos</h2><p class="soft" style="margin-top:6px">Importa FIT, TCX, GPX o el activities.csv de Strava. Puedes repetir la importación: los duplicados se descartan.</p><div class="actions"><button data-act="importTraining">Importar archivos</button></div></section>
  <section class="block"><h2>COROS</h2>${s.coros?.access?`<p class="soft" style="margin-top:6px">Conectado. NORTE se actualiza al abrirlo si ha pasado más de una hora.</p><div class="actions"><button data-act="corosReport">Informe técnico</button><button class="danger" data-act="corosOff">Desconectar</button></div>`:`<p class="soft" style="margin-top:6px">Recibe tus entrenamientos, sueño y recuperación sin importar archivos.</p><div class="actions"><button data-act="corosInfo">Conectar COROS</button></div>`}</section>
  <section class="block"><h2>Avisos en el calendario</h2><p class="soft" style="margin-top:6px">Descarga dos avisos que se repiten y ábrelos con Calendario.</p><form id="reminderform"><div class="two"><div><label for="dailytime">Cada día</label><input id="dailytime" name="dailytime" type="time" value="20:00" required></div><div><label for="monthlytime">Día 1 de cada mes</label><input id="monthlytime" name="monthlytime" type="time" value="19:00" required></div></div><p class="error" role="status"></p><button>Descargar avisos</button></form></section>
  <p class="soft" style="margin-top:36px">NORTE 1.2.1. Sin rastreadores ni servidores propios. Solo se conecta con COROS si tú lo activas. Fotos de dominio público o CC0 de Wikimedia Commons, la mayoría de parques nacionales de Estados Unidos.</p>`}
function backupDue(){if(!s.logs.length&&!s.journal.length&&!s.activities.length&&!Object.keys(s.goals).length)return false;return !s.lastExport||daysTo(s.lastExport)<-30}

const VIEWS={hoy:viewToday,objetivos:viewGoals,entreno:viewTraining,progreso:viewProgress,diario:viewDiary,ajustes:viewSettings};
function render(){
  if(!unlocked)return;
  const empty=!Object.keys(s.goals).length&&!s.logs.length&&!s.journal.length&&!s.activities.length&&!s.tasks.length&&!s.habitList.length&&!onboarding;
  $('nav').innerHTML=TABS.map(([k,l])=>`<button data-tab="${k}" ${k===tab?'aria-current="page"':''}>${ICON[k]}<span>${l}</span></button>`).join('');
  $('#fab').innerHTML=ICON.plus;$('nav').hidden=empty;$('#fab').hidden=empty||!['hoy','entreno'].includes(tab);
  $('#view').innerHTML=(storeOK?'':'<div class="note warn" style="margin:0 0 20px"><p>No se están guardando los cambios. Exporta una copia desde Ajustes.</p></div>')+(empty?viewWelcome():VIEWS[tab]());
  restoreDrafts();
  if(tab==='hoy')new Image().src=dailyPick(Training.addDays(day(),1)).photo;
}

// Hojas inferiores
function openSheet(title,body){const d=$('#sheet');d.innerHTML=`<div class="head"><h2 id="sheetTitle">${title}</h2><button class="plain" data-act="closeSheet">Cerrar</button></div>${body}`;if(!d.open)d.showModal();d.scrollTop=0;restoreDrafts()}
function closeSheet(){const d=$('#sheet');if(d.open)d.close();d.replaceChildren()}
const errorLine='<p class="error" role="status"></p>';
function sheetLog(type=metricShown){
  const run=type==='km',[,unit,avg]=M[type];
  openSheet('Registrar',`<form id="logform"><label for="logtype" style="margin-top:0">Qué</label><select id="logtype" name="type">${options(Object.entries(M).map(([k,m])=>[k,m[0]]),type)}</select>
  <div class="two"><div><label for="logvalue">${run?'Distancia (km)':avg?`Total del día (${unit})`:`Cantidad (${unit})`}</label><input id="logvalue" name="value" inputmode="decimal" autocomplete="off" required value="${type==='gym'?'1':''}"></div><div><label for="logdate">Fecha</label><input id="logdate" name="date" type="date" max="${day()}" value="${day()}" required></div></div>
  ${run?`<div class="two"><div><label for="logtime">Tiempo (opcional)</label><input id="logtime" name="time" inputmode="text" autocomplete="off" placeholder="45:30"></div><div><label for="logeffort">Esfuerzo</label><select id="logeffort" name="effort"><option value="">Sin indicar</option>${options([[2,'Muy suave'],[4,'Suave'],[6,'Medio'],[8,'Duro'],[10,'Máximo']])}</select></div></div>`:''}${errorLine}<button class="primary">Guardar</button></form>`)}
function sheetGoal(key){
  const g=key?goalData(key):{title:'',desc:'',next:'',baseline:'',status:'En curso',category:'Otros',metric:''},hint=key&&templateOf(key)?.[3];
  openSheet(key?'Objetivo':'Nuevo objetivo',`<form ${key?`class="goalform" data-id="${esc(key)}"`:'id="newgoal"'}><label for="gtitle" style="margin-top:0">Objetivo</label><input id="gtitle" name="title" required maxlength="120" value="${esc(g.title)}"><label for="gdesc">Por qué y hasta dónde</label><textarea id="gdesc" name="desc" maxlength="3000" placeholder="${esc(hint||'')}">${esc(g.desc)}</textarea><label for="gnext">Siguiente paso</label><textarea id="gnext" name="next" maxlength="1200" style="min-height:76px">${esc(g.next)}</textarea><label for="gbase">Punto de partida</label><textarea id="gbase" name="baseline" maxlength="3000" style="min-height:76px">${esc(g.baseline)}</textarea>
  <div class="two"><div><label for="gstatus">Estado</label><select id="gstatus" name="status">${options(STATUSES.map(x=>[x,x]),g.status)}</select></div><div><label for="gcat">Categoría</label><select id="gcat" name="category">${options(CATEGORIES.map(x=>[x,x]),g.category)}</select></div></div>${errorLine}<div class="actions"><button class="primary">Guardar</button>${key?`<button type="button" class="danger" data-act="remove" data-kind="goals" data-id="${esc(key)}">Eliminar</button>`:''}</div></form>`)}
function sheetHabits(){openSheet('Hábitos',`<ul class="list">${s.habitList.filter(h=>!h.archived).map(h=>`<li><form class="habitform inline" data-id="${esc(h.id)}" style="margin:10px 0"><input name="text" aria-label="Hábito" maxlength="120" required value="${esc(h.text)}"><button>Guardar</button>${discard('habitList',h.id,h.text)}</form></li>`).join('')}</ul><form id="newhabit" class="inline" style="margin-top:20px"><input name="text" aria-label="Nuevo hábito" maxlength="120" required placeholder="Leer 10 minutos"><button class="primary">Añadir</button></form>`)}
function sheetTargets(){
  const now=new Date().getFullYear(),years=[...new Set([now,now+1,...Object.keys(s.targetsByYear).map(Number)])].sort(),t=targetsFor(targetYear);
  openSheet('Metas del año',`<form id="targetform"><label for="targetYear" style="margin-top:0">Año</label><select id="targetYear">${options(years.map(y=>[y,y]),targetYear)}</select><div class="two" style="column-gap:14px">${YEARLY.map(k=>`<div><label for="t-${k}">${M[k][0]} (${M[k][1]})</label><input id="t-${k}" name="${k}" inputmode="decimal" autocomplete="off" value="${t[k]===undefined?'':String(t[k]).replace('.',',')}"></div>`).join('')}</div><p class="soft" style="margin-top:14px">Deja en blanco lo que no quieras medir.</p>${errorLine}<button class="primary">Guardar metas</button></form>`)}
function sheetMilestone(){openSheet('Nueva fecha',`<form id="milestoneform"><label for="mtitle" style="margin-top:0">Qué</label><input id="mtitle" name="title" required maxlength="200"><label for="mdate">Cuándo</label><input id="mdate" name="date" type="date" required value="${day()}">${errorLine}<button class="primary">Guardar</button></form>`)}
function sheetRace(id){
  const r=s.races.find(x=>x.id===id)||{name:'',km:'',date:'',sec:0},known=[['5','5 km'],['10','10 km'],['21.0975','Media maratón'],['42.195','Maratón']],custom=r.km!==''&&!known.some(([v])=>Number(v)===r.km);
  openSheet(id?'Carrera':'Nueva carrera',`<form id="raceform" data-id="${esc(id||'')}"><label for="rname" style="margin-top:0">Nombre</label><input id="rname" name="name" required maxlength="120" value="${esc(r.name)}"><label for="rdist">Distancia</label><select id="rdist" name="dist">${options([...known,['otra','Otra distancia']],custom?'otra':r.km||'21.0975')}</select><div id="rcustom" ${custom?'':'hidden'}><label for="rkm">Kilómetros</label><input id="rkm" name="km" inputmode="decimal" value="${custom?String(r.km).replace('.',','):''}"></div><div class="two"><div><label for="rdate">Fecha (si la sabes)</label><input id="rdate" name="date" type="date" value="${esc(r.date)}"></div><div><label for="rtime">Tiempo objetivo</label><input id="rtime" name="time" autocomplete="off" placeholder="1:30:00" value="${r.sec?Training.fmtTime(r.sec):''}"></div></div>${errorLine}<button class="primary">Guardar</button></form>`)}
