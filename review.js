'use strict';
// Semana frente a la anterior y relación entre descanso, hábitos y rendimiento.
const Review=(()=>{
  const T=typeof module!=='undefined'?require('./training.js'):Training,sum=l=>l.reduce((a,x)=>a+x,0),mean=l=>l.length?sum(l)/l.length:null;
  const DIR={sleep:[1,.4],habits:[1,10],mood:[1,1],energy:[1,1],stress:[-1,5],rhr:[-1,3]};
  /** Compara desde el lunes hasta hoy con los mismos días de la semana anterior. */
  function week(d,monday,today){
    const n=Math.min(7,Math.round((Date.parse(today)-Date.parse(monday))/864e5)+1),dates=Array.from({length:7},(_,i)=>T.addDays(monday,i)),active=(d.habits||[]).length;
    const per=(l,f=x=>x.value)=>{const m=new Map();for(const x of l||[])m.set(x.date,(m.get(x.date)||0)+f(x));return m},body=k=>new Map(Object.entries(d.days||{}).filter(([,v])=>v[k]>0).map(([a,v])=>[a,v[k]])),feel=k=>new Map(Object.entries(d.mood||{}).filter(([,v])=>v[k]).map(([a,v])=>[a,v[k]]));
    const share=new Map(Object.entries(d.checks||{}).filter(()=>active).map(([a,c])=>[a,d.habits.filter(h=>c[h.id]).length/active*100]).filter(x=>x[1]>0));
    // clave, grupo, etiqueta, valores por día, tipo
    const rows=[['km','Deporte','Carrera',per(d.runs,r=>r.km),'sum'],['time','Deporte','Tiempo activo',per(d.acts,a=>(a.sec||0)/3600),'sum'],['sleep','Descanso','Sueño por noche',new Map((d.sleep||[]).map(x=>[x.date,x.value])),'avg'],['stress','Descanso','Estrés medio',body('stress'),'avg'],['rhr','Descanso','Pulso en reposo',body('rhr'),'avg'],['mood','Día a día','Ánimo',feel('mood'),'avg'],['energy','Día a día','Energía',feel('energy'),'avg'],['habits','Día a día','Hábitos cumplidos',share,'share'],['tasks','Día a día','Tareas terminadas',per(d.tasks,()=>1),'sum'],['book','Crecer','Libros terminados',per(d.books,()=>1),'sum'],['saving','Crecer','Ahorro',per(d.saving),'sum'],['quiet','Crecer','Tiempo sin pantallas',per(d.quiet),'sum']]
      .map(([key,group,label,m,kind])=>{const take=off=>dates.slice(0,n).map(x=>m.get(T.addDays(x,off))),calc=l=>{const v=l.filter(x=>x!==undefined);return kind==='sum'?sum(v):kind==='share'?(v.length?sum(v)/n:null):mean(v)},a=take(0),b=take(-7),count=l=>l.filter(x=>x!==undefined).length;
        return {key,group,label,kind,value:calc(a),prev:calc(b),enough:kind==='share'?count(b)>0:Math.min(count(a),count(b))>=Math.min(3,n),bars:dates.map((x,i)=>i<n?m.get(x)??null:null)}}).filter(r=>r.value||r.value===0&&r.prev);
    const scored=rows.filter(r=>DIR[r.key]&&r.enough&&r.value!==null&&r.prev!==null).map(r=>({row:r,score:(r.value-r.prev)*DIR[r.key][0]/DIR[r.key][1]})).sort((a,b)=>b.score-a.score);
    return {days:n,rows,best:scored[0]?.score>=1?scored[0].row:null,worst:scored.at(-1)?.score<=-1?scored.at(-1).row:null,compared:scored.length>0};
  }
  const ranks=l=>{const o=l.map((v,i)=>[v,i]).sort((a,b)=>a[0]-b[0]),r=[];for(let i=0;i<o.length;){let j=i;while(j<o.length&&o[j][0]===o[i][0])j++;for(let k=i;k<j;k++)r[o[k][1]]=(i+j-1)/2;i=j}return r};
  const pearson=(x,y)=>{const a=mean(x),b=mean(y);let u=0,v=0,w=0;for(let i=0;i<x.length;i++){const p=x[i]-a,q=y[i]-b;u+=p*p;v+=q*q;w+=p*q}return u&&v?w/Math.sqrt(u*v):0};
  /** Correlación de rangos y probabilidad de verla por azar, barajando los datos con una semilla fija. */
  function relation(x,y,turns=1999){const a=ranks(x),b=ranks(y),r=pearson(a,b);let z=11,hit=0;for(let t=0;t<turns;t++){for(let i=b.length-1;i>0;i--){z=z*16807%2147483647;const j=z%(i+1);[b[i],b[j]]=[b[j],b[i]]}if(Math.abs(pearson(a,b))>=Math.abs(r)-1e-9)hit++}return {r,p:(hit+1)/(turns+1)}}
  const median=l=>{const a=l.slice().sort((x,y)=>x-y),h=a.length>>1;return a.length%2?a[h]:(a[h-1]+a[h])/2};
  /** Metros por latido de cada carrera frente a las de las tres semanas de alrededor, para separar el día de la mejora general. */
  function form(runs,today){
    const by=new Map();for(const r of runs)if(r.sec>0&&r.hr&&r.km>=4&&r.date<=today&&r.date>T.addDays(today,-180)&&(r.elev||0)/r.km<=20&&r.sec/r.km>=150&&r.sec/r.km<=600&&!(by.get(r.date)?.km>=r.km))by.set(r.date,r);
    const l=[...by.values()].map(r=>({date:r.date,e:r.km*1000/(r.sec/60*r.hr)}));
    return l.map(r=>{const near=l.filter(x=>x!==r&&Math.abs(Date.parse(x.date)-Date.parse(r.date))<=21*864e5);return near.length>=4?{date:r.date,value:(r.e/median(near.map(x=>x.e))-1)*100}:null}).filter(Boolean).sort((a,b)=>a.date.localeCompare(b.date));
  }
  const MIN=15;
  function relations(d,today){
    const runs=form(d.runs,today),sleep=new Map((d.sleep||[]).map(x=>[x.date,x.value])),before=x=>T.addDays(x,-1),out=[];
    const add=(id,label,get,yes=false)=>{const pts=runs.map(r=>({date:r.date,x:get(r.date),y:r.value})).filter(p=>Number.isFinite(p.x)),n=pts.length,base={id,label,yes,n,min:MIN,points:pts};
      if(!n)return;if(n<MIN){out.push({...base,level:'pocos'});return}
      const cut=yes?.5:median(pts.map(p=>p.x)),hi=pts.filter(p=>yes?p.x>cut:p.x>=cut),lo=pts.filter(p=>yes?p.x<cut:p.x<cut);if(hi.length<5||lo.length<5){out.push({...base,level:'pocos'});return}
      const {r,p}=relation(pts.map(q=>q.x),pts.map(q=>q.y));out.push({...base,cut,r,p,high:mean(hi.map(q=>q.y)),low:mean(lo.map(q=>q.y)),level:p<.01?'clara':p<.05?'indicio':'nada'})};
    add('sleep','Sueño de esa noche',x=>sleep.get(x));add('stress','Estrés del día anterior',x=>d.days?.[before(x)]?.stress||NaN);add('hrv','Variabilidad de esa noche',x=>d.days?.[x]?.hrv||NaN);add('energy','Energía del día anterior',x=>d.mood?.[before(x)]?.energy||NaN);
    for(const h of d.habits||[])add('h:'+h.id,h.text,x=>{const c=d.checks?.[before(x)];return c&&Object.values(c).some(Boolean)?(c[h.id]?1:0):NaN},true);
    return out;
  }
  return {week,form,relation,relations,median};
})();
if(typeof module!=='undefined')module.exports=Review;

