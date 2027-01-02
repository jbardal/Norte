'use strict';
process.env.TZ='Europe/Madrid';
const test=require('node:test'),assert=require('node:assert/strict'),T=require('./training.js');
const run=(date,km,sec=0)=>({id:date+km,date,km,sec,sport:'run'});
test('tiempos',()=>{assert.equal(T.parseTime('45'),2700);assert.equal(T.parseTime('45:30'),2730);assert.equal(T.parseTime('1:32:10'),5530);assert.ok(Number.isNaN(T.parseTime('abc')));assert.equal(T.parseTime(''),null);assert.equal(T.fmtTime(5530),'1:32:10');assert.equal(T.fmtPace(239.6),'4:00 /km')});
test('CSV de Strava con columnas repetidas, comillas y hora UTC',()=>{
  const csv='Activity ID,Activity Date,Activity Name,Activity Type,Elapsed Time,Distance,Elapsed Time,Moving Time,Distance\n99,"Dec 3, 2026, 11:30:05 PM","Rodaje, ""suave""\ncon salto",Run,3000,10.00,3000.0,2900.0,10004.5\n100,"Dec 4, 2026, 6:00:00 AM",Pesas,Weight Training,3600,0,3600,3500,0\n101,mal,x,Run,1,1,1,1,1\n';
  const {items,skipped}=T.fromCsv(csv);assert.equal(skipped,1);assert.deepEqual([items[0].id,items[0].date,items[0].km,items[0].sec,items[0].sport],['strava:99','2026-12-04',10,2900,'run']);assert.match(items[0].name,/"suave"/);assert.equal(items[1].sport,'gym')});
test('CSV en español y con punto y coma',()=>{const {items}=T.fromCsv('ID de actividad;Fecha de la actividad;Nombre de la actividad;Tipo de actividad;Tiempo transcurrido;Distancia\n7;3 dic 2026, 7:12:05;Rodaje;Carrera;1800;5,25\n');assert.deepEqual([items[0].date,items[0].km,items[0].sport],['2026-12-03',5.25,'run'])});
test('CSV desconocido',()=>assert.throws(()=>T.fromCsv('a,b\n1,2'),/columnas/));
test('fecha inexistente en texto no se acepta como otra cosa',()=>assert.ok(isNaN(T.parseDate('hola'))));
test('FIT: resumen de sesión en ambos órdenes de bytes',()=>{
  for(const little of [true,false]){
    const F=[[2,4,1165302000],[8,4,2700000],[9,4,1050000],[22,2,85],[5,1,1],[16,1,152]],body=[0x40,0,little?0:1,...(little?[18,0]:[0,18]),F.length];
    for(const [n,s] of F)body.push(n,s,0);body.push(0);
    for(const [,s,x] of F){const b=[];for(let i=0;i<s;i++)b.push(Math.floor(x/256**i)%256);body.push(...(little?b:b.reverse()))}
    const head=[14,16,0,0,body.length%256,body.length>>8,0,0,46,70,73,84,0,0],a=T.fromFit(new Uint8Array([...head,...body,0,0]).buffer,'x').items[0];
    assert.deepEqual([a.km,a.sec,a.elev,a.hr,a.sport],[10.5,2700,85,152,'run']);assert.equal(a.start,new Date((1165302000+631065600)*1000).toISOString());
  }
  assert.throws(()=>T.fromFit(new Uint8Array(20).buffer),/dañado/)});
test('importar dos veces no duplica y sustituye el registro manual',()=>{
  const a={...run('2026-12-03',10.02,2900),start:'2026-12-03T07:00:00.000Z'},logs=[{id:'m',type:'km',date:'2026-12-03',value:10},{id:'n',type:'book',date:'2026-12-03',value:1}];
  const r=T.merge([],[a],logs);assert.deepEqual([r.added,r.replaced,r.logs.length],[1,1,1]);
  const again=T.merge(r.activities,[a,{...a,id:'file:otro',start:'2026-12-03T07:00:30.000Z'}],r.logs);assert.deepEqual([again.added,again.duplicates],[0,2]);
  assert.equal(T.merge(r.activities,[{...a,id:'tarde',start:'2026-12-03T19:00:00.000Z'}],[]).added,1)});
test('ritmo anual',()=>{
  let p=T.yearProgress(1000,2000,'2027','2027-07-02');assert.equal(Math.round(p.expected),1003);assert.equal(p.state,'active');assert.equal(Math.round(p.projection),1995);
  assert.deepEqual(T.yearProgress(0,2000,'2027','2026-12-22'),{state:'future',starts:10});
  p=T.yearProgress(1900,2000,'2027','2028-03-01');assert.equal(p.state,'closed');assert.equal(p.percent,95)});
