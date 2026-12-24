'use strict';
// Qué cuentan los datos de entrenamiento y descanso: cálculos puros y, debajo, las tres pantallas de Entreno.
const Insights=(()=>{
  const T=typeof module!=='undefined'?require('./training.js'):Training,sum=(l,f)=>l.reduce((a,x)=>a+f(x),0),mean=l=>l.length?sum(l,x=>x)/l.length:null;
  const within=(l,today,from,to=0)=>l.filter(x=>x.date>T.addDays(today,-from)&&x.date<=T.addDays(today,-to));
  /** Totales de 7 días y de los 7 anteriores. */
  function week(acts,today){const f=l=>({sessions:l.length,sec:sum(l,a=>a.sec||0),km:sum(l.filter(a=>a.sport==='run'),a=>a.km),elev:sum(l,a=>a.elev||0)});return {now:f(within(acts,today,7)),before:f(within(acts,today,14,7))}}
  function calendar(acts,today,weeks=18){
    const first=T.addDays(T.monday(today),-7*(weeks-1)),by=new Map();for(const a of acts){if(a.date<first||a.date>today)continue;const x=by.get(a.date)||{sec:0,km:0,count:0};x.sec+=a.sec||0;x.km+=a.km||0;x.count++;by.set(a.date,x)}
    return Array.from({length:weeks*7},(_,i)=>{const date=T.addDays(first,i),x=by.get(date);return {date,future:date>today,value:x?Math.max(1,x.sec/60):0,...(x||{sec:0,km:0,count:0})}});
  }
  function cumulative(runs,year,today){const l=runs.filter(r=>r.date.startsWith(year)&&r.date<=today).sort((a,b)=>a.date.localeCompare(b.date)),out=[[year+'-01-01',0]];let km=0;for(const r of l){km+=r.km;if(out.at(-1)[0]===r.date)out.at(-1)[1]=km;else out.push([r.date,km])}const end=today.startsWith(year)?today:year+'-12-31';if(out.at(-1)[0]<end)out.push([end,km]);return out}
  const timed=(runs,today,days=180)=>within(runs,today,days).filter(r=>r.sec>0&&r.km>=3&&r.sec/r.km>=150&&r.sec/r.km<=600).sort((a,b)=>a.date.localeCompare(b.date));
  /** Media de los 28 días previos a cada carrera, ponderada por tiempo y distancia. */
  const rolling=(l,f)=>l.map(r=>[r.date,f(l.filter(x=>x.date<=r.date&&x.date>T.addDays(r.date,-28)))]);
  const pace=l=>sum(l,r=>r.sec)/sum(l,r=>r.km),stride=l=>sum(l,r=>r.km*1000)/sum(l,r=>r.sec/60*r.hr);
  function load(runs,today,days=84){return Array.from({length:days},(_,i)=>{const d=T.addDays(today,i-days+1),km=n=>sum(within(runs,d,n),r=>r.km);return {date:d,st:km(7),lt:km(28)/4}})}
  function marks(runs,acts,today){
    const l=runs.filter(r=>r.date>T.addDays(today,-365)&&r.date<=today),best=min=>l.filter(r=>r.sec>0&&r.km>=min&&r.sec/r.km>=150).sort((a,b)=>a.sec/a.km-b.sec/b.km)[0],wk=new Map();for(const r of l){const m=T.monday(r.date);wk.set(m,(wk.get(m)||0)+r.km)}
    return {longest:l.slice().sort((a,b)=>b.km-a.km)[0],week:[...wk].sort((a,b)=>b[1]-a[1])[0],b5:best(5),b10:best(10),b21:best(21),elev:acts.filter(a=>a.elev&&a.date>T.addDays(today,-365)&&a.date<=today).sort((a,b)=>b.elev-a.elev)[0]};
  }
  /** Semanas completas seguidas con al menos tres carreras. */
  function streak(runs,today){let n=0,m=T.addDays(T.monday(today),-7);while(n<200){const c=new Set(runs.filter(r=>r.date>=m&&r.date<=T.addDays(m,6)).map(r=>r.date)).size;if(c<3)break;n++;m=T.addDays(m,-7)}return n}
  const daily=(days,k)=>Object.entries(days||{}).filter(([,v])=>v[k]>0).map(([date,v])=>({date,value:v[k]}));
  /** Frases solo cuando hay datos suficientes y el cambio es apreciable. */
  function findings({runs,sleep,days,today}){
    const out=[],f=(x,d=1)=>x.toLocaleString('es-ES',{maximumFractionDigits:d}),hr=timed(runs,today,84).filter(r=>r.hr),a=within(hr,today,28),b=within(hr,today,84,28);
    if(a.length>=4&&b.length>=4){const c=stride(a)/stride(b)-1;if(Math.abs(c)>=.02)out.push(c>0?`Avanzas un ${f(c*100)} % más por latido que en los dos meses anteriores: corres igual con menos esfuerzo.`:`Avanzas un ${f(-c*100)} % menos por latido que en los dos meses anteriores. El calor, el desnivel o el cansancio también influyen.`)}
    const s=streak(runs,today);if(s>=2)out.push(`Llevas ${s} semanas seguidas corriendo tres días o más.`);
    const cmp=(l,min=5)=>{const x=within(l,today,7).map(y=>y.value),y=within(l,today,35,7).map(z=>z.value);return x.length>=min&&y.length>=14?[mean(x),mean(y)]:null};
    const r=cmp(daily(days,'rhr'));if(r&&r[0]-r[1]>=4)out.push(`Tu pulso en reposo está ${f(r[0]-r[1],0)} ppm por encima de tu media. Puede ser cansancio, calor o un catarro.`);
    const h=cmp(daily(days,'hrv'));if(h&&h[0]/h[1]<=.9)out.push(`Tu variabilidad está un ${f((1-h[0]/h[1])*100,0)} % por debajo de tu media del mes. Si además te notas cansado, afloja.`);
    const n=within(sleep,today,7).map(x=>x.value);if(n.length>=5&&mean(n)<7){const m=Math.round(mean(n)*60);out.push(`Has dormido ${Math.floor(m/60)} h ${m%60} min de media esta semana. A un adulto se le suelen recomendar 7 horas o más.`)}
    const c=T.correlation(sleep,daily(days,'hrv'));if(c.r!==null&&Math.abs(c.r)>=.35)out.push(`Las noches que duermes más, tu variabilidad suele ser más ${c.r>0?'alta':'baja'} (${c.n} noches comparadas).`);
    return out;
  }
  return {week,calendar,cumulative,timed,rolling,pace,stride,load,marks,streak,daily,findings,mean,within};
})();
if(typeof module!=='undefined')module.exports=Insights;

