'use strict';
// Metas que se apuntan con un toque: gimnasio, páginas, ahorro y tiempo de pantalla. Primero los cálculos puros.
const Metas=(()=>{
  const T=typeof module!=='undefined'?require('./training.js'):Training,sum=l=>l.reduce((a,x)=>a+x,0),r1=x=>Math.round(x*10)/10;
  const GYM_FROM='2027-01-01',MONTH=[12,16],FULL=1,PART=.8,SCREEN=[180,240],SCREEN_FROM='2027-01-10';
  /** Desde 2027 se cuentan días: lo que marcas manda; un entreno importado sin respuesta vale 0,8 hasta que digas si hubo abdominales. */
  function gym(logs,imported){
    const last=new Map(logs.filter(l=>l.abs!==undefined).map(l=>[l.date,l])),mine=logs.filter(l=>!last.has(l.date)||last.get(l.date)===l).map(l=>({id:l.id,date:l.date,value:l.value,abs:l.abs})),had=new Set(mine.map(x=>x.date)),out=[...mine];
    for(const a of imported){if(a.date<GYM_FROM){out.push({id:a.id,date:a.date,value:1});continue}if(had.has(a.date))continue;had.add(a.date);out.push({id:a.id,date:a.date,value:PART,ask:true})}
    return out}
  function gymMonth(days,month){const l=days.filter(d=>d.date.startsWith(month)),n=new Set(l.map(d=>d.date)).size;return {days:n,value:r1(sum(l.map(d=>d.value))),low:MONTH[0],high:MONTH[1],left:Math.max(0,MONTH[0]-n)}}
  const pagesOf=text=>{const m=/(\d{1,3})\s*p[áa]g/i.exec(text||'');return m?Number(m[1]):0};
  /** Páginas según los días marcados. Un hábito archivado conserva lo que sumó. */
  function reading(habits,checks,today){
    const l=habits.map(h=>[h.id,pagesOf(h.text)]).filter(x=>x[1]),by={};
    for(const [d,c] of Object.entries(checks))if(d<=today){const n=sum(l.filter(([id])=>c[id]).map(x=>x[1]));if(n)by[d]=n}
    const y=today.slice(0,4),m=today.slice(0,7),of=p=>Object.entries(by).filter(([d])=>d.startsWith(p)),pages=x=>sum(x.map(e=>e[1]));let d=by[today]?today:T.addDays(today,-1),streak=0;while(by[d]){streak++;d=T.addDays(d,-1)}
    return {year:pages(of(y)),month:pages(of(m)),days:of(m).length,streak,today:by[today]||0}}
  /** Último domingo, hoy incluido. */
  const sunday=today=>T.addDays(T.monday(T.addDays(today,1)),-1);
  function screen(logs,today){
    const l=logs.filter(x=>x.date<=today).sort((a,b)=>a.date.localeCompare(b.date)),due=sunday(today),open=due>=SCREEN_FROM,done=l.find(x=>x.date===due&&x.week),age=Math.round((Date.parse(today)-Date.parse(due))/864e5),weeks=l.filter(x=>x.week);
    return {due,open,ask:open&&!done&&age<=3,weeks,last:weeks.at(-1)||null,prev:weeks.at(-2)||null}}
  const level=min=>min>SCREEN[1]?'over':min<SCREEN[0]?'under':'in';
  /** Ahorro: lo apartado este mes y lo que toca, sin contar lo de este mes al repartir. */
  function saving(logs,goal,today){const m=today.slice(0,7),y=today.slice(0,4),l=logs.filter(x=>x.date.startsWith(y)&&x.date<=today),month=sum(l.filter(x=>x.date.startsWith(m)).map(x=>x.value)),before=sum(l.map(x=>x.value))-month;return {month,need:Math.max(0,goal-before)/(13-Number(m.slice(5)))}}
  return {gym,gymMonth,pagesOf,reading,sunday,screen,level,saving,FULL,PART,SCREEN,SCREEN_FROM,GYM_FROM};
})();
if(typeof module!=='undefined')module.exports=Metas;