test('semanas de lunes a domingo',()=>{const w=T.weeks([run('2026-12-20',8),run('2026-12-21',5),run('2026-12-22',6)],'2026-12-22',2);assert.deepEqual(w.map(x=>x.km),[8,11]);assert.equal(w[1].from,'2026-12-21')});
test('resumen sin datos no inventa valores',()=>{const s=T.summary([],'2026-12-22');assert.deepEqual([s.week,s.change,s.pace,s.longest],[0,null,null,0])});
test('predicción de Riegel y falta de base',()=>{const p=T.predict([run('2026-12-10',10,2500)],21.0975,'2026-12-22');assert.equal(Math.round(p.sec),Math.round(2500*2.10975**1.06));assert.equal(T.predict([run('2026-12-10',6,1500)],42.195,'2026-12-22'),null);assert.equal(T.predict([run('2026-06-10',10,2500)],10,'2026-12-22'),null)});
test('correlación solo con 14 días',()=>{const a=Array.from({length:14},(_,i)=>({date:T.addDays('2026-12-01',i),value:i}));assert.equal(T.correlation(a,a).r,1);assert.equal(T.correlation(a.slice(1),a).r,null)});
test('foto y cita: sin repetir pareja en tres años, con autor y fuente',()=>{
  const D=require('./daily.js'),{QUOTES}=require('./quotes.js'),fs=require('node:fs'),seen=new Set();let same=0,prev='';
  for(let i=0;i<306;i++){const p=D.dailyPick(T.addDays('2026-12-23',i));assert.ok(fs.existsSync(p.photo),p.photo);seen.add(p.photo+p.quote.id);if(p.quote.author===prev)same++;prev=p.quote.author}
  assert.equal(seen.size,306);assert.equal(D.ONE.length,51);assert.equal(new Set(QUOTES.map(q=>q.id)).size,65);assert.ok(same/306<.25,String(same));
  assert.ok(QUOTES.every(q=>q.text.length<=125&&/[.!?»]$/.test(q.text)&&q.author&&q.work&&q.today.length>10),QUOTES.filter(q=>q.text.length>125).map(q=>q.id).join())});