let weekBack=0,factor='';
const activeHabits=()=>s.habitList.filter(h=>!h.archived);
const reviewData=()=>({acts:s.activities,runs:runs(),sleep:sleepLogs(),days:s.coros?.days||{},mood:s.mood,habits:activeHabits(),checks:s.checks,tasks:s.tasks.filter(x=>s.checks[x.date]?.[x.id]),books:s.books.filter(b=>b.status==='leido'&&b.end).map(b=>({date:b.end})),saving:series('saving'),quiet:series('quiet')});
const WEEK_FORMAT={km:x=>`${fmt(x)} km`,time:x=>hm(x),sleep:x=>hm(x),stress:x=>fmt(x,0),rhr:x=>`${fmt(x,0)} ppm`,mood:x=>`${fmt(x)} de 10`,energy:x=>`${fmt(x)} de 10`,habits:x=>`${fmt(x,0)} %`,tasks:x=>fmt(x,0),book:x=>fmt(x,0),saving:x=>`${fmt(x,0)} €`,quiet:x=>`${fmt(x,0)} min`};
function weekDelta(r){const d=r.value-(r.prev??0),f=WEEK_FORMAT[r.key],a=Math.abs(d);if(r.prev===null||r.kind==='avg'&&!r.enough)return 'sin comparación';const t=r.key==='habits'?`${fmt(a,0)} puntos`:['mood','energy'].includes(r.key)?fmt(a):['time','sleep'].includes(r.key)&&a<1?`${Math.round(a*60)} min`:f(a);return /^0( |$)/.test(t)?'igual':`${d>0?'+':'−'}${t}`}
const WEEK_SAY={sleep:['has dormido más','has dormido menos'],habits:['has cumplido más hábitos','has cumplido menos hábitos'],mood:['mejor ánimo','ánimo más bajo'],energy:['más energía','menos energía'],stress:['menos estrés','más estrés'],rhr:['pulso en reposo más bajo','pulso en reposo más alto']};
function weekReport(){
  const t=day(),monday=Training.addDays(Training.monday(t),-7*weekBack),w=Review.week(reviewData(),monday,t),end=Training.addDays(monday,6),short={day:'numeric',month:'short'},say=(r,i)=>`${WEEK_SAY[r.key][i]} (${weekDelta(r)})`,groups=[...new Set(w.rows.map(r=>r.group))];
  const spark=r=>{const max=Math.max(...r.bars.map(x=>x||0),1e-9);return `<span class="spark" aria-hidden="true">${r.bars.map(v=>`<i style="height:${v>0?Math.max(12,v/max*100):0}%"></i>`).join('')}</span>`};
  return `<div class="weeknav"><button class="icon" data-act="weekMove" data-n="1" aria-label="Semana anterior">${svg('<path d="M15 5l-7 7 7 7"/>')}</button><div><h2>${weekBack?weekBack===1?'Semana pasada':`Hace ${weekBack} semanas`:'Esta semana'}</h2><p class="soft">${showDate(monday,short)} a ${showDate(end,short)}</p></div><button class="icon" data-act="weekMove" data-n="-1" aria-label="Semana siguiente" ${weekBack?'':'disabled'}>${svg('<path d="M9 5l7 7-7 7"/>')}</button></div>
  ${w.rows.length?`<section class="chart verdict">${w.best||w.worst?`${w.best?`<p><span class="ok">Lo mejor:</span> ${say(w.best,0)}.</p>`:''}${w.worst?`<p><b>A vigilar:</b> ${say(w.worst,1)}.</p>`:''}`:`<p>${w.compared?'Muy parecida a la semana anterior.':'Aún no hay datos suficientes para compararla con la anterior.'}</p>`}<p class="soft">${w.days<7?`Comparada con los mismos ${plural(w.days,'día','días')} de la semana anterior.`:'Comparada con la semana anterior completa.'}</p></section>
  ${groups.map(g=>`<section class="weekgroup"><h3>${g}</h3><ul class="list sheetlist">${w.rows.filter(r=>r.group===g).map(r=>`<li class="line weekrow"><span class="grow"><span>${r.label}</span><span class="soft">${weekDelta(r)}</span></span>${spark(r)}<b class="num">${WEEK_FORMAT[r.key](r.value)}</b></li>`).join('')}</ul></section>`).join('')}`:'<p class="soft">No hay registros de esta semana. Eso no significa que no hicieras nada.</p>'}`}