let trainView='panel';
const hm=h=>{const m=Math.round(h*60);return `${Math.floor(m/60)} h ${m%60} min`};
const nice=(d,o)=>showDate(d,o||{weekday:'short',day:'numeric',month:'short'});
const sleepLogs=()=>s.logs.filter(l=>l.type==='sleep');
const few=(title,text)=>`<section class="chart"><h3>${title}</h3><p class="soft">${text}</p></section>`;

/** Panel: lo esencial arriba y todas las gráficas en un carrusel que se desliza. */
const plots=html=>(html.match(/<section class="chart[^"]*">[\s\S]*?<\/section>/g)||[]).filter(x=>x.includes('class="plot'));
/** El carrusel mide lo que la tarjeta visible, para no dejar huecos debajo. */
function fitCarousel(c,i=Math.round(c.scrollLeft/(c.firstElementChild.offsetWidth+12))){const k=c.children[i];if(k)c.style.height=k.offsetHeight+10+'px'}
function carousel(cards){return cards.length?`<div class="carousel" tabindex="0" role="group" aria-label="Gráficas, desliza para ver más">${cards.join('')}</div><div class="pages" aria-hidden="true">${cards.map((_,i)=>`<i class="${i?'':'on'}"></i>`).join('')}</div>`:''}
/** La semana del plan en siete columnas: altura según kilómetros, relleno si ya está hecho. */
function planStrip(t){
  const w=Plan.week(s.plan,planRace(),planRaces(),Plan.reference(runs(),s.races,t),Training.monday(t)),max=Math.max(8,...w.days.map(d=>d.km||0)),did=d=>s.activities.some(a=>a.date===d)||runs().some(r=>r.date===d);
  return `<span class="strip" role="img" aria-label="Semana de unos ${w.km} km">${w.days.map(d=>`<span class="${did(d.date)?'done':''} ${d.date===t?'now':''}"><i style="height:${d.km?Math.max(14,d.km/max*100):6}%"></i>${'LMXJVSD'[(new Date(d.date+'T12:00:00').getDay()+6)%7]}</span>`).join('')}</span>`}
function trainPanel(list,t,says){
  const connected=s.coros?.access,race=planRace(),ref=Plan.reference(list,s.races,t),today=s.plan&&Plan.week(s.plan,race,planRaces(),ref,Training.monday(t)).days.find(d=>d.date===t),li=Plan.light({body:s.coros?.body,days:s.coros?.days,today:t,change:Training.summary(list,t).change});
  const now=`<button class="lead" data-act="train" data-id="plan"><span class="light ${li.level}"><i aria-hidden="true"></i>${LIGHT[li.level][0]}</span>${today?`<span class="kick">Hoy</span><h2>${esc(today.title)}</h2>${today.km?`<span>${fmt(today.km)} km</span>`:''}${planStrip(t)}`:'<h2>Crea tu plan de carrera</h2>'}</button>`;
  if(!s.activities.length&&!list.length)return now+(connected?`<div class="note"><h3>COROS está conectado, pero no hay entrenamientos</h3><p class="soft">Toca Actualizar. Si sigue vacío, copia el informe técnico y envíamelo: dice qué ha respondido COROS, sin tus cifras.</p><div class="actions"><button data-act="corosSync">Actualizar</button><button data-act="corosReport">Informe técnico</button></div></div>`:corosPanel()+'<div class="note"><p>Tus gráficas aparecerán aquí en cuanto haya entrenamientos.</p></div>')+Charts.narrow(()=>carousel(plots(trainBody(t))));
  const cards=Charts.narrow(()=>{const a=plots(trainSummary(list,t)),f=plots(trainForm(list,t)),b=plots(trainBody(t));return [a[0],...f,...b,...a.slice(1)].filter(Boolean)});
  return now+trainWeek(list,t)+`<section class="block"><div class="head"><h2>Tus gráficas</h2><span class="soft">${plural(cards.length,'gráfica','gráficas')}</span></div>${carousel(cards)}</section>`+
  (says.length?`<section class="says"><h2>Lo que dicen tus datos</h2><ul>${says.map(([x,w])=>`<li class="${w?'warn':''}">${x}</li>`).join('')}</ul></section>`:'')}
const trainWeek=(list,t)=>trainSummary(list,t,true);
function trainSummary(list,t,only=false){
  const all=[...s.activities,...list.filter(r=>r.log)],w=Training.weeks(list,t,12),wk=Insights.week(all,t),year=t.slice(0,4),target=targetsFor(year).km,cum=Insights.cumulative(list,year,t),cal=Insights.calendar(all,t),k=Insights.marks(list,s.activities,t);
  const delta=(a,b,f)=>!b?'':a===b?'igual':`${a>b?'+':'−'}${f(Math.abs(a-b))}`,dur=x=>x>=3600?hm(x/3600):Math.round(x/60)+' min';
  const tiles=[['Correr',fmt(wk.now.km)+' km',delta(wk.now.km,wk.before.km,x=>fmt(x)+' km')],['Tiempo activo',dur(wk.now.sec),delta(wk.now.sec,wk.before.sec,dur)],['Sesiones',fmt(wk.now.sessions),delta(wk.now.sessions,wk.before.sessions,x=>fmt(x))],['Desnivel',fmt(wk.now.elev,0)+' m',delta(wk.now.elev,wk.before.elev,x=>fmt(x,0)+' m')]];
  const sports=Object.entries(Insights.within(s.activities,t,28).reduce((o,a)=>(o[a.sport]=(o[a.sport]||0)+a.sec,o),{})).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]);
  const weekTip=(x,i)=>`${i===w.length-1?'Esta semana':'Semana del '+nice(x.from,{day:'numeric',month:'short'})}: ${fmt(x.km)} km en ${plural(x.count,'carrera','carreras')}`,dayTip=d=>`${nice(d.date)}: ${d.count?`${plural(d.count,'sesión','sesiones')}, ${d.sec?dur(d.sec):'sin tiempo'}${d.km?`, ${fmt(d.km)} km`:''}`:'descanso'}`;
  const active=cal.filter(d=>d.count).length,past=cal.filter(d=>!d.future).length,kmTip=d=>`${nice(d)}: ${fmt(cum.filter(p=>p[0]<=d).at(-1)[1])} km acumulados`;
  const mark=(l,a,v)=>a?[l,v(a),nice(a.date,{day:'numeric',month:'short'})]:null,run=a=>`${Training.fmtPace(a.sec/a.km)} en ${fmt(a.km)} km`;
  const best=[mark('Tirada más larga',k.longest,a=>fmt(a.km)+' km'),k.week&&['Mejor semana',fmt(k.week[1])+' km','desde el '+nice(k.week[0],{day:'numeric',month:'short'})],k.b5!==k.b10&&mark('Más rápida, 5 km o más',k.b5,run),k.b10!==k.b21&&mark('Más rápida, 10 km o más',k.b10,run),mark('Más rápida, media o más',k.b21,run),mark('Más desnivel',k.elev,a=>fmt(a.elev,0)+' m')].filter(Boolean);
  if(only)return `<h2>Últimos 7 días</h2><p class="soft" style="margin-top:4px">Debajo, la diferencia con los 7 días anteriores.</p><dl class="facts tiles">${tiles.map(([l,v,d])=>`<div><dt>${l}</dt><dd>${v}</dd>${d?`<p class="soft">${d}</p>`:''}</div>`).join('')}</dl>`;
  return ``+
  Charts.card('Kilómetros por semana','Doce semanas. La última está en curso.',weekTip(w.at(-1),11),Charts.columns({label:'Kilómetros corridos en cada una de las últimas doce semanas',format:x=>fmt(x,0),every:2,data:w.map((x,i)=>({label:nice(x.from,{day:'numeric',month:'numeric'}),parts:[[i===11?'s1':'s1 past',x.km]],tip:weekTip(x,i)}))}),[['Semana','km','Carreras'],w.map(x=>[nice(x.from,{day:'numeric',month:'short'}),fmt(x.km),x.count])])+
  Charts.card('Constancia',`${active} días activos de los últimos ${past}. Más oscuro, más tiempo.`,dayTip(cal.filter(d=>!d.future).at(-1)),Charts.calendar({days:cal.map(d=>({...d,tip:dayTip(d)})),label:`Calendario de actividad: ${active} días activos de ${past}`}))+
  Charts.card(`Tu ${year} acumulado`,target?`Meta: ${fmt(target)} km. La línea roja marca el ritmo para lograrla.`:`${fmt(cum.at(-1)[1])} km corridos este año.`,kmTip(t),Charts.time({series:[{color:'s1',points:cum}],goal:target?[[year+'-01-01',0],[year+'-12-31',target]]:null,zero:true,format:x=>fmt(x,0),tip:kmTip,label:`Kilómetros acumulados en ${year}: ${fmt(cum.at(-1)[1])}`}))+
  (sports.length>1?`<section class="chart"><h3>En qué entrenas</h3><p class="soft">Tiempo por deporte en los últimos 28 días.</p>${Charts.bars(sports.map(([k,v])=>[SPORTS[k],v,dur(v)]))}</section>`:'')+
  (best.length?`<section class="chart"><h3>Tus mejores del último año</h3><p class="soft">Con el ritmo medio de cada carrera completa, no de sus parciales.</p><ul class="list">${best.map(([l,v,d])=>`<li class="line"><span class="grow">${l}<br><span class="soft">${d}</span></span><span class="num">${v}</span></li>`).join('')}</ul></section>`:'')}

