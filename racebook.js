'use strict';
// Catálogo de carreras en Europa y lógica para sugerirlas. Fechas revisadas el 23/12/2026; confirmar siempre con cada organización.
const Racebook=(()=>{
  const T=typeof module!=='undefined'?require('./training.js'):Training,M=42.195,H=21.0975,CHECKED='2026-12-23';
  // Un número es la ficha en el calendario oficial de AIMS; un texto, la web de la propia carrera o serie.
  const A='https://aims-worldrunning.org/races/',S='https://superhalfs.com/';
  const ROWS=[
    ['2027-01-10','10K Valencia Ibercaja','Valencia','España',[10],'https://10kvalencia.com/'],
    ['2027-01-24','Media de Santa Pola','Santa Pola','España',[H],'https://www.mitjasantapola.com/'],
    ['2027-01-24','Maratón de Nicosia','Nicosia','Chipre',[M,H],918],
    ['2027-01-31','Maratón Thermen','Bad Füssing','Alemania',[M,H],10493],
    ['2027-02-07','Media de Cascais','Cascais','Portugal',[H],10238],
    ['2027-02-14','Media de Barcelona','Barcelona','España',[H],'https://mitjamarato.barcelona/'],
    ['2027-02-14','Marató bp Castelló','Castellón','España',[M],'https://www.maratonbpcastellon.com/'],
    ['2027-02-14','Media de Romeo y Julieta','Verona','Italia',[H],10027],
    ['2027-02-21','Maratón de Sevilla','Sevilla','España',[M],'https://www.zurichmaratonsevilla.es/'],
    ['2027-02-21','Media de Nápoles','Nápoles','Italia',[H],10060],
    ['2027-02-27','10 km del Grupo','Gijón','España',[10],'https://migijon.com/ya-a-la-venta-los-dorsales-para-los-10k-del-grupo-covadonga/','Circuito homologado.'],
    ['2027-02-28','Maratón de Malta','Malta','Malta',[M,H],895],
    ['2027-03-07','Media de Málaga','Málaga','España',[H],'https://www.mediamaratonmalaga.com/'],
    ['2027-03-07','Media de Lisboa','Lisboa','Portugal',[H],S,'Serie SuperHalfs.'],
    ['2027-03-14','Maratón de Barcelona','Barcelona','España',[M],'https://zurichmaratobarcelona.es/'],
    ['2027-03-14','Media de Varsovia','Varsovia','Polonia',[H],S,'Serie SuperHalfs Europa.'],
    ['2027-04-03','Media de Praga','Praga','Chequia',[H],684,'Serie SuperHalfs.'],
    ['2027-04-04','Media de Madrid','Madrid','España',[H],'https://www.mediomaratonmadrid.es/'],
    ['2027-04-04','Media de Berlín','Berlín','Alemania',[H],S,'Serie SuperHalfs.'],
    ['2027-04-04','Maratón de Milán','Milán','Italia',[M],702],
    ['2027-04-10','10 km Villa de Laredo','Laredo','España',[10],'https://www.10kmlaredo.es/','Un metro de desnivel máximo, según la organización.'],
    ['2027-04-11','Maratón de Zúrich','Zúrich','Suiza',[M],713],
    ['2027-04-11','Maratón de Hannover','Hannover','Alemania',[M,H],10018],
    ['2027-04-11','Maratón de Enschede','Enschede','Países Bajos',[M],710],
    ['2027-04-11','Maratón de Bratislava','Bratislava','Eslovaquia',[M,H],687],
    ['2027-04-11','Maratón de Cluj-Napoca','Cluj-Napoca','Rumanía',[M,H],10148],
    ['2027-04-17','Media de Belgrado','Belgrado','Serbia',[H],S,'Serie SuperHalfs Europa.'],
    ['2027-04-18','Maratón de Zaragoza','Zaragoza','España',[M],'https://www.zaragozamaraton.com/'],
    ['2027-04-18','Media de Almería','Almería','España',[H],'https://mediomaratonalmeria.com/'],
    ['2027-04-18','Maratón de Viena','Viena','Austria',[M,H],706,'La media es de la serie SuperHalfs Europa.'],
    ['2027-04-18','Media de Padua','Padua','Italia',[H],712],
    ['2027-04-18','Maratón de Cracovia','Cracovia','Polonia',[M],708],
    ['2027-04-18','Media de Estambul','Estambul','Turquía',[H],10054],
    ['2027-04-24','Maratón de Bergen','Bergen','Noruega',[M,H],10004],
    ['2027-04-25','Rock ’n’ Roll Madrid','Madrid','España',[M,H],'https://rocknrollmadridrun.com/'],
    ['2027-04-25','Maratón de Hamburgo','Hamburgo','Alemania',[M],716],
    ['2027-04-25','Media de Dubrovnik','Dubrovnik','Croacia',[H],10188],
    ['2027-04-25','Media de Atenas','Atenas','Grecia',[H],10414],
    ['2027-05-02','Maratón de Praga','Praga','Chequia',[M],730],
    ['2027-05-02','Maratón de Belfast','Belfast','Reino Unido',[M],1113],
    ['2027-05-09','Maratón de Copenhague','Copenhague','Dinamarca',[M],736],
    ['2027-05-09','Maratón de Ginebra','Ginebra','Suiza',[M,H],1153],
    ['2027-05-16','Media de Riga','Riga','Letonia',[H],S,'Serie SuperHalfs Europa.'],
    ['2027-05-23','Maratón de Salzburgo','Salzburgo','Austria',[M,H],10001],
    ['2027-05-29','Maratón de Estocolmo','Estocolmo','Suecia',[M],745],
    ['2027-06-06','Maratón de Cork','Cork','Irlanda',[M,H,10],751],
    ['2027-06-12','Media de Helsinki','Helsinki','Finlandia',[H],10145],
    ['2027-06-19','Maratón del Sol de Medianoche','Tromsø','Noruega',[M,H],762],
    ['2027-08-21','Media de Estocolmo','Estocolmo','Suecia',[H],S,'Serie SuperHalfs Europa.'],
    ['2027-08-28','Maratón de Stavanger','Stavanger','Noruega',[M,H],10144],
    ['2027-08-28','Maratón de Helsinki','Helsinki','Finlandia',[M],10198],
    ['2027-09-12','Maratón de Münster','Münster','Alemania',[M],1115],
    ['2027-09-19','Media de Copenhague','Copenhague','Dinamarca',[H],803,'Serie SuperHalfs.'],
    ['2027-09-19','Media de Udine','Udine','Italia',[H],826],
    ['2027-09-26','Maratón de Berlín','Berlín','Alemania',[M],822],
    ['2027-09-26','Media de Trento','Trento','Italia',[H],10115],
    ['2027-09-26','Maratón del Wachau','Krems','Austria',[M,H],812],
    ['2027-09-26','Maratón del Lago Ness','Inverness','Reino Unido',[M],821],
    ['2027-10-03','Media de Cardiff','Cardiff','Reino Unido',[H],S,'Serie SuperHalfs.'],
    ['2027-10-16','Bilbao Night Run Fest','Bilbao','España',[H,10],'https://www.bilbaonightrun.com/','Se corre de noche.'],
    ['2027-10-16','Media nocturna de Salónica','Salónica','Grecia',[H,10],10007],
    ['2027-10-17','Maratón de Palma','Palma','España',[M,H],10133],
    ['2027-10-24','Media de Valencia','Valencia','España',[H],'https://www.valenciaciudaddelrunning.com/medio/medio/','El plazo del sorteo cerró el 16 de noviembre de 2026.'],
    ['2027-10-24','Maratón de Dublín','Dublín','Irlanda',[M],869],
    ['2027-10-24','Maratón de Venecia','Venecia','Italia',[M],863],
    ['2027-10-24','Maratón de Lausana','Lausana','Suiza',[M],860],
    ['2027-10-24','Maratón de Amberes','Amberes','Bélgica',[M],709],
    ['2027-10-31','Maratón de Fráncfort','Fráncfort','Alemania',[M],858],
    ['2027-10-31','Maratón de Lucerna','Lucerna','Suiza',[M,H],862],
    ['2027-11-07','Maratón de Estambul','Estambul','Turquía',[M],882],
    ['2027-11-14','Behobia–San Sebastián','San Sebastián','España',[20],'https://www.behobia-sansebastian.com/'],
    ['2027-11-28','Media de Milán','Milán','Italia',[H],10401],
    ['2027-11-28','Media de Sevilla','Sevilla','España',[H],'https://calendario.adesp.es/competicion/medio-maraton-de-sevilla-c27-0725/','',true],
    ['2027-12-05','Maratón de Valencia','Valencia','España',[M],'https://www.valenciaciudaddelrunning.com/maraton/maraton/','El plazo del sorteo cerró el 21 de diciembre de 2026.'],
    ['2028-02-20','Maratón de Sevilla','Sevilla','España',[M],652]
  ];
  const slug=x=>x.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const BOOK=ROWS.map(([date,name,city,country,km,src,note='',provisional=false])=>({id:`${slug(name).slice(0,28)}-${date.slice(0,4)}`,date,name,city,country,km,note,provisional,aims:typeof src==='number',url:typeof src==='number'?`${A}${src}.html`:src}));
  const days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5),same=(a,b)=>Math.abs(a-b)<.2;
  const label=km=>same(km,M)?'Maratón':same(km,H)?'Media':`${String(km).replace('.',',')} km`;
  /** Carreras con las que ya cuentas: ni ideas, ni descartadas, ni terminadas. */
  const firm=(races,today)=>races.filter(r=>!r.result&&r.date>=today&&!['idea','no'].includes(r.status));
  /** Carrera tuya que queda demasiado cerca para correr ambas bien. */
  function clash(date,km,mine){const gap=k=>k>30?28:k>14?13:6;return mine.find(r=>{const n=days(date,r.date);return Math.abs(n)<=(n>=0?gap(km):gap(r.km))})||null}
  function search({km,where,month},today,book=BOOK){return book.filter(r=>r.date>=today&&(!km||r.km.some(k=>same(k,km)))&&(!where||(where==='es')===(r.country==='España'))&&(!month||r.date.slice(0,7)===month))}
  const weeks=n=>{const w=Math.round(n/7);return w===1?'1 semana':`${w} semanas`};
  /** Propuestas según tu calendario. Hasta dos en España y dos fuera por cada motivo. */
  function suggest(races,today,book=BOOK){
    const mine=firm(races,today),out=[],used=new Set(races.map(r=>r.ref).filter(Boolean));
    for(const g of mine.filter(r=>r.km>=15).sort((a,b)=>a.date.localeCompare(b.date))){
      const others=mine.filter(r=>r!==g),rules=g.km>30?[[H,28,77,49,'Ensayo de ritmo, con margen para recuperar']]:[[10,14,42,28,'Comprueba si tu ritmo objetivo es realista'],[H,42,77,56,'Ensayo completo de la distancia']];
      const pick=(l,key)=>{l.sort((a,b)=>a.score-b.score);return [...l.filter(x=>x.race.country==='España').slice(0,2),...l.filter(x=>x.race.country!=='España').slice(0,2)].sort((a,b)=>a.race.date.localeCompare(b.race.date)).map(x=>({...x,goal:g.name,key}))};
      const tests=[];
      for(const [km,a,z,ideal,why] of rules){const l=[];for(const r of book){const n=days(r.date,g.date);if(r.date<today||used.has(r.id)||!r.km.some(k=>same(k,km))||n<a||n>z||clash(r.date,km,others))continue;l.push({race:r,km,score:Math.abs(n-ideal),why:`${label(km)}, ${weeks(n)} antes. ${why}.`})}tests.push(...pick(l,'test'))}
      if(tests.length)out.push({title:`Antes de ${g.name}`,items:tests.sort((a,b)=>a.race.date.localeCompare(b.race.date))});
      if(g.status==='sorteo'){const l=[];for(const r of book){const n=days(r.date,g.date),k=r.km.find(k=>same(k,g.km));if(!k||r.date<today||used.has(r.id)||!n&&r.city&&g.name.includes(r.city)||n>56||n<-84||clash(r.date,k,others))continue;l.push({race:r,km:k,score:Math.abs(n),why:n>3?`${weeks(n)} antes.`:n<-3?`${weeks(-n)} después.`:'El mismo fin de semana.'})}
        const b=pick(l,'b');if(b.length)out.push({title:`Si no te toca ${g.name}`,items:b})}
    }
    return out;
  }
  /** Pasos por kilómetro. mode: 'igual', o 'progresivo' (sales un 1 % más lento y acabas un 1 % más rápido). El total siempre cuadra. */
  function splits(km,sec,mode='igual'){
    const step=km<=12?1:5,marks=[];for(let k=step;k<km-.05;k+=step)marks.push(k);if(km>30)marks.push(H);marks.push(km);marks.sort((a,b)=>a-b);
    const at=x=>{const f=x/km;return sec*(mode==='progresivo'?f+.01*f*(1-f):f)};
    return marks.map((k,i)=>{const a=i?marks[i-1]:0;return {km:k,time:Math.round(at(k)),pace:Math.round((at(k)-at(a))/(k-a)),half:km>30&&same(k,H)}});
  }
  return {BOOK,CHECKED,label,firm,clash,search,suggest,splits,days};
})();
if(typeof module!=='undefined')module.exports=Racebook;