test('COROS: lee los ejemplos de la guía oficial y variantes',()=>{
  const C=require('./coros.js');
  const r=C.parseRecords(`Sport Records — 2026-09-19 to 2026-10-18 (3 records)

1. Sport(9807) — 2026-10-03
   Duration: 2:12:38 | Distance: 12.03 km
   Average Pace: 11:01 /km

2. Outdoor Run(100) — 2026-10-05
   Duration: 52:30 | Distance: 10.50 km
   labelId: 478123456789012345 | sportType: 100 | startTimestamp: 1791180000 | endTimestamp: 1791183150

3. Strength(402) — 2026-10-06
   Duration: 45:10
`);
  assert.equal(r.items.length,3);assert.equal(r.skipped,0);
  const [a,b,c]=r.items.map(x=>x.a);
  assert.deepEqual([a.sport,a.km,a.sec,a.date,a.start],['other',12.03,7958,'2026-10-03',undefined]);
  assert.deepEqual([b.id,b.sport,b.km,b.sec,b.date],['coros:478123456789012345','run',10.5,3150,'2026-10-05']);
  assert.deepEqual([c.sport,c.km,c.sec],['gym',0,2710]);
  assert.deepEqual(C.parseMetrics('Workout Time: 2:12:38\nDistance: 1,012.5 m\nAverage Heart Rate: 76 bpm\nElevation Gain: 120 m'),{km:1.0125,sec:7958,hr:76,elev:120});
  assert.deepEqual(C.parseSleep('Sleep Overview\n\n2026-10-15\nSleep Score: 91\nDaily Sleep: 7h 57min (incl. naps)\nMain Sleep Window: 2026-10-15 00:28 - 2026-10-15 08:30\nNaps Total: 0 min'),[{date:'2026-10-15',hours:7.95,score:91}]);
  assert.deepEqual(C.parseHrv('Sleep HRV\n2026-10-14\nAverage HRV: 58 ms\n2026-10-15\nAverage HRV: 61 ms\nNormal Range: 50-70 ms'),{date:'2026-10-15',hrv:61});
  assert.deepEqual(C.parseFacts('Recovery: 82%\nVO₂ max: 54\nHalf Marathon: 1:31:20\nMarathon: 3:12:00'),{recovery:'82%',vo2:'54',p21:'1:31:20',p42:'3:12:00'});
  assert.ok(!/[1-9]|León/.test(C.mask('Location: León | Distance: 12.03 km')));
  assert.equal(C.parseRecords('No records').items.length,0);
});
test('COROS: respuestas reales, codificadas como cadena JSON',()=>{
  const C=require('./coros.js'),wire=t=>C.plain(JSON.stringify(t));
  assert.equal(wire('a\nb'),'a\nb');assert.equal(C.plain('a\nb'),'a\nb');assert.equal(C.plain('"roto'),'"roto');
  assert.equal(C.parseRecords(wire('Sport Records — 2026-12-01 to 2026-12-20 (1 records)\n\n1. Outdoor Run(100) — 2026-12-03\n   Duration: 50:00 | Distance: 10.00 km')).items[0].a.km,10);
  assert.deepEqual(C.parseFacts(wire('Fitness Assessment Overview\n====\n\nVO2max: 54\nRunning Level: 81\nThreshold Pace: 4:21 /km\n5 km Prediction: 19:55\n10 km Prediction: 41:30\nHalf Marathon Prediction: 1:31:20\nMarathon Prediction: 3:14:00')),{vo2:'54',level:'81',tpace:'4:21',p10:'41:30',p21:'1:31:20',p42:'3:14:00'});
  assert.deepEqual(C.parseFacts(wire('Recovery Status\n====\n\nRecovery: 92%\nLevel: Fresh\nEstimated Full Recovery: 3h')),{recovery:'92%',full:'3h'});
  assert.deepEqual(C.parseLoad(wire('Training Load Assessment\n====\n\n2026-12-22\nComment: Maintaining\nLoad Ratio: 0.95\n\n2026-12-23\nComment: Optimized\nLoad Ratio: 1.10\n\n2026-12-21\nComment: Performance\nLoad Ratio: 0.80')),{load:'Óptima',ratio:'1.10'});
  assert.equal(C.parseSleep(wire('Sleep Overview\n====\nNote: dates\n\n2026-12-23\nSleep Score: 80\nDaily Sleep: 7h 5min'))[0].hours,7.08);
  assert.equal(C.parseHrv(wire('Sleep HRV — 2026-12-17 to 2026-12-23\n====\nNote: x\n\n2026-12-22\nAverage: 58 ms\n\n2026-12-23\nAverage: 61 ms')).hrv,61);
});
test('COROS: series diarias en bloques o en tabla',()=>{
  const C=require('./coros.js');
  assert.deepEqual(C.parseDaily('Training Load Assessment\n===\n\n2026-12-22\nComment: Maintaining\nShort-Term Load: 80\nLong-Term Load: 91\nLoad Ratio: 0.88','load'),{'2026-12-22':{st:80,lt:91}});
  assert.deepEqual(C.parseDaily('2026-12-22: 81%\n2026-12-23\nRecovery: 92%','recovery'),{'2026-12-22':{rec:81},'2026-12-23':{rec:92}});
  assert.deepEqual(C.parseDaily('| Date | Avg HR | Resting HR |\n|---|---|---|\n| 2026-12-22 | 61 | 47 |','heartRate'),{'2026-12-22':{rhr:47}});
  assert.deepEqual(C.parseDaily('2026-12-22\nTotal Steps: 12,345 steps','steps'),{'2026-12-22':{steps:12345}});
  assert.deepEqual(C.parseDaily('2026-12-23\nAverage HRV: 61 ms\nNormal Range: 50 - 70 ms','hrv'),{'2026-12-23':{hrv:61,hlo:50,hhi:70}});
});
test('gráficas: marcas redondas y cálculos',()=>{
  const {ticks}=require('./charts.js'),I=require('./insights.js');
  assert.deepEqual(ticks(0,43),[0,20,40,60]);assert.deepEqual(ticks(250,310,true),[240,260,280,300,320].slice(0,ticks(250,310,true).length));assert.ok(ticks(5,5).length>1);
  for(const [a,b] of [[0,.4],[1.02,1.31],[47,52],[0,21000]]){const t=ticks(a,b);assert.ok(t[0]<=a&&t.at(-1)>=b&&t.length<=6,[a,b,t].join())}
  const today='2026-12-23',run=(n,km=10,sec=3000,hr)=>({date:T.addDays(today,-n),km,sec,hr,sport:'run'});
  const c=I.cumulative([run(1),run(1,5),run(400)],'2026',today);assert.deepEqual(c.at(-1),[today,15]);
  assert.equal(I.calendar([run(0),run(200)],today).length,126);assert.equal(I.calendar([run(0)],today).filter(d=>d.count).length,1);
  assert.equal(I.streak([3,4,5,10,11,12].map(n=>run(n)),today),2);
  assert.equal(I.week([run(0),run(6),run(7)],today).now.km,20);assert.equal(I.load([run(0)],today).at(-1).lt,2.5);
  const faster=[2,6,10,14].map(n=>run(n,10,2800,150)).concat([40,45,50,55].map(n=>run(n,10,3000,150)));
  assert.match(I.findings({runs:faster,sleep:[],days:{},today})[0],/^Avanzas un 7,1 % más/);
  const days=Object.fromEntries(Array.from({length:35},(_,i)=>[T.addDays(today,-i),{rhr:i<7?54:48}]));
  assert.match(I.findings({runs:[],sleep:[],days,today})[0],/6 ppm por encima/);assert.deepEqual(I.findings({runs:[],sleep:[],days:{},today}),[]);
});
test('plan: ritmos, fases y volumen razonables',()=>{
  const P=require('./plan.js'),near=(a,b,d)=>assert.ok(Math.abs(a-b)<=d,`${a} no está cerca de ${b}`);
  // Valores de las tablas de Daniels: 21,1 km en 1:23:54 equivale a un VDOT de 55.
  near(P.vdot(21.0975,5034),55.3,.2);const p=P.paces(55);near(p.threshold,236,2);near(p.interval,217,2);near(P.vdot(5,1200),49.8,.3);
  const done={km:21.0975,date:'2026-12-13',result:5034},half={id:'h',name:'H',km:21.0975,sec:4800,date:''},ref=P.reference([],[done,half],'2026-12-23'),cfg={start:'2026-12-28',km:42,days:6};
  assert.equal(P.week(cfg,half,[done],ref,'2026-12-21').phase,'recuperacion');assert.equal(P.week(cfg,half,[done],ref,'2026-12-28').phase,'base');
  const marathon={id:'m',name:'M',km:42.195,date:'2027-05-09'};let longest=0,prev=null;
  for(let i=0;i<20;i++)for(const days of [5,6])for(const race of [half,marathon,{...half,date:'2027-04-11'}]){
    const w=P.week({...cfg,days},race,[done],ref,T.addDays('2026-12-28',7*i));
    assert.equal(w.days.length,7);assert.ok(w.days.every(d=>d.km>=0&&d.title&&Number.isFinite(d.km)));
    if(!['carrera'].includes(w.phase)){assert.equal(w.days.filter(d=>d.km>0).length,days);assert.ok(w.km<=cfg.km*1.75,`${w.name} ${w.km}`)}
    for(let k=1;k<7;k++)assert.ok(!(w.days[k].kind==='hard'&&w.days[k-1].kind==='hard'));
    if(race===marathon&&days===6)longest=Math.max(longest,w.days[6].kind==='long'?w.days[6].km:0);
  }
  assert.ok(longest>=24&&longest<=32,String(longest));
  assert.equal(P.week(cfg,marathon,[done],ref,'2027-05-03').days[6].kind,'race');
  const today='2026-12-23';assert.equal(P.light({today}).level,'none');assert.equal(P.light({today,body:{date:today,recovery:'82%'}}).level,'green');assert.equal(P.light({today,body:{date:today,recovery:'45%'}}).level,'amber');assert.equal(P.light({today,body:{date:today,recovery:'45%',sleep:5,sleepDate:today}}).level,'red');
});
test('consejos completos y sin repetir',()=>{const {SPEAKING,ENGLISH,TOPICS}=require('./tips.js');assert.ok(SPEAKING.every(x=>x.length===3)&&ENGLISH.every(x=>x.length===5));for(const l of [SPEAKING,ENGLISH])assert.equal(new Set(l.map(x=>x[0])).size,20);assert.equal(TOPICS.length,11)});
test('ritmo objetivo: nunca más lento de lo necesario',()=>{assert.equal(T.goalPace(4800,21.0975),'3:47 /km');assert.equal(T.goalPace(10127,42.195),'4:00 /km');assert.equal(T.goalPace(5063,21.0975),'4:00 /km')});
test('COROS: formato real de cada consulta',()=>{
  const C=require('./coros.js');
  const [a,b]=C.parseRecords('Sport Records — 2026-11-20 to 2026-12-17 (2 records)\n========================\n\n1. Outdoor Run — 2026-12-13\n   Location: 3. Lugar\n   Start Coordinates: 42.590000, -5.570000\n   Time Window: startTimestamp=1797152400 | endTimestamp=1797157434\n   Duration: 1:23:54 | Distance: 21.10 km\n   Average Pace: 3:59 /km | Avg HR: 172 bpm | Calories: 1420 kcal\n   LabelId: 478123456789012345 | SportType: 100\n\n2. Indoor Cycling — 2026-12-15\n   Time Window: startTimestamp=1797350400 | endTimestamp=1797353400\n   Duration: 50:00\n | Avg HR: 128 bpm | Calories: 410 kcal\n   LabelId: 478123456789012346 | SportType: 201').items.map(x=>x.a);
  assert.deepEqual([a.sport,a.km,a.sec,a.hr,a.date],['run',21.1,5034,172,'2026-12-13']);assert.deepEqual([b.sport,b.km,b.sec,b.hr],['ride',0,3000,128]);
  assert.deepEqual(C.parseDaily('Daily Health Data — 20261221 to 20261223\n\n--- 20261221 ---\nHeart Rate: Avg 61 bpm | Min 44 bpm | Max 99 bpm\nTest RHR: No data\n\n--- 20261222 ---\nHeart Rate: Avg 60 bpm | Min 43 bpm | Max 151 bpm\nTest RHR: 47 bpm','heartRate'),{'2026-12-22':{rhr:47}});
  assert.deepEqual(C.parseDaily('--- 20261222 ---\nSteps: 12,345 | Calories: 1,020 kcal | Exercise: 1h 02min\n\n--- 20261223 ---\nSteps: 0 | Calories: 0 kcal','steps'),{'2026-12-22':{steps:12345}});
  assert.deepEqual(C.parseDaily('--- 20261222 ---\nAverage Stress: 31\nRelaxed: No data\nLow: No data','stress'),{'2026-12-22':{stress:31}});
  assert.deepEqual(C.parseDaily('EvoLab — 2026-09-24 to 2026-12-23\n2026-12-21: load 6-week 90, load 7-day 82, ratio 0.9\n2026-12-22: VO2max 58, running level 88.5, threshold pace 3:52 /km, threshold HR 171 bpm, load 6-week 91, load 7-day 84, ratio 0.92','fitness'),{'2026-12-21':{lt:90,st:82},'2026-12-22':{vo2:58,level:88.5,lt:91,st:84,tpace:232}});
  const hrv='Sleep HRV — 2026-12-22 to 2026-12-23\n====\nNote: x\n\nHRV Assessment — Last 2 days\n====\n\n2026-12-22:\n  HRV Avg: 58 ms — Normal\n  Normal Range: 50 - 70 ms\n  Baseline: 60 ms\n2026-12-23:\n  HRV Avg: 71 ms — Above normal\n  Normal Range: 50 - 70 ms\n\nSleep HRV Time Series — Last 2 days\n====\n\n2026-12-23:\n  timestamp=1798000000, timezone=4, hrv=33 ms, status=1';
  assert.deepEqual(C.parseDaily(hrv,'hrv'),{'2026-12-22':{hrv:58,hlo:50,hhi:70},'2026-12-23':{hrv:71,hlo:50,hhi:70}});assert.equal(C.parseHrv(hrv).hrv,71);
  assert.equal(C.parseSleep('2026-12-23\nSleep Score: 80\nDaily Sleep: 7h 05min (incl. naps)\nMain Sleep (asleep): 6h 50min')[0].hours,7.08);
});
test('ISBN: comprobación y lectura de un código dibujado',()=>{
  const B=require('./barcode.js');assert.equal(B.clean('978-84-9066-319-6'),'9788490663196');assert.equal(B.clean('0-306-40615-2'),'9780306406157');assert.equal(B.clean('9788490663197'),null);assert.equal(B.clean('hola'),null);
  const inv=s=>[...s].map(c=>1-c).join(''),bits=c=>'101'+[...c.slice(1,7)].map((d,i)=>B.FIRST[c[0]][i]==='L'?B.L[d]:[...inv(B.L[d])].reverse().join('')).join('')+'01010'+[...c.slice(7)].map(d=>inv(B.L[d])).join('')+'101';
  const draw=(c,m)=>{const b=bits(c),width=400,height=120,data=new Uint8ClampedArray(width*height*4).fill(250);for(let y=0;y<height;y++)for(let i=0;i<95*m;i++)if(b[Math.floor(i/m)]==='1')data.fill(20,(y*width+50+i)*4,(y*width+50+i)*4+3);return {data,width,height}};
  for(const c of ['9788490663196','9788418118036','9791234567896'])assert.equal(B.decode(draw(c,3)),c);
  assert.equal(B.decode({data:new Uint8ClampedArray(400*120*4).fill(200),width:400,height:120}),null);
});
test('plan: carrera intermedia y días cambiados',()=>{
  const P=require('./plan.js'),half={id:'h',name:'H',km:21.0975,sec:4800,date:'2027-04-04'},mid={id:'s',name:'S',km:7,sec:1540,date:'2027-01-16'},done={km:21.0975,date:'2026-12-13',result:5034},cfg={start:'2026-12-28',km:42,days:6};
  const w=P.week(cfg,half,[done,half,mid],P.reference([],[done],'2026-12-23'),'2027-01-11');
  assert.deepEqual([w.days[5].kind,w.days[5].km,w.days[4].kind],['race',10,'rest']);assert.match(w.days[5].text,/3:40/);assert.notEqual(w.days[3].kind,'hard');assert.equal(w.days[6].kind,'easy');
  const c=P.week({...cfg,custom:{'2027-01-12':{kind:'bike',title:'Bici',min:60}}},half,[done],null,'2027-01-11');assert.equal(c.days[1].kind,'bike');assert.equal(c.days[1].km,0);
  assert.equal(P.phase(cfg,half,[done,half],'2027-03-29'),'carrera');assert.equal(P.phase(cfg,half,[done,half],'2027-03-22'),'afinado');assert.equal(P.phase(cfg,half,[done,half],'2027-02-08'),'especifico');
  assert.equal(P.phase(cfg,half,[{...mid,result:1560},half],'2027-01-18'),'base');
});