function trainForm(list,t){
  const l=Insights.timed(list,t),b=s.coros?.body||{},days=s.coros?.days||{},pred=[[10,b.p10],[21.0975,b.p21],[42.195,b.p42]];let out='';
  for(const r of planRaces().filter(r=>r.sec&&!r.result&&!(r.date&&r.date<t))){
    const own=Training.predict(list,r.km,t),c=pred.find(p=>p[1]&&Math.abs(p[0]-r.km)<.5)?.[1],cs=c?Training.parseTime(c.split(':').length===2&&r.km>15?c+':00':c):null,rows=[['Objetivo',r.sec,'goal'],...(own?[['Por tus carreras',own.sec,'s1']]:[]),...(cs?[['Según COROS',cs,'s2']]:[])];
    if(rows.length>1){const lo=Math.min(...rows.map(x=>x[1])),hi=Math.max(...rows.map(x=>x[1])),pad=Math.max(60,(hi-lo)*.15),g=(x)=>{const d=x-r.sec;return !d?'':d>0?`, a ${Training.fmtTime(d)}`:`, ${Training.fmtTime(-d)} mejor`};
      out+=`<section class="chart"><h3>${esc(r.name)}</h3><p class="soft">Más a la izquierda, más rápido. La línea roja es tu objetivo.</p><ul class="dots-row">${rows.map(([n,v,c])=>`<li><span>${n}</span><b class="num">${Training.fmtTime(v)}<small>${g(v)}</small></b><i><s style="left:${(r.sec-lo+pad)/(hi-lo+2*pad)*100}%"></s><u class="${c}" style="left:${(v-lo+pad)/(hi-lo+2*pad)*100}%"></u></i></li>`).join('')}</ul></section>`}}
  if(l.length>=4){
    const roll=Insights.rolling(l,Insights.pace),tip=d=>{const r=l.filter(x=>x.date===d);return `${nice(d)}: ${r.map(x=>`${Training.fmtPace(x.sec/x.km)}, ${fmt(x.km)} km`).join(' y ')}`};
    out+=Charts.card('Ritmo','Cada punto es una carrera; más grande, más larga. Arriba, más rápido.',tip(l.at(-1).date),Charts.time({series:[{color:'s1',line:false,dots:true,r:p=>Math.min(8,3+(p[2]||0)/5),points:l.map(r=>[r.date,r.sec/r.km,r.km])},{color:'s2',quiet:true,points:roll}],flip:true,time:true,format:Training.fmtTime,tip,label:`Ritmo de ${l.length} carreras en seis meses; media reciente ${Training.fmtPace(roll.at(-1)[1])}`}),[['Día','Ritmo','km'],l.slice().reverse().map(r=>[nice(r.date),Training.fmtPace(r.sec/r.km),fmt(r.km)])],Charts.legend([['s1 round','Carrera'],['s2','Media de 28 días']]));
  }else out+=few('Ritmo','Aparecerá con al menos cuatro carreras de 3 km o más con tiempo.');
  const h=l.filter(r=>r.hr);
  if(h.length>=6){
    const m=r=>r.km*1000/(r.sec/60*r.hr),tip=d=>{const r=h.filter(x=>x.date===d);return `${nice(d)}: ${r.map(x=>`${fmt(m(x),2)} m por latido a ${x.hr} ppm`).join(' y ')}`};
    out+=Charts.card('Eficiencia','Metros que avanzas con cada latido. Si sube, corres más con el mismo esfuerzo. El desnivel y el calor la bajan.',tip(h.at(-1).date),Charts.time({series:[{color:'s1',line:false,dots:true,points:h.map(r=>[r.date,m(r)])},{color:'s2',quiet:true,points:Insights.rolling(h,Insights.stride)}],format:x=>fmt(x,2),tip,label:`Eficiencia de ${h.length} carreras con pulso`}),[['Día','m por latido','Pulso'],h.slice().reverse().map(r=>[nice(r.date),fmt(m(r),2),r.hr])],Charts.legend([['s1 round','Carrera'],['s2','Media de 28 días']]));
  }else out+=few('Eficiencia','Aparecerá con al menos seis carreras con pulso.');
  const cl=Object.entries(days).filter(([d,v])=>v.st&&v.lt&&d>Training.addDays(t,-90)).map(([date,v])=>({date,...v})).sort((a,b)=>a.date.localeCompare(b.date)),fromCoros=cl.length>=7,ld=fromCoros?cl:list.length>=6?Insights.load(list,t):[];
  if(ld.length){const u=fromCoros?'':' km',by=new Map(ld.map(x=>[x.date,x])),tip=d=>{const x=by.get(d);return `${nice(d)}: reciente ${fmt(x.st,0)}${u}, habitual ${fmt(x.lt,0)}${u}`};
    out+=Charts.card('Carga',`${fromCoros?'Medida por COROS.':'En kilómetros por semana.'} Cuando la reciente se dispara sobre la habitual, estás apretando más de lo acostumbrado.`,tip(ld.at(-1).date),Charts.time({series:[{color:'s2',points:ld.map(x=>[x.date,x.lt])},{color:'s1',points:ld.map(x=>[x.date,x.st])}],zero:true,format:x=>fmt(x,0),tip,label:`Carga reciente ${fmt(ld.at(-1).st,0)} y habitual ${fmt(ld.at(-1).lt,0)}`}),[['Día','Reciente','Habitual'],ld.slice(-28).reverse().map(x=>[nice(x.date),fmt(x.st,0),fmt(x.lt,0)])],Charts.legend([['s1','Reciente'],['s2','Habitual']]))}
  out+=single(days,'level','Nivel de carrera','Puntuación de COROS.','',t)+single(days,'tpace','Ritmo umbral','El que podrías sostener cerca de una hora. Arriba, más rápido.',' /km',t,null,Infinity,true)+single(days,'vo2','VO₂ máx.','Estimación del reloj.','',t);
  const facts=bodyFacts(b,['level','tpace','thr','p10','p21','p42','load','ratio']);
  return out+(facts?`<section class="chart"><h3>Tu nivel, según COROS</h3>${facts}</section>`:'')}