// Pantallas: temporada, buscador y ficha de cada carrera.
const RACE_STATUS=[['','Sin indicar'],['idea','La estoy valorando'],['sorteo','Pendiente de sorteo'],['inscrito','Inscrito'],['no','Sin plaza']];
const PREP=[['viaje','Viaje y alojamiento'],['dorsal','Dónde y cuándo se recoge el dorsal'],['recorrido','Recorrido y desnivel mirados'],['zapatillas','Zapatillas probadas en un rodaje largo'],['comida','Desayuno y geles ensayados en entrenamientos',15],['ritmo','Ritmo de salida decidido']];
let raceFind=false,findKm='',findWhere='',findMonth='',findMore=15,splitGoal='sec',splitMode='igual';
const planRaces=()=>s.races.filter(r=>r.result||!['idea','no'].includes(r.status));
const outLink=(url,text)=>`<a class="out" href="${url}" target="_blank" rel="noopener noreferrer">${text}</a>`;
const statusTag=r=>r.status?`<span class="tag ${r.status}">${RACE_STATUS.find(x=>x[0]===r.status)[1]}</span>`:'';
function season(t){
  const l=s.races.filter(r=>r.date>=t&&!r.result&&r.status!=='no').sort((a,b)=>a.date.localeCompare(b.date)),from=t.slice(0,7),y=Number(t.slice(0,4)),m0=Number(t.slice(5,7))-1,months=Array.from({length:13},(_,i)=>new Date(y,m0+i,1,12)),ends=[];
  const pins=l.map(r=>{const d=new Date(r.date+'T12:00:00'),i=(d.getFullYear()-y)*12+d.getMonth()-m0;if(i>12)return '';const x=(i+(d.getDate()-1)/31)/13*100;let k=ends.findIndex(e=>x-e>=14);if(k<0)k=ends.length;ends[k]=x;return `<button class="pin ${r.status||''}" style="left:${Math.min(x,95)}%;bottom:${k*44}px" data-act="raceView" data-id="${esc(r.id)}" aria-label="${esc(r.name)}, ${showDate(r.date)}"><span>${fmt(r.km,0)}</span></button>`}).filter(Boolean);
  return pins.length?`<section class="chart season"><h3>Tu temporada</h3><p class="soft">Cada marca es una carrera, con sus kilómetros. Tócala para prepararla.</p><div class="pins" style="height:${Math.max(1,ends.length)*44}px">${pins.join('')}</div><ol aria-hidden="true">${months.map(d=>`<li>${'EFMAMJJASOND'[d.getMonth()]}</li>`).join('')}</ol></section>`:''}