test('catálogo de carreras: fechas válidas, sin repetidos y con enlace seguro',()=>{
  const R=require('./racebook.js');assert.ok(R.BOOK.length>=70);assert.equal(new Set(R.BOOK.map(r=>r.id)).size,R.BOOK.length);
  for(const r of R.BOOK){assert.equal(new Date(r.date+'T00:00:00Z').toISOString().slice(0,10),r.date);assert.match(r.url,/^https:\/\/[a-z0-9.-]+\/[\w./?=-]*$/);assert.match(r.id,/^[a-z0-9-]{1,60}$/);assert.ok(r.km.length&&r.km.every(k=>[10,20,21.0975,42.195].includes(k)));assert.ok([0,6].includes(new Date(r.date+'T12:00:00Z').getUTCDay()),r.name)}
  assert.deepEqual(R.BOOK.map(r=>r.date),R.BOOK.map(r=>r.date).sort())});
test('sugerencias de carreras: encajan, no chocan y hay plan B si falta el sorteo',()=>{
  const R=require('./racebook.js'),t='2026-12-23',mine=[{name:'Corta',km:7,date:'2026-12-26'},{name:'Media QA',km:21.0975,date:'2027-04-04'},{name:'Maratón de Valencia',km:42.195,date:'2027-12-05',status:'sorteo'}],g=R.suggest(mine,t);
  assert.deepEqual(g.map(x=>x.title),['Antes de Media QA','Antes de Maratón de Valencia','Si no te toca Maratón de Valencia']);assert.ok(g[0].items.some(x=>x.race.city==='Gijón'));assert.ok(g.every(x=>x.items.some(i=>i.race.country!=='España')));
  assert.ok(g.flatMap(x=>x.items).every(x=>x.race.date>=t&&!R.clash(x.race.date,x.km,mine.filter(m=>!x.goal||m.name!==x.goal))));assert.ok(!g[2].items.some(x=>x.race.city==='Valencia'));
  assert.equal(R.clash('2027-04-10',10,mine).name,'Media QA');assert.equal(R.clash('2027-02-27',10,mine),null);
  assert.equal(R.suggest(mine.map(r=>({...r,status:'idea'})),t).length,0);assert.equal(R.suggest([],t).length,0)});
