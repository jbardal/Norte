'use strict';
// Plan de carrera: ritmos a partir de una marca reciente y semanas tipo. Orientativo; no sustituye a un entrenador.
const Plan=(()=>{
  const T=typeof module!=='undefined'?require('./training.js'):Training,clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),r5=x=>Math.max(1,Math.round(x*2)/2);
  // Fórmulas de Daniels y Gilbert: consumo de oxígeno según velocidad y fracción sostenible según duración.
  const cost=v=>-4.6+.182258*v+.000104*v*v,speed=o=>(-.182258+Math.sqrt(.182258**2+4*.000104*(o+4.6)))/(2*.000104);
  function vdot(km,sec){const t=sec/60;return cost(km*1000/t)/(.8+.1894393*Math.exp(-.012778*t)+.2989558*Math.exp(-.1932605*t))}
  const at=(v,k)=>Math.round(60000/speed(v*k));
  const paces=v=>({easy:[at(v,.74),at(v,.65)],threshold:at(v,.88),interval:at(v,.98)});
  const riegel=(ref,km)=>ref.sec*(km/ref.km)**1.06;
  /** Mejor marca útil: carreras con resultado (180 días) o entrenos de 5 km o más (120 días). */
  function reference(runs,races,today){
    const l=[...races.filter(r=>r.result&&r.date&&r.date>T.addDays(today,-180)&&r.date<=today).map(r=>({km:r.km,sec:r.result,date:r.date,name:r.name})),...runs.filter(r=>r.sec>0&&r.km>=5&&r.sec/r.km>=160&&r.date>T.addDays(today,-120)&&r.date<=today)];
    return l.map(r=>({...r,v:vdot(r.km,r.sec)})).sort((a,b)=>b.v-a.v)[0]||null;
  }
  /** Volumen habitual: media de las tres mejores semanas completas de las últimas seis. */
  function usual(runs,today){const m=T.monday(today),w=Array.from({length:6},(_,i)=>{const a=T.addDays(m,-7*(i+1));return runs.filter(r=>r.date>=a&&r.date<=T.addDays(a,6)).reduce((n,r)=>n+r.km,0)}).sort((a,b)=>b-a).slice(0,3);return Math.round((w[0]+w[1]+w[2])/3)}
  function phase(cfg,race,races,monday){
    if(races.some(r=>r.result&&r.km>=15&&r.date&&r.date<monday&&T.addDays(r.date,14)>monday))return 'recuperacion';
    if(race?.date&&race.date>=monday){const left=Math.round((Date.parse(T.monday(race.date))-Date.parse(monday))/604800000),taper=race.km>30?3:2;if(left===0)return 'carrera';if(left<taper)return 'afinado';if(left<taper+6)return 'especifico'}
    return 'base';
  }
  const RUNS=new Set(['easy','hard','long','race']);
  const NAMES={recuperacion:'Recuperación',base:'Base',especifico:'Específica',afinado:'Afinado',carrera:'Semana de carrera'};
  function week(cfg,race,races,ref,monday){
    const ph=phase(cfg,race,races,monday),n=Math.max(0,Math.round((Date.parse(monday)-Date.parse(cfg.start))/604800000)),long=race?.km>30,p=ref?paces(ref.v):null,f=x=>p?` a ${T.fmtPace(x)}`:'';
    const cycle=[1,1.06,1.12,.82][n%4]*(1+(long?.1:.06)*Math.floor(n/4)),peak=long?1.6:1.4;let km=cfg.km*Math.min(peak,cycle);
    if(ph==='recuperacion')km=cfg.km*.6;if(ph==='carrera')km=cfg.km*.35;if(ph==='afinado'){const left=Math.round((Date.parse(T.monday(race.date))-Date.parse(monday))/604800000);km=cfg.km*(left===1?.65:.85)}km=Math.round(km);
    const easy=p?`${T.fmtTime(p.easy[0])} a ${T.fmtPace(p.easy[1])}`:'que te deje hablar',reps=clamp(Math.round(km*.08),3,6),min=clamp(Math.round(km*.1*(p?.threshold||240)/60),12,32),goal=race?.sec?race.sec/race.km:null;
    const mar=long&&ref?Math.round(riegel(ref,42.195)/42.195):null,rest={kind:'rest',title:'Descanso',text:'Fuerza ligera si te apetece.',km:0};
    const E=(k,extra='')=>({kind:'easy',title:'Rodaje suave',km:k,text:`Ritmo ${easy}.${extra}`});
    const Q1=[{title:`${reps} × 1000 m`,text:`Cada uno${f(p?.interval)}, con 2 min 30 s de trote.`,main:reps*1.4},{title:`${reps*2} × 400 m`,text:`Cada uno${f(p?.interval&&p.interval-4)}, con 1 min 15 s de trote.`,main:reps*1.2},{title:'10 cuestas de 45 s',text:'Fuertes y con buena técnica. Baja trotando.',main:3.5}][n%3];
    const Q2=[{title:`${Math.max(2,Math.round(min/8))} × 8 min a umbral`,text:`Cada bloque${f(p?.threshold)}, con 2 min suaves.`,main:min*60/(p?.threshold||240)+.5},{title:`${min} min a umbral`,text:`Seguidos${f(p?.threshold)}. Debe ser exigente, pero controlado.`,main:min*60/(p?.threshold||240)}][n%2];
    const S1=!long&&goal?{title:`${clamp(Math.round(km*.1/2),2,4)} × 2 km a ritmo objetivo`,text:`Cada uno a ${T.goalPace(race.sec,race.km)}, con 2 min de trote.`,main:clamp(Math.round(km*.1/2),2,4)*2.4}:Q2;
    const S2=long&&mar?{title:`${clamp(Math.round(km*.18),6,14)} km a ritmo de maratón`,text:`A ${T.fmtPace(mar)}, tu ritmo estimado hoy.`,main:clamp(Math.round(km*.18),6,14)}:!long&&goal?{title:`2 × ${clamp(Math.round(km*.07),3,5)} km cerca del objetivo`,text:`A ${T.fmtPace(goal+3)}, con 3 min de trote.`,main:2*clamp(Math.round(km*.07),3,5)+.6}:Q2;
    const w=ph==='recuperacion'?[null,null]:ph==='especifico'?[S1,S2]:ph==='afinado'?[{title:'4 × 1000 m',text:`Cada uno${f(p?.threshold)}, sin apurar.`,main:5.2},null]:ph==='carrera'?[{title:'3 × 1000 m',text:`Suaves${goal?', a ritmo objetivo':''}, para activar.`,main:4},null]:[Q1,Q2];
    const q=x=>r5(x.main+5),qs=w.filter(Boolean),qn=qs.length,hard=qs.reduce((a,x)=>a+q(x),0),L=ph==='carrera'?0:Math.round(clamp(km*(!long?(ph==='especifico'?(n%4===3?.3:.38):ph==='base'?.31:.28):ph==='especifico'?(n%4===2?.46:.36):.32),8,long?32:22)*(ph==='recuperacion'?.9:1)),slots=(cfg.days===6?3:2)+(2-qn),weights=cfg.days===6?slots-.3:slots,each=Math.max(3,(km-L-hard)/weights),k=x=>r5(each*x);
    const quality=x=>x?{kind:'hard',km:q(x),...x,text:x.text+' Calienta 15 min y suelta 10.'}:E(k(1));
    const list=[rest,quality(w[0]),E(k(1),ph==='base'?' Acaba con 6 rectas de 20 s.':''),quality(w[1]),cfg.days===6?{...E(k(.7)),optional:true}:rest,E(k(1)),{kind:'long',title:'Tirada larga',km:L,text:long&&ph==='especifico'&&n%4!==2?`Suave, con los últimos ${Math.round(L*.25)} km a ${T.fmtPace(mar||p?.threshold||240)}.`:`Ritmo ${easy}.`}];
    if(ph==='carrera'){const i=(new Date(race.date+'T12:00:00').getDay()+6)%7;for(let j=i;j<7;j++)list[j]=rest;list[i]={kind:'race',title:race.name,km:race.km,text:race.sec?`Objetivo: ${T.fmtTime(race.sec)}, a ${T.goalPace(race.sec,race.km)}.`:'Disfrútala.'};if(i)list[i-1]={...rest,title:'Descanso o 15 min muy suaves'}}
    // Carreras intermedias: víspera de descanso, sin calidad dos días antes y al día siguiente, suave.
    const days=list.map((x,i)=>({...x,date:T.addDays(monday,i)}));
    for(const r of races){const i=days.findIndex(d=>d.date===r.date);if(i<0||days[i].kind==='race')continue;
      days[i]={kind:'race',title:r.name,km:r.km+(r.km<=12?3:0),date:r.date,text:(r.sec?`Objetivo: ${T.fmtTime(r.sec)}, a ${T.goalPace(r.sec,r.km)}. `:'Disfrútala. ')+(r.km<=12?'Calienta 2 km y suelta 1.':'')};
      if(i)days[i-1]={...rest,date:days[i-1].date,title:'Descanso o 15 min muy suaves'};if(i>1&&days[i-2].kind==='hard')days[i-2]={...E(k(1)),date:days[i-2].date};if(i<6&&days[i+1].km)days[i+1]={...E(r5(Math.min(8,days[i+1].km*.6))),date:days[i+1].date}}
    for(const [i,x] of days.entries()){const c=cfg.custom?.[x.date];if(c)days[i]={text:'',km:0,...c,date:x.date,custom:true}}
    return {monday,phase:ph,name:NAMES[ph],days,km:Math.round(days.reduce((a,d)=>a+(RUNS.has(d.kind)?d.km:0),0))};
  }
  /** Semáforo: cuenta señales de cansancio, no solo la nota de recuperación. */
  function light({body,days,today,change}){
    const why=[],b=body?.date===today?body:null,rec=parseFloat(b?.recovery),known=!!b||change!=null,avg=(k,a,z)=>{const l=Object.entries(days||{}).filter(([d,v])=>v[k]>0&&d>T.addDays(today,-a)&&d<=T.addDays(today,-z)).map(x=>x[1][k]);return l.length>=(z?10:1)?l.reduce((x,y)=>x+y,0)/l.length:null};let n=0;
    if(rec<30){n+=2;why.push(`recuperación muy baja (${Math.round(rec)} %)`)}else if(rec<50){n++;why.push(`recuperación baja (${Math.round(rec)} %)`)}
    if(b?.sleep&&b.sleepDate===today&&b.sleep<6){n++;why.push('menos de 6 horas de sueño')}
    const h=avg('hrv',2,0),hm=avg('hrv',29,2);if(h&&hm&&h<hm*.85){n++;why.push('variabilidad por debajo de lo tuyo')}
    const r=avg('rhr',2,0),rm=avg('rhr',29,2);if(r&&rm&&r>rm+5){n++;why.push('pulso en reposo alto')}
    if(change>.35){n++;why.push('más kilómetros de lo habitual')}
    return {level:!known?'none':n>=2?'red':n?'amber':'green',why};
  }
  return {vdot,paces,riegel,reference,usual,phase,week,light};
})();
if(typeof module!=='undefined')module.exports=Plan;