/** Una medida diaria: línea de 90 días si hay al menos cinco valores. */
function single(days,key,title,sub,unit,t,band,cap,time){
  const show=x=>time?Training.fmtTime(x):fmt(x);
  const l=Insights.daily(days,key).filter(x=>x.date>Training.addDays(t,-90)).sort((a,b)=>a.date.localeCompare(b.date));if(l.length<5)return '';
  const by=new Map(l.map(x=>[x.date,x.value])),tip=d=>`${nice(d)}: ${show(by.get(d))}${unit}`,m=Insights.mean(l.map(x=>x.value));
  return Charts.card(title,`${sub} Media: ${show(m)}${unit}.`,tip(l.at(-1).date),Charts.time({series:[{color:'pale',line:false,dots:true,r:()=>3,points:l.map(x=>[x.date,x.value])},{color:'s1',quiet:true,points:l.map(x=>[x.date,Insights.mean(Insights.within(l,x.date,7).map(y=>y.value))])}],band,cap,time:!!time,flip:!!time,format:x=>show(x),tip,label:`${title}: último valor ${show(l.at(-1).value)}${unit}, media ${show(m)}${unit}`}),[['Día',title],l.slice().reverse().map(x=>[nice(x.date),show(x.value)+unit])],Charts.legend([['pale round','Cada día'],['s1','Media de 7 días']]))}