function bookRow(r,why){return `<li><button class="line" data-act="raceFound" data-id="${r.id}"><span class="when">${nice(r.date,{month:'short'}).replace('.','')}<b>${Number(r.date.slice(8))}</b></span><span class="grow"><h3>${esc(r.name)}</h3><span class="soft">${r.name.includes(r.city)?r.country:`${r.city}, ${r.country}`}. ${why||r.km.map(Racebook.label).join(' y ')}</span></span></button></li>`}
function trainRaces(list,t){
  if(raceFind)return raceFinder(t);
  const groups=Racebook.suggest(s.races,t);
  return season(t)+races(list,t)+`<section class="block"><div class="head"><h2>Ideas para ti</h2><button class="plain" data-act="raceFind">Buscar</button></div>${groups.length?`<p class="soft">Elegidas por fecha, para que encajen con las carreras que ya tienes. No tienen en cuenta tu forma física.</p>${groups.map((g,i)=>`<details class="more" ${i?'':'open'}><summary>${esc(g.title)}</summary><ul class="list book">${g.items.map(x=>bookRow(x.race,x.why)).join('')}</ul></details>`).join('')}`:`<p class="soft">Añade una carrera objetivo de 15 km o más, con fecha, y te propondré pruebas que encajen antes.</p>`}<div class="actions"><button data-act="raceFind">Ver carreras en Europa</button></div></section>`}