test('pasos por kilómetro: el total cuadra y el progresivo acelera',()=>{
  const R=require('./racebook.js');for(const [km,sec] of [[7,1540],[10,2280],[21.0975,4800],[42.195,10127]])for(const m of ['igual','progresivo']){const l=R.splits(km,sec,m);assert.equal(l.at(-1).time,sec);assert.equal(l.at(-1).km,km);assert.ok(l.every((x,i)=>!i||x.time>l[i-1].time));if(m==='progresivo')assert.ok(l[0].pace>=l.at(-1).pace)}
  assert.equal(R.splits(42.195,10127).filter(x=>x.half).length,1);assert.equal(R.splits(21.0975,4800).length,5);assert.equal(R.splits(7,1540).length,7)});

test('semana: compara los mismos días y no destaca cambios pequeños',()=>{
  const R=require('./review.js'),d=(x,v)=>({date:x,value:v}),mon='2026-12-21',base={runs:[{date:'2026-12-21',km:10},{date:'2026-12-14',km:8},{date:'2026-12-19',km:20}],acts:[],habits:[{id:'a'},{id:'b'}],checks:{'2026-12-21':{a:true,b:true},'2026-12-14':{a:true}}};
  let w=R.week({...base,sleep:[21,22,23].map(n=>d('2026-12-'+n,8)).concat([14,15,16].map(n=>d('2026-12-'+n,7)))},mon,'2026-12-23');
  const km=w.rows.find(r=>r.key==='km');assert.deepEqual([w.days,km.value,km.prev,km.bars.length],[3,10,8,7]);assert.equal(w.best.key,'sleep');assert.equal(w.worst,null);
  w=R.week({...base,checks:{},sleep:[21,22,23].map(n=>d('2026-12-'+n,7.1)).concat([14,15,16].map(n=>d('2026-12-'+n,7)))},mon,'2026-12-23');assert.equal(w.best,null);assert.ok(w.compared);
  assert.equal(R.week({sleep:[d(mon,7),d(mon,7)]},mon,mon).rows[0].value,7);assert.deepEqual(R.week({},mon,'2026-12-23').rows,[]);
  const h=R.week(base,mon,'2026-12-23').rows.find(r=>r.key==='habits');assert.equal(Math.round(h.value),33);assert.equal(Math.round(h.prev),17)});
