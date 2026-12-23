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
test('foto y frase: sin huecos, sin repetir pareja en dos años y todas las fotos existen',()=>{
  const D=require('./daily.js'),fs=require('node:fs'),seen=new Set();
  for(let i=0;i<774;i++){const p=D.dailyPick(T.addDays('2026-12-23',i));assert.ok(p.phrase&&fs.existsSync(p.photo),p.photo);seen.add(p.photo+p.phrase)}
  assert.equal(seen.size,774);assert.equal(new Set(D.PHRASES).size,D.PHRASES.length)});