const allRuns=()=>runs();
// Manda la carrera elegida; si no hay, la próxima, salvo que una más larga llegue en menos de 16 semanas.
function planRace(){const t=day(),l=planRaces().filter(r=>!r.result&&!(r.date&&r.date<t)).sort((a,b)=>(a.date||'9').localeCompare(b.date||'9')),own=l.find(r=>r.id===s.plan?.race);if(own||!l[0]?.date)return own||l[0]||null;return l.filter(r=>r.date&&r.date<=Training.addDays(l[0].date,112)).reduce((a,r)=>r.km>a.km?r:a)}
const LIGHT={green:['Adelante','Haz lo previsto.'],amber:['Con cabeza','Si toca calidad, haz la mitad o cámbiala por rodaje.'],red:['Hoy, suave','Descansa o rueda muy suave. La sesión fuerte puede esperar.'],none:['Sin datos de hoy','Decide por sensaciones.']};
function trainPlan(list,t){
  const race=planRace(),ref=Plan.reference(list,s.races,t),change=Training.summary(list,t).change,li=Plan.light({body:s.coros?.body,days:s.coros?.days,today:t,change}),[title,advice]=LIGHT[li.level];
  if(!s.plan)return `<div class="panel"><h3>Tu plan de carrera</h3><p class="soft">Semanas adaptadas a tu volumen, con ritmos sacados de tu mejor marca reciente.</p><div class="actions"><button class="primary" data-act="planSetup">Crear mi plan</button></div></div>`;
  const monday=Training.monday(t),make=i=>Plan.week(s.plan,race,planRaces(),ref,Training.addDays(monday,7*i)),now=make(0),next=make(1),today=now.days.find(d=>d.date===t),left=race?.date?Math.min(20,Math.round((Date.parse(Training.monday(race.date))-Date.parse(monday))/604800000)+1):8,ahead=Array.from({length:Math.max(2,left)},(_,i)=>make(i)),done=d=>list.filter(r=>r.date===d).reduce((n,r)=>n+r.km,0),other=d=>s.activities.filter(a=>a.date===d&&a.sport!=='run'&&a.sec).map(a=>`${SPORTS[a.sport].toLowerCase()}, ${Math.round(a.sec/60)} min`).join(' y ');
  const row=d=>{const k=done(d.date);return `<li><button class="line session ${d.kind} ${d.date===t?'today':''}" data-act="session" data-id="${d.date}"><span class="when">${new Date(d.date+'T12:00:00').toLocaleDateString('es-ES',{weekday:'short'})}<b>${Number(d.date.slice(8))}</b></span><span class="grow"><h3>${esc(d.title)}${d.optional?' <small>opcional</small>':''}</h3>${d.kind==='rest'?'':`<span class="soft">${esc(p&&!d.custom?d.text.replace(/^Ritmo [^.]*\.\s*/,''):d.text)}</span>`}${k||other(d.date)?`<span class="ok">Hecho: ${[k&&fmt(k)+' km',other(d.date)].filter(Boolean).join(' y ')}</span>`:''}</span><span class="num">${d.km?fmt(d.km)+' km':d.min?d.min+' min':''}</span></button></li>`};
  const p=ref&&Plan.paces(ref.v);
  return `<section class="chart light ${li.level}"><i aria-hidden="true"></i><div><h3>${title}</h3><p>${advice}</p>${li.why.length?`<p class="soft">Motivo: ${li.why.join(', ')}.</p>`:''}</div></section>
  <section class="chart now"><p class="soft">Hoy</p><h2>${esc(today.title)}${today.km?`, ${fmt(today.km)} km`:''}</h2><p>${esc(today.text)}</p></section>
  <section class="block"><div class="head"><h2>Esta semana</h2><button class="plain" data-act="planSetup">Ajustar</button></div><p class="soft">${now.name}, unos ${now.km} km. Toca un día para moverlo o cambiarlo.${p?` Los rodajes suaves y la tirada larga, entre ${Training.fmtTime(p.easy[0])} y ${Training.fmtPace(p.easy[1])}.`:''}</p>${calLine()}<ul class="list sheetlist" style="margin-top:12px">${now.days.map(row).join('')}</ul><details class="more"><summary>Semana que viene: ${next.name.toLowerCase()}, ${next.km} km</summary><ul class="list sheetlist">${next.days.map(row).join('')}</ul></details>
  <details class="more"><summary>Ver las próximas ${ahead.length} semanas</summary>${Charts.card('Kilómetros previstos',race?.date?`Hasta ${esc(race.name)}.`:'Sin fecha de carrera, el plan construye base en ciclos de cuatro semanas.',`Esta semana: ${now.km} km`,Charts.columns({label:'Kilómetros previstos por semana',format:x=>fmt(x,0),every:Math.ceil(ahead.length/6),data:ahead.map((w,i)=>({label:nice(w.monday,{day:'numeric',month:'numeric'}),parts:[[i?'s1 past':'s1',w.km]],tip:`Semana del ${nice(w.monday,{day:'numeric',month:'short'})}: ${w.km} km, ${w.name.toLowerCase()}`}))}))}</details>
  ${p?`<details class="more"><summary>Tus ritmos</summary><dl class="facts"><div><dt>Suave</dt><dd>${Training.fmtTime(p.easy[0])} a ${Training.fmtTime(p.easy[1])}</dd></div><div><dt>Umbral</dt><dd>${Training.fmtTime(p.threshold)}</dd></div><div><dt>Series</dt><dd>${Training.fmtTime(p.interval)}</dd></div><div><dt>Referencia</dt><dd>${Training.fmtTime(ref.sec)}</dd></div></dl><p class="soft" style="margin-top:12px">Por kilómetro, a partir de ${fmt(ref.km,2)} km el ${showDate(ref.date)}, con las fórmulas de Daniels.</p></details>`:'<p class="soft" style="margin-top:14px">Sin una marca reciente no puedo calcular tus ritmos.</p>'}</section>
  <section class="block"><div class="head"><h2>Gimnasio</h2></div><div class="panel" style="margin:0">${gymStrip()}<p class="soft">${gymText()}</p></div></section>
  <p class="soft" style="margin-top:18px">Plan orientativo. Ante un dolor que cambia tu forma de correr, para y consúltalo.</p>`}