test('descanso y rendimiento: encuentra una relación real y no se inventa la que no existe',()=>{
  const R=require('./review.js'),t='2026-12-23';let z=5;const rnd=()=>(z=z*16807%2147483647)/2147483647;let falsas=0;
  const make=k=>{const runs=[],sleep=[],checks={};for(let i=0;i<120;i+=2){const date=T.addDays(t,-i),h=6+rnd()*3;sleep.push({date,value:h});checks[T.addDays(date,-1)]={x:rnd()>.5,y:true};runs.push({date,km:10,sec:3000,hr:150/(1+k*(h-7.5)+(rnd()-.5)*.04)})}return {runs,sleep,checks,habits:[{id:'x',text:'X'}]}};
  const a=R.relations(make(.02),t).find(r=>r.id==='sleep');assert.equal(a.level,'clara');assert.ok(a.high>a.low&&a.n===60);
  for(let i=0;i<60;i++)if(R.relations(make(0),t).some(r=>r.level==='clara'))falsas++;assert.ok(falsas<=5,String(falsas));
  const few=make(.02);few.runs=few.runs.slice(0,10);assert.equal(R.relations(few,t)[0].level,'pocos');assert.deepEqual(R.relations({runs:[]},t),[])});

test('calendario: entiende los títulos y vuelca los días sin pisar tus cambios',()=>{
  const C=require('./calendar.js'),p=t=>{const x=C.parse({title:t,text:''});return [x.kind,x.title,x.km,x.min]};
  assert.deepEqual(p('🏃 Plan S2 · Umbral 9 km + piernas A'),['hard','Umbral + piernas A',9,undefined]);assert.deepEqual(p('💪 Plan S1 · Pecho/espalda A'),['gym','Pecho/espalda A',0,undefined]);
  assert.deepEqual(p('🏃 Rodaje suave · 10 km'),['easy','Rodaje suave',10,undefined]);assert.deepEqual(p('🏃 Rodaje largo · 10–12 km'),['long','Rodaje largo',11,undefined]);assert.deepEqual(p('🧘 Plan S4 · Descanso activo'),['rest','Descanso activo',0,undefined]);
  assert.deepEqual(p('🚲 Plan S5 · Bici suave 25–35 min'),['bike','Bici suave 25–35 min',0,30]);assert.deepEqual(p('🏃 Plan S4 · 7 km con 2×6 min umbral'),['hard','7 km con 2×6 min umbral',7,undefined]);assert.deepEqual(p('💪 Plan S5 · 6 km fáciles + superior'),['easy','6 km fáciles + superior',6,undefined]);
  const E=[{id:'a',date:'2027-01-02',title:'🏃 Tirada larga · 14 km',text:'<b>Suave</b>'},{id:'b',date:'2027-01-05',title:'🏃 Umbral 8 km',text:''}],cfg={from:'2026-12-25',today:'2027-01-01'};
  const old={'2026-12-20':{kind:'easy',title:'Vieja',km:5},'2027-01-01':{kind:'long',title:'Copia antigua',km:14},'2027-01-04':{kind:'rest',title:'Mío',km:0},'2027-02-10':{kind:'rest',title:'Por decidir',km:0}};
  let m=C.merge(old,E,{...cfg,first:true});assert.equal(m['2026-12-20'].title,'Vieja');assert.equal(m['2027-01-01'].title,'Libre');assert.equal(m['2027-01-02'].text,'Suave');assert.deepEqual(m['2027-01-02'].gid,['a']);assert.equal(m['2027-01-04'].title,'Mío');assert.equal(m['2027-02-10'].title,'Por decidir');
  m['2027-01-05']={kind:'bike',title:'Bici',km:0,gid:['b'],own:true};assert.equal(C.merge(m,E,cfg)['2027-01-05'].kind,'bike');const e2=[E[0],{...E[1],date:'2027-01-06'}];const n=C.merge(m,e2,cfg);assert.equal(n['2027-01-05'].title,'Libre');assert.equal(n['2027-01-06'].kind,'hard')});