function trainBody(t){
  const c=s.coros||{},b=c.body||{},days=c.days||{},sl=new Map(sleepLogs().map(x=>[x.date,x.value])),nights=Array.from({length:14},(_,i)=>Training.addDays(t,i-13)),got=nights.filter(d=>sl.has(d));let out='';
  const rec=parseFloat(b.recovery);
  if(!Number.isNaN(rec))out+=`<section class="chart recover">${Charts.ring(rec,Math.round(rec)+'%','Recuperación')}<div><h3>Recuperación</h3><p class="soft">${b.date===t?'Hoy':'El '+nice(b.date)}${b.full?`, completa en ${esc(b.full)}`:''}.</p><p>${bodyAdvice(b)}</p></div></section>`;
  out+=relationsBlock(t);
  if(got.length){
    const split=d=>{const x=days[d],h=sl.get(d)||0,q=((x?.deep||0)+(x?.rem||0))/100;return x?.deep&&x?.rem&&q<1?[['s1',h*q],['s1 pale',h*(1-q)]]:[['s1 past',h]]},staged=got.some(d=>split(d).length>1),tip=d=>sl.has(d)?`${nice(d)}: ${hm(sl.get(d))}${days[d]?.score?`, nota ${days[d].score}`:''}`:`${nice(d)}: sin datos`;
    out+=Charts.card('Sueño',`Catorce noches, por día en que despiertas. Media: ${hm(Insights.mean(got.map(d=>sl.get(d))))}.`,tip(got.at(-1)),Charts.columns({label:`Horas de sueño de ${got.length} noches`,format:x=>fmt(x)+' h',every:2,data:nights.map(d=>({label:nice(d,{day:'numeric'}),parts:split(d),tip:tip(d)}))}),[['Día','Sueño','Nota'],got.slice().reverse().map(d=>[nice(d),hm(sl.get(d)),days[d]?.score||''])],staged?Charts.legend([['s1 sq','Profundo y REM'],['pale sq','Ligero']]):'')}
  const band=Object.entries(days).filter(([,x])=>x.hlo&&x.hhi).sort((a,b)=>a[0].localeCompare(b[0])).at(-1)?.[1];
  out+=single(days,'hrv','Variabilidad nocturna (VFC)',band?'La franja es tu intervalo normal, según COROS.':'Compárate solo contigo.',' ms',t,band&&[band.hlo,band.hhi])+single(days,'rhr','Pulso en reposo','Que suba varios días puede indicar cansancio.',' ppm',t)+single(days,'rec','Recuperación diaria','Según COROS.',' %',t,null,100)+single(days,'stress','Estrés medio','Lo calcula el reloj con tu pulso.','',t);
  const st=Insights.daily(days,'steps').filter(x=>x.date>Training.addDays(t,-14)).sort((a,b)=>a.date.localeCompare(b.date));
  if(st.length>=5){const tip=x=>`${nice(x.date)}: ${fmt(x.value,0)} pasos`;out+=Charts.card('Pasos',`Media: ${fmt(Insights.mean(st.map(x=>x.value)),0)} al día.`,tip(st.at(-1)),Charts.columns({label:'Pasos por día',format:x=>x>=1000?fmt(x/1000,1)+' k':fmt(x,0),every:2,data:st.map(x=>({label:nice(x.date,{day:'numeric'}),parts:[['s1',x.value]],tip:tip(x)}))}),[['Día','Pasos'],st.slice().reverse().map(x=>[nice(x.date),fmt(x.value,0)])])}
  return sl.size||Object.keys(days).length||b.date?out+`<p class="soft" style="margin-top:18px">Son estimaciones del reloj, no un diagnóstico.</p>`:`<div class="panel"><h3>Aún no hay datos de descanso</h3><p class="soft">${c.access?'Toca Actualizar. Si no llegan, mira el informe técnico en Ajustes.':'Conecta COROS para ver aquí tu sueño, variabilidad y recuperación.'}</p>${c.access?'':'<div class="actions"><button class="primary" data-act="corosInfo">Conectar COROS</button></div>'}</div>`}

if(typeof window!=='undefined'){let last=innerWidth;addEventListener('resize',()=>{if(innerWidth===last)return;last=innerWidth;if(unlocked&&tab==='entreno'&&!$('#sheet').open)render()})}