const KINDS=[['easy','Rodaje suave'],['hard','Series o ritmo'],['long','Tirada larga'],['bike','Bici'],['gym','Fuerza'],['rest','Descanso']];
function planDay(date){return Plan.week(s.plan,planRace(),planRaces(),Plan.reference(runs(),s.races,day()),Training.monday(date)).days.find(d=>d.date===date)}
function sheetSession(date){
  const d=planDay(date),c=s.plan.custom?.[date];
  openSheet(nice(date,{weekday:'long',day:'numeric',month:'long'}).replace(/^./,x=>x.toUpperCase()),`<p><b>${esc(d.title)}</b>${d.km?`, ${fmt(d.km)} km`:d.min?`, ${d.min} min`:''}</p>${d.text?`<p class="soft">${esc(d.text)}</p>`:''}${moveBlock(d)}<details class="more"><summary>Cambiar la sesión</summary><form id="sessionform" data-id="${date}"><label for="skind">Cámbialo por</label><select id="skind" name="kind">${options(KINDS,KINDS.some(k=>k[0]===d.kind)?d.kind:'easy')}</select><div class="two"><div><label for="skm">Kilómetros</label><input id="skm" name="km" inputmode="decimal" autocomplete="off" value="${d.km?String(d.km).replace('.',','):''}"></div><div><label for="smin">Minutos</label><input id="smin" name="min" inputmode="numeric" autocomplete="off" value="${d.min||''}"></div></div><label for="stext">Nota (opcional)</label><input id="stext" name="text" maxlength="160" value="${esc(c?.text||'')}">${errorLine}<div class="actions"><button class="primary">Guardar cambio</button>${c?`<button type="button" data-act="sessionReset" data-id="${date}">Volver al plan</button>`:''}</div></form></details>`)}
function sheetPlan(){
  const t=day(),l=planRaces().filter(r=>!r.result&&!(r.date&&r.date<t)),c=s.plan||{},km=c.km||Plan.usual(runs(),t)||'';
  openSheet('Tu plan',`<form id="planform">${l.length?`<label for="planrace" style="margin-top:0">Carrera que manda</label><select id="planrace" name="race">${options(l.map(r=>[r.id,r.name+(r.date?`, ${showDate(r.date)}`:', sin fecha')]),planRace()?.id)}</select>`:'<p class="soft">Sin carreras futuras, el plan construirá base.</p>'}<div class="two"><div><label for="plandays">Días por semana</label><select id="plandays" name="days">${options([[5,'5'],[6,'5 o 6']],c.days||5)}</select></div><div><label for="plankm">Km por semana</label><input id="plankm" name="km" inputmode="decimal" required value="${esc(String(km).replace('.',','))}"></div></div><p class="soft" style="margin-top:12px">Pon los kilómetros que ya haces sin molestias, no los que te gustaría hacer.</p>${errorLine}<button class="primary">${s.plan?'Guardar':'Crear plan'}</button></form>`)}