function raceFinder(t){
  const l=Racebook.search({km:Number(findKm)||0,where:findWhere,month:findMonth},t),months=[...new Set(Racebook.BOOK.filter(r=>r.date>=t).map(r=>r.date.slice(0,7)))],mon=m=>nice(m+'-15',{month:'long',year:'numeric'}).replace(/^./,x=>x.toUpperCase());
  return `<div class="head"><h2>Carreras en Europa</h2><button class="plain" data-act="raceFind">Volver</button></div><div class="two"><div><label for="findkm" style="margin-top:0">Distancia</label><select id="findkm">${options([['','Todas'],['10','10 km'],['21.0975','Media'],['42.195','Maratón']],findKm)}</select></div><div><label for="findwhere" style="margin-top:0">Dónde</label><select id="findwhere">${options([['','Toda Europa'],['es','España'],['fuera','Fuera de España']],findWhere)}</select></div></div><label for="findmonth">Mes</label><select id="findmonth">${options([['','Cualquiera'],...months.map(m=>[m,mon(m)])],findMonth)}</select>
  <p class="soft" role="status" style="margin:18px 0 10px">${plural(l.length,'carrera','carreras')}</p>${l.length?`<ul class="list book">${l.slice(0,findMore).map(r=>bookRow(r)).join('')}</ul>${l.length>findMore?'<button class="plain" data-act="raceMore">Ver más</button>':''}`:'<p>Ninguna coincide. Prueba con otro mes u otra distancia.</p>'}
  <p class="soft" style="margin-top:18px">Selección propia, no están todas. Fechas revisadas el ${showDate(Racebook.CHECKED)} en el calendario de AIMS y en las webs de las carreras. Confírmalas antes de reservar nada.</p>`}