const SCREEN_TIPS=[
  ['Empieza por la primera','En Tiempo de uso, mira qué app encabeza la semana. Actúa solo sobre esa: suele ser la que más pesa.'],
  ['Ponle un límite a una app','Ajustes, Tiempo de uso, Límites de apps. Empieza 15 minutos por debajo de lo que usas ahora.'],
  ['Carga el móvil fuera del dormitorio','Te quitas de golpe el último rato de la noche y el primero de la mañana.'],
  ['Cambia un rato por 25 páginas','Deja el libro donde sueles dejar el móvil. Lees y bajas la media a la vez.'],
  ['Quita las notificaciones que no son de personas','Deja llamadas y mensajes. Lo demás lo miras cuando tú quieras.'],
  ['Saca las redes de la pantalla de inicio','Que haya que buscarlas. Ese segundo de más basta para preguntarte si querías abrirlas.'],
  ['Programa un tiempo de inactividad','Ajustes, Tiempo de uso, Tiempo de inactividad. Prueba desde una hora antes de dormir.'],
  ['Come sin móvil','Elige una comida al día y déjalo en otra habitación.'],
  ['Prueba la pantalla en gris','Ajustes, Accesibilidad, Pantalla y tamaño del texto, Filtros de color. Tira menos de ti.'],
  ['Ponle hora a las redes','Dos ratos fijos al día en vez de huecos sueltos.']];
const asHours=min=>{const h=Math.floor(min/60),m=Math.round(min%60);return `${h} h${m?` ${m} min`:''}`};
const monthName=d=>new Date(d+'T12:00:00').toLocaleDateString('es-ES',{month:'long'});
const rowAction=(act,label,extra='')=>`<button class="plain rowact" data-act="${act}" ${extra}>${label}</button>`;
let gymBack=0;

// ── Gimnasio: una fila de siete días
function gymStrip(){
  const t=day(),from=Training.addDays(Training.monday(t),-7*gymBack),by=new Map(series('gym').map(x=>[x.date,x])),arrow=(n,l,d,off)=>`<button class="icon quiet" data-act="gymWeek" data-n="${n}" aria-label="${l}" ${off?'disabled':''}>${svg(`<path d="${d}"/>`)}</button>`;
  const cells=Array.from({length:7},(_,i)=>{const d=Training.addDays(from,i),x=by.get(d),c=!x?'':x.ask?'ask':x.value<1?'part':'full',what=!x?'sin marcar':x.ask?'entreno importado, falta decir si hiciste abdominales':x.value<1?'sin abdominales':'con abdominales';
    return `<button class="${c}${d===t?' now':''}" data-act="gymDay" data-id="${d}" ${d>t?'disabled':''} aria-label="${esc(showDate(d,{weekday:'long',day:'numeric',month:'long'}))}: ${what}"><span>${'LMXJVSD'[i]}</span><i>${!x?Number(d.slice(8)):x.ask?'?':svg('<path d="M6 12.500l4 4 8-9"/>')}</i></button>`}).join('');
  return `<div class="gymweek" role="group" aria-label="Semana del ${showDate(from,{day:'numeric',month:'long'})}"><p class="soft"><span>${gymBack?`Semana del ${showDate(from,{day:'numeric',month:'short'})}`:'Esta semana'}</span>${arrow(1,'Semana anterior','M14 6l-6 6 6 6',gymBack>=8)}${arrow(-1,'Semana siguiente','M10 6l6 6-6 6',!gymBack)}</p><div>${cells}</div></div>`}