const LEVELS={clara:'Relación clara',indicio:'Un indicio',nada:'Sin relación visible',pocos:'Faltan datos'};
const signed=x=>`${x>=0?'+':'−'}${fmt(Math.abs(x))} %`;
const WHEN=r=>r.yes?'al día siguiente de cumplirlo':{sleep:'cuando duermes más',stress:'tras un día de más estrés',hrv:'cuando tu variabilidad es más alta',energy:'tras un día con más energía'}[r.id];
function relationSay(r){
  if(r.level==='pocos')return r.n<r.min?`Tienes ${plural(r.n,'carrera','carreras')} con este dato. Hacen falta ${r.min}.`:'Casi todos los días son iguales y no se pueden comparar.';
  if(r.level==='nada')return 'Con tus datos no se aprecia que influya en cómo corres.';
  const up=r.high>r.low;if(r.level==='indicio')return `Hasta ahora corres algo ${up?'mejor':'peor'} ${WHEN(r)} (${fmt(Math.abs(r.high-r.low))}\u00a0% ${up?'más':'menos'} metros por latido), pero puede ser casualidad. Con más carreras se verá.`;return `Corres ${up?'mejor':'peor'} ${WHEN(r)}: ${fmt(Math.abs(r.high-r.low))}\u00a0% ${up?'más':'menos'} metros por latido.`}