function sheetFound(id){
  const r=Racebook.BOOK.find(x=>x.id===id),mine=s.races.find(x=>x.ref===id),hit=mine?null:Racebook.clash(r.date,Math.max(...r.km),Racebook.firm(s.races,day()));
  openSheet(esc(r.name),`<p>${esc(r.city)}, ${esc(r.country)}. <b>${nice(r.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'})}</b>, ${inDays(r.date)}.</p>${r.provisional?'<p class="soft">Fecha provisional.</p>':''}${r.note?`<p class="soft">${esc(r.note)}</p>`:''}${hit?`<div class="note warn"><p>Queda muy cerca de ${esc(hit.name)} (${showDate(hit.date,{day:'numeric',month:'short'})}). Correr las dos a tope no es buena idea.</p></div>`:''}
  <p>${outLink(r.url,r.aims?'Ver la carrera en AIMS':'Más información')}</p>${mine?`<div class="actions"><button class="primary" data-act="raceView" data-id="${esc(mine.id)}">Ver mi ficha</button></div>`:`<form id="foundform" data-id="${r.id}">${r.km.length>1?`<label for="foundkm">Distancia</label><select id="foundkm" name="km">${options(r.km.map(k=>[k,Racebook.label(k)]),r.km.find(k=>String(k)===findKm)||r.km[0])}</select>`:`<input type="hidden" name="km" value="${r.km[0]}">`}<label for="foundstatus">Tu situación</label><select id="foundstatus" name="status">${options(RACE_STATUS.slice(1,4),'idea')}</select><p class="soft" style="margin-top:8px">Mientras la valoras, no cambia tu plan.</p>${errorLine}<button class="primary">Guardar en mis carreras</button></form>`}`)}