function gymText(){const t=day(),m=Metas.gymMonth(series('gym'),t.slice(0,7)),name=monthName(t);return `<b>${plural(m.days,'día','días')} en ${name}</b>, de ${m.low} a ${m.high}.${m.days?` Cuentan ${fmt(m.value)}.`:''}${m.days>m.high?' Vas por encima: cuida el descanso.':m.days>=m.low?' <span class="ok">Objetivo del mes cumplido.</span>':''}`}
function sheetGym(d=day()){
  const mine=s.logs.find(l=>l.type==='gym'&&l.date===d),opt=(v,l,x)=>`<button data-act="gymSet" data-id="${d}" data-abs="${v}" aria-pressed="${!!mine&&!!mine.abs===(v==='1')&&mine.abs!==undefined}"><b>${l}</b><span>${x}</span></button>`;
  openSheet(`Gimnasio, ${showDate(d,{weekday:'long',day:'numeric'}).replace(',','')}`,`<p>¿Hiciste abdominales?</p><div class="choice">${opt('1','Sí','Cuenta entero')}${opt('0','No','Cuenta 0,8')}</div>${mine?`<button class="danger" data-act="gymClear" data-id="${d}" style="width:100%;margin-top:10px">No fui: quitar este día</button>`:''}`)}
async function gymSet(d,abs){const old=s.logs.filter(l=>l.type==='gym'&&l.date===d);s.logs=s.logs.filter(l=>!old.includes(l));if(abs!==null)s.logs.push({id:newId(),type:'gym',date:d,value:abs?Metas.FULL:Metas.PART,abs});
  undo=()=>{s.logs=s.logs.filter(l=>l.type!=='gym'||l.date!==d).concat(old)};closeSheet();if(await save()){render();toast(abs===null?'Día quitado':abs?'Día completo':'Apuntado. Cuenta 0,8',true,'good')}}

// ── Ahorro
function savingBlock(goal){const t=day(),x=Metas.saving(s.logs.filter(l=>l.type==='saving'),goal,t);return `<p class="soft">En ${monthName(t)} llevas <b>${euro(x.month)}</b> de ${euro(Math.ceil(x.need))}.</p>${rowAction('money','Añadir ahorro')}`}

// ── Lectura: un hábito con páginas en su nombre va sumando
const readHabit=()=>s.habitList.find(h=>!h.archived&&Metas.pagesOf(h.text));
/** Pone en marcha el conteo una sola vez. «Leer 10 minutos» se archiva y deja su sitio: no eran páginas. */
function startReading(force){
  if(readHabit()||(!force&&(s.reading||!targetsFor(day().slice(0,4)).book)))return false;
  const i=s.habitList.findIndex(h=>!h.archived&&/^leer\b/i.test(h.text)),h={id:'h-'+newId(),text:'Leer 25 páginas'};if(i>=0){s.habitList[i].archived=true;s.habitList.splice(i,0,h)}else s.habitList.push(h);s.reading=true;return true}
function readBlock(){
  const h=readHabit(),t=day();if(!h)return rowAction('startReading','Contar 25 páginas al día');
  const r=Metas.reading(s.habitList,s.checks,t),n=Metas.pagesOf(h.text);
  return `<label class="line check readline"><input type="checkbox" data-check="${esc(h.id)}" ${s.checks[t]?.[h.id]?'checked':''}><i></i><span class="grow"><span>Hoy he leído ${n} páginas</span></span></label><p class="soft"><b>${plural(r.year,'página','páginas')} en ${t.slice(0,4)}</b>${r.year?`. ${plural(r.days,'día','días')} en ${monthName(t)}${r.streak>1?`, ${r.streak} seguidos`:''}`:''}.</p>`}