function relationsBlock(t){
  const l=Review.relations(reviewData(),t);if(!l.length)return `<section class="chart"><h3>Descanso, hábitos y rendimiento</h3><p class="soft">Hacen falta carreras con pulso y, de esos mismos días, sueño, estrés o hábitos.</p></section>`;
  const r=l.find(x=>x.id===factor)||l.find(x=>x.level==='clara')||l.find(x=>x.level==='indicio')||l.find(x=>x.level!=='pocos')||l[0],xf=r.id==='sleep'?hm:x=>r.id==='hrv'?`${fmt(x,0)} ms`:fmt(x,0),pts=r.points,tip=p=>`${nice(p.date)}: ${r.yes?p.x?'cumplido':'sin cumplir':xf(p.x)}, ${signed(p.y)}`;
  const two=r.level==='pocos'?'':`<div class="versus"><p><span class="soft">${r.yes?'Cumplido':`${xf(r.cut)} o más`}</span><b class="num">${signed(r.high)}</b></p><p><span class="soft">${r.yes?'Sin cumplir':`Menos de ${xf(r.cut)}`}</span><b class="num">${signed(r.low)}</b></p></div>`;
  return `<section class="chart relations"><h3>Descanso, hábitos y rendimiento</h3><p class="soft">Metros que avanzas por latido, frente a tus carreras de esas semanas.</p><label for="factor">Qué comparar</label><select id="factor">${options(l.map(x=>[x.id,x.label]),r.id)}</select><p class="verdictline"><span class="tag ${r.level}">${LEVELS[r.level]}</span></p><p>${esc(relationSay(r))}</p>${two}${!r.yes&&pts.length>=5?`<p class="readout" aria-live="polite">${tip(pts.at(-1))}</p>${Charts.scatter({points:pts.map(p=>[p.x,p.y,tip(p)]),split:r.level==='pocos'?null:[r.cut,r.low,r.high],xf:x=>r.id==='sleep'?fmt(x)+' h':fmt(x,0),yf:x=>(x<0?'−':'')+fmt(Math.abs(x))+' %',label:`${r.label} y rendimiento en ${pts.length} carreras`})}`:''}
  <details><summary>Ver todas</summary><ul class="list">${l.map(x=>`<li class="line"><span class="grow">${esc(x.label)}</span><span class="soft">${LEVELS[x.level]}</span></li>`).join('')}</ul></details><p class="soft">Que coincidan no prueba que una cosa cause la otra. El calor, el recorrido y el tipo de sesión también cuentan. No incluye carreras con mucho desnivel.</p></section>`}