const raceRuns=()=>[...runs(),...s.races.filter(r=>r.result&&r.date).map(r=>({km:r.km,sec:r.result,date:r.date}))];
function splitGoals(r){const p=Training.predict(raceRuns(),r.km,day());return [...(r.sec?[['sec','Objetivo',r.sec]]:[]),...(r.dream?[['dream','Para nota',r.dream]]:[]),...(p?[['now','Tu nivel hoy',Math.round(p.sec)]]:[])]}
function splitTable(r){
  const goals=splitGoals(r);if(!goals.length)return '<p class="soft">Pon un tiempo objetivo y verás los pasos por kilómetro.</p>';
  const g=goals.find(x=>x[0]===splitGoal)||goals[0],btn=(k,v,l,on)=>`<button type="button" data-act="split" data-k="${k}" data-id="${esc(r.id)}" data-v="${v}" aria-pressed="${on}">${l}</button>`;
  return `<div class="seg">${goals.map(x=>btn('goal',x[0],x[1],x===g)).join('')}</div><div class="seg">${btn('mode','igual','Ritmo constante',splitMode==='igual')}${btn('mode','progresivo','De menos a más',splitMode==='progresivo')}</div><p><b class="num">${Training.fmtTime(g[2])}</b>, a ${Training.goalPace(g[2],r.km)} de media.</p><div class="scroll free"><table><thead><tr><th>Kilómetro</th><th>Paso</th><th>Ritmo</th></tr></thead><tbody>${Racebook.splits(r.km,g[2],splitMode).map(x=>`<tr><td>${x.half?'Media':fmt(x.km,x.km%1?2:0)}</td><td><b>${Training.fmtTime(x.time)}</b></td><td>${Training.fmtTime(x.pace)}</td></tr>`).join('')}</tbody></table></div>`}
function sheetRaceView(id){
  const r=s.races.find(x=>x.id===id),t=day(),b=Racebook.BOOK.find(x=>x.id===r.ref),n=r.date?daysTo(r.date):null,prep=PREP.filter(p=>!p[2]||r.km>=p[2]),done=prep.filter(p=>r.prep?.[p[0]]).length;
  openSheet(esc(r.name),`${n!==null&&n>=0?`<p class="big">${n?fmt(n):'Hoy'} <small>${n?n===1?'día':'días':''}</small></p>`:''}<p>${r.date?nice(r.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'}).replace(/^./,x=>x.toUpperCase()):'Sin fecha'}. ${fmt(r.km,2)} km. ${statusTag(r)}</p>
  ${r.status==='sorteo'?'<p class="soft">Si te toca, cambia la situación a «Inscrito». Si no, a «Sin plaza» y dejará de contar en tu plan.</p>':''}${b?`<p>${outLink(b.url,'Más información')}</p>`:''}
  <p>${raceText(r,Training.predict(raceRuns(),r.km,t))}</p><section class="block"><h2>Pasos por kilómetro</h2><div id="splits" style="margin-top:12px">${splitTable(r)}</div></section>
  <section class="block"><h2>Antes de la salida</h2><p class="soft">${done} de ${prep.length} listo${done===1?'':'s'}</p><ul class="list">${prep.map(([k,l])=>`<li><label class="line check"><input type="checkbox" data-prep="${k}" data-id="${esc(r.id)}" ${r.prep?.[k]?'checked':''}><i></i><span class="grow"><span>${l}</span></span></label></li>`).join('')}</ul></section>
  <div class="actions"><button class="primary" data-act="race" data-id="${esc(r.id)}">Editar</button>${r.date?`<button data-act="raceCal" data-id="${esc(r.id)}">Al calendario</button>`:''}</div>`)}
function raceCalendar(r){const d=r.date.replaceAll('-',''),e=Training.addDays(r.date,1).replaceAll('-',''),x=v=>v.replace(/[\\;,]/g,'\\$&').replace(/[\r\n]+/g,' ');return ['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//NORTE//ES','CALSCALE:GREGORIAN','BEGIN:VEVENT',`UID:norte-carrera-${d}-${Math.round(r.km*10)}@norte`,`DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g,'')}`,`DTSTART;VALUE=DATE:${d}`,`DTEND;VALUE=DATE:${e}`,`SUMMARY:${x(r.name)}`,'END:VEVENT','END:VCALENDAR',''].join('\r\n')}