// ── Tiempo de pantalla: una media a la semana
const screenData=()=>Metas.screen(s.logs.filter(l=>l.type==='phone'),day());
function screenVerdict(min){const [lo,hi]=Metas.SCREEN,l=Metas.level(min);return l==='over'?`${shortSpan(min-hi)} por encima de tus ${hi/60} horas.`:l==='in'?`<span class="ok">Dentro de tu objetivo, de ${lo/60} a ${hi/60} horas.</span>`:`<span class="ok">Por debajo de ${lo/60} horas. Muy bien.</span>`}
function screenRow(){
  const x=screenData(),[,hi]=Metas.SCREEN,max=Math.max(hi*1.5,x.last?.value||0);
  return `<div class="rumbo"><div class="title"><h3>Tiempo de pantalla</h3><span class="num soft">${x.last?`${asHours(x.last.value)} al día`:`de ${Metas.SCREEN[0]/60} a ${hi/60} h al día`}</span></div>
  ${x.last?`<div class="track ${Metas.level(x.last.value)==='over'?'over':''}" role="img" aria-label="Media de ${asHours(x.last.value)}; tu máximo es ${hi/60} horas"><i style="width:${x.last.value/max*100}%"></i><b style="left:${hi/max*100}%"></b></div><p class="soft">${screenVerdict(x.last.value)}</p>`:`<p class="soft" style="margin-top:6px">${x.open?'Apunta tu media y te diré cómo vas.':`Primer dato el ${showDate(Metas.SCREEN_FROM,{weekday:'long',day:'numeric',month:'long'})}. Te avisará tu iPhone.`}</p>`}
  ${x.open?rowAction('screen',x.last?.date===x.due?'Corregir esta semana':'Apuntar la media'):''}${x.last?rowAction('screenSee','Ver semana','style="margin-left:18px"'):''}</div>`}
function screenCard(){const x=screenData();return x.ask?`<section class="chart"><h3>¿Cuánta pantalla esta semana?</h3><p class="soft">Mira la media diaria en Ajustes, Tiempo de uso, y apúntala.</p><div class="actions"><button class="primary" data-act="screen">Apuntar la media</button></div></section>`:''}
function sheetScreen(){const x=screenData(),v=x.last?.date===x.due?x.last.value:null;if(!x.open){toast(`Empieza el ${showDate(Metas.SCREEN_FROM,{weekday:'long',day:'numeric'}).replace(',','')}`);return}
  openSheet('Tiempo de pantalla',`<form id="screenform"><p class="soft">Semana del ${showDate(Training.addDays(x.due,-6),{day:'numeric',month:'short'})} al ${showDate(x.due,{day:'numeric',month:'short'})}. En el iPhone: Ajustes, Tiempo de uso, Ver toda la actividad, Semana. Copia la media diaria.</p><div class="two"><div><label for="sh">Horas</label><input id="sh" name="h" inputmode="numeric" autocomplete="off" required value="${v===null?'':Math.floor(v/60)}"></div><div><label for="sm">Minutos</label><input id="sm" name="m" inputmode="numeric" autocomplete="off" placeholder="0" value="${v===null?'':Math.round(v%60)}"></div></div>${errorLine}<button class="primary">Guardar</button></form>`)}
function sheetScreenWeek(){
  const x=screenData();if(!x.last)return;const v=x.last.value,diff=x.prev&&x.prev.date===Training.addDays(x.last.date,-7)?v-x.prev.value:null,n=Math.round(Date.parse(x.last.date)/6048e5),tips=Array.from({length:3},(_,i)=>SCREEN_TIPS[(n*3+i)%SCREEN_TIPS.length]);
  openSheet('Tu semana de pantalla',`<p class="big">${asHours(v)}</p><p class="soft">de media al día${diff===null?'':diff?`, ${shortSpan(Math.abs(diff))} ${diff>0?'más':'menos'} que la semana anterior`:', igual que la semana anterior'}.</p><p style="margin-top:12px">${screenVerdict(v)}</p>
  ${Metas.level(v)==='over'?`<h3 style="margin-top:26px">Para bajar esta semana</h3><p class="soft">Elige una, no las tres.</p><ul class="list" style="margin-top:10px">${tips.map(([a,b])=>`<li class="line"><span class="grow"><h3>${a}</h3><span class="soft">${b}</span></span></li>`).join('')}</ul>`:''}
  ${x.weeks.length>1?`<h3 style="margin-top:26px">Semanas anteriores</h3><ul class="list" style="margin-top:10px">${x.weeks.slice(0,-1).reverse().slice(0,8).map(w=>`<li class="line"><span class="grow">${showDate(w.date,{day:'numeric',month:'long'})}</span><span class="num">${asHours(w.value)}</span></li>`).join('')}</ul>`:''}`)}
const shortSpan=min=>min<60?`${Math.round(min)} min`:asHours(min);