// Objetivos por etapas
const stepDone=x=>x.auto?total(x.auto.type,x.auto.year)>=x.auto.value:!!x.done;
function goalSteps(g){const l=s.goals[g.key]?.steps||[];return {list:l,done:l.filter(stepDone).length,next:l.find(x=>!stepDone(x))}}
const segments=st=>`<span class="steps" role="img" aria-label="${st.done} de ${st.list.length} etapas">${st.list.map(x=>`<i class="${stepDone(x)?'on':''}"></i>`).join('')}</span>`;
function goalLead(g){const st=goalSteps(g),x=st.next;return `<button class="lead goal" data-act="goalView" data-id="${esc(g.key)}"><span class="kick">En foco</span><h2>${esc(g.title)}</h2>${x||g.next?`<span>${esc(x?x.text:g.next)}</span>`:''}${st.list.length?segments(st):''}${x?.date||st.list.length?`<span class="foot"><span>${st.list.length?`${st.done} de ${plural(st.list.length,'etapa','etapas')}`:''}</span><span>${x?.date?inDays(x.date):''}</span></span>`:''}</button>`}
function goalRow(g){const st=goalSteps(g),next=st.next?st.next.text+(st.next.date?`, ${inDays(st.next.date)}`:''):g.next;return `<li><button class="line" data-act="goalView" data-id="${esc(g.key)}"><span class="grow"><h3>${esc(g.title)}</h3>${next?`<span class="soft">${esc(next)}</span>`:''}${st.list.length?segments(st):''}</span><span class="soft">${st.list.length?`${st.done} de ${st.list.length}`:g.status==='En curso'?'':esc(g.status)}</span></button></li>`}
/** Etapas a partir de datos que ya existen: la meta anual del indicador y las carreras con fecha. */
function stepIdeas(g){
  const out=[],t=day(),y0=Number(t.slice(0,4)),year=[y0,y0+1].map(String).find((y,i)=>targetsFor(y)[g.metric]&&(i||t.slice(5)<'10-01'));
  if(g.metric&&!M[g.metric][2]&&year){const goal=targetsFor(year)[g.metric],unit=M[g.metric][1],round=x=>goal>=100?Math.round(x/10)*10:Math.ceil(x);[['03-31',.25],['06-30',.5],['09-30',.75],['12-31',1]].forEach(([d,k])=>{const v=k===1?goal:round(goal*k);if(year+'-'+d>=t&&!out.some(o=>o.auto.value===v))out.push({text:`${fmt(v)} ${unit} en ${year}`,date:year+'-'+d,auto:{type:g.metric,year,value:v}})})}
  if(g.metric==='km')for(const r of Racebook.firm(s.races,t).filter(r=>r.status!=='sorteo'))out.push({text:r.name+(r.sec?` en ${Training.fmtTime(r.sec)}`:''),date:r.date});
  return out.sort((a,b)=>a.date.localeCompare(b.date))}
function sheetGoalView(key){
  const g=goalData(key),st=goalSteps(g),ideas=st.list.length?[]:stepIdeas(g);
  openSheet(esc(g.title),`<p class="soft">${esc(g.category)}, ${esc(g.status.toLowerCase())}</p>${g.desc?`<p class="entry">${esc(g.desc)}</p>`:''}${g.next?`<p><b>Siguiente paso:</b> ${esc(g.next)}</p>`:''}
  <section class="block"><div class="head"><h2>Etapas</h2>${st.list.length?`<span class="soft">${st.done} de ${st.list.length}</span>`:''}</div>${st.list.length?`${segments(st)}<ul class="list" style="margin-top:14px">${st.list.map(x=>`<li class="line"><label class="line check grow"><input type="checkbox" data-step="${esc(x.id)}" data-id="${esc(key)}" ${stepDone(x)?'checked':''} ${x.auto?'disabled':''}><i></i><span class="grow"><span>${esc(x.text)}</span>${x.date||x.auto?`<br><span class="soft">${[x.date&&`${showDate(x.date)}, ${inDays(x.date)}`,x.auto&&`Llevas ${fmt(total(x.auto.type,x.auto.year))}`].filter(Boolean).join('. ')}</span>`:''}</span></label><button class="icon quiet" data-act="stepRemove" data-id="${esc(key)}" data-step="${esc(x.id)}" aria-label="Eliminar ${esc(x.text)}">${svg('<path d="M6 6l12 12M18 6L6 18"/>')}</button></li>`).join('')}</ul>`:`<p class="soft">Divide el objetivo en pasos que puedas dar por hechos.</p>${ideas.length?`<div class="actions"><button data-act="stepIdeas" data-id="${esc(key)}">Proponer ${plural(ideas.length,'etapa','etapas')}</button></div><p class="soft" style="margin-top:8px">Salen de tu meta anual${g.metric==='km'?' y de tus carreras':''}. Podrás quitarlas.</p>`:''}`}
  <form id="stepform" data-id="${esc(key)}"><label for="steptext">Nueva etapa</label><input id="steptext" name="text" required maxlength="200"><label for="stepdate">Para cuándo (opcional)</label><input id="stepdate" name="date" type="date">${errorLine}<button class="primary">Añadir etapa</button></form></section>
  <div class="actions"><button data-act="goal" data-id="${esc(key)}">Editar objetivo</button></div>`)}