test('mover una sesión intercambia los días y se puede deshacer',()=>{
  const C=require('./calendar.js'),a={kind:'long',title:'Tirada',text:'',km:14,gid:['a'],date:'2026-12-31'},b={kind:'rest',title:'Libre',km:0,date:'2027-01-01'},c={kind:'gym',title:'Fuerza',km:0,gid:['g'],date:'2027-01-01'};
  let r=C.swap({},a,b,'2026-12-31','2027-01-01');assert.deepEqual(r.moves,{a:'2027-01-01'});assert.equal(r.custom['2027-01-01'].km,14);assert.equal(r.custom['2026-12-31'].kind,'rest');assert.equal(r.custom['2027-01-01'].date,undefined);
  r=C.swap({},a,c,'2026-12-31','2027-01-01');assert.deepEqual(r.moves,{a:'2027-01-01',g:'2026-12-31'});assert.equal(r.custom['2026-12-31'].title,'Fuerza')});
test('script de Google: solo toca entrenos y exige la clave',()=>{
  const C=require('./calendar.js'),vm=require('node:vm'),ev=(id,title,date,all=true,rec=false)=>({id,title,date,getId:()=>id,getTitle:()=>title,getDescription:()=>'x',isAllDayEvent:()=>all,isRecurringEvent:()=>rec,getAllDayStartDate:()=>date,setAllDayDate(d){this.moved=d}});
  const l=[ev('a','🏃 Rodaje · 8 km','2027-01-02'),ev('m','🍽️ Menú semanal','2027-01-02'),ev('t','🏃 Media maratón','2027-01-03',false),ev('p','Cita privada','2027-01-04'),ev('r','🏃 Rodaje fijo','2027-01-04',true,true)],k='ab'.repeat(24);
  const box={CalendarApp:{getDefaultCalendar:()=>({getEvents:()=>l,getEventById:id=>l.find(e=>e.id===id)||null})},Session:{getScriptTimeZone:()=>'Europe/Madrid'},Utilities:{formatDate:d=>d},ContentService:{MimeType:{JSON:1},createTextOutput:x=>({setMimeType:()=>x})}};
  vm.runInNewContext(C.script(k),box);const post=b=>JSON.parse(vm.runInNewContext('doPost(e)',Object.assign(box,{e:{postData:{contents:JSON.stringify(b)}}})));
  assert.deepEqual(post({clave:'mal',accion:'listar',desde:'2027-01-01',hasta:'2027-02-01'}),{ok:false,error:'clave'});
  assert.deepEqual(post({clave:k,accion:'listar',desde:'2027-01-01',hasta:'2027-02-01'}).eventos.map(e=>e.id),['a']);
  assert.ok(post({clave:k,accion:'mover',cambios:{a:'2027-01-05',p:'2027-01-05',m:'2027-01-05',zz:'2027-01-05'}}).ok);assert.equal(l[0].moved.getDate(),5);assert.ok(!l[1].moved&&!l[3].moved);
  assert.equal(post({clave:'mal',accion:'mover',cambios:{a:'2027-01-09'}}).ok,false);assert.equal(l[0].moved.getDate(),5)});
test('metas: gimnasio, lectura, pantalla y ahorro',()=>{
  const M=require('./metas.js');
  const g=M.gym([{id:'a',date:'2027-01-04',value:1,abs:true},{id:'b',date:'2027-01-05',value:.8,abs:false}],[{id:'x',date:'2027-01-04'},{id:'y',date:'2027-01-06'},{id:'z',date:'2027-01-06'},{id:'w',date:'2026-12-20'}]);
  assert.deepEqual(g.map(x=>[x.date,x.value,!!x.ask]),[['2027-01-04',1,false],['2027-01-05',.8,false],['2027-01-06',.8,true],['2026-12-20',1,false]]);
  assert.deepEqual(M.gymMonth(g,'2027-01'),{days:3,value:2.6,low:12,high:16,left:9});
  assert.deepEqual(['Leer 25 páginas','Leer 10 minutos','30 pag'].map(M.pagesOf),[25,0,30]);
  const r=M.reading([{id:'a',text:'Leer 25 páginas'},{id:'v',text:'Leer 20 páginas',archived:true},{id:'m',text:'Leer 10 minutos'}],{'2026-12-31':{v:true},'2027-01-01':{a:true,m:true},'2027-01-02':{m:true}},'2027-01-02');
  assert.deepEqual(r,{year:25,month:25,days:1,streak:2,today:0});
  assert.deepEqual(['2027-01-09','2027-01-10','2027-01-11','2027-01-16','2027-01-17'].map(M.sunday),['2027-01-03','2027-01-10','2027-01-10','2027-01-10','2027-01-17']);
  const at=(d,l=[])=>{const x=M.screen(l,d);return [x.open,x.ask]},w=[{date:'2027-01-10',value:250,week:true}];
  assert.deepEqual([at('2027-01-09'),at('2027-01-10'),at('2027-01-13'),at('2027-01-14'),at('2027-01-10',w),at('2027-01-17',w)],[[false,false],[true,true],[true,true],[true,false],[true,false],[true,true]]);
  assert.deepEqual([179,180,240,241].map(M.level),['under','in','in','over']);
  assert.deepEqual(M.saving([{date:'2027-01-05',value:1500},{date:'2027-02-03',value:200}],12000,'2027-02-10'),{month:200,need:10500/11});
});
