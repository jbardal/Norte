'use strict';
// Entrenamientos: lectura de archivos y cálculos. Sin red: todo ocurre en el dispositivo.
const Training=(()=>{
  const DAY=86400000;
  const pad=n=>String(n).padStart(2,'0');
  const localDay=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const utc=s=>Date.parse(s+'T00:00:00Z');
  const addDays=(s,n)=>new Date(utc(s)+n*DAY).toISOString().slice(0,10);
  const monday=s=>addDays(s,-((new Date(utc(s)).getUTCDay()+6)%7));
  const round=(n,d=2)=>Math.round(n*10**d)/10**d;

  /** Acepta 45, 45:30 (min:s) o 1:32:10. Devuelve segundos o null. */
  function parseTime(text){
    const t=String(text??'').trim();if(!t)return null;
    if(!/^\d{1,3}(:[0-5]?\d){0,2}$/.test(t))return NaN;
    const p=t.split(':').map(Number);
    return p.length===1?p[0]*60:p.length===2?p[0]*60+p[1]:p[0]*3600+p[1]*60+p[2];
  }
  function fmtTime(sec){sec=Math.round(sec);const h=Math.floor(sec/3600),m=Math.floor(sec%3600/60),s=sec%60;return h?`${h}:${pad(m)}:${pad(s)}`:`${m}:${pad(s)}`}
  /** Ritmo para cumplir un tiempo: se redondea hacia el lado que sí llega. */
  const goalPace=(sec,km)=>fmtPace(Math.floor(sec/km+.1));
  const fmtPace=secPerKm=>fmtTime(secPerKm)+' /km';

  const SPORTS=[['run',/run|carrera|correr|trail/i],['ride',/ride|bik|cycl|cicl|bici/i],['swim',/swim|nata/i],['gym',/weight|strength|workout|crossfit|training|fuerza|pesas|entrenamiento/i],['hike',/hik|walk|sender|camina|excurs|montañ/i]];
  const sportOf=t=>SPORTS.find(([,r])=>r.test(t||''))?.[0]||'other';

  function parseCsv(text){
    const rows=[];let row=[],cell='',quoted=false;text=text.replace(/^\uFEFF/,'');
    const first=text.slice(0,text.indexOf('\n')+1||undefined),sep=(first.match(/;/g)||[]).length>(first.match(/,/g)||[]).length?';':',';
    for(let i=0;i<text.length;i++){const c=text[i];
      if(quoted){if(c==='"'){if(text[i+1]==='"'){cell+='"';i++}else quoted=false}else cell+=c}
      else if(c==='"')quoted=true;
      else if(c===sep){row.push(cell);cell=''}
      else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);cell='';if(row.some(x=>x!==''))rows.push(row);row=[]}
      else cell+=c;
    }
    row.push(cell);if(row.some(x=>x!==''))rows.push(row);
    return rows;
  }
  const MONTHS={jan:0,ene:0,feb:1,mar:2,apr:3,abr:3,may:4,jun:5,jul:6,aug:7,ago:7,sep:8,oct:9,nov:10,dec:11,dic:11};
  /** Fechas de la exportación de Strava (en UTC), en inglés o español, o ISO. */
  function parseDate(text){
    const t=String(text||'').trim();
    if(/^\d{4}-\d\d-\d\d$/.test(t))return new Date(t+'T12:00:00');
    if(/^\d{4}-\d\d-\d\d[T ]/.test(t)){const iso=t.replace(' ','T');return new Date(/(Z|[+-]\d\d:?\d\d)$/.test(iso)?iso:iso+'Z')}
    const m=t.match(/([a-zñ]{3})[a-zñ]*\.?\s+(\d{1,2}),?\s+(\d{4})/i)||t.match(/(\d{1,2})\s+(?:de\s+)?([a-zñ]{3})[a-zñ]*\.?\s+(?:de\s+)?(\d{4})/i);
    if(!m)return new Date(NaN);
    const wordFirst=isNaN(m[1]),mon=MONTHS[(wordFirst?m[1]:m[2]).toLowerCase()],d=Number(wordFirst?m[2]:m[1]);
    if(mon===undefined)return new Date(NaN);
    const clock=t.match(/(\d{1,2}):(\d\d)(?::(\d\d))?\s*([ap])?/i);let h=clock?Number(clock[1]):12;
    if(clock?.[4]){h%=12;if(clock[4].toLowerCase()==='p')h+=12}
    return new Date(Date.UTC(Number(m[3]),mon,d,h,clock?Number(clock[2]):0,clock?Number(clock[3]||0):0));
  }
  const num=x=>{let t=String(x??'').trim();if(/,\d{1,3}$/.test(t)&&!t.includes('.'))t=t.replace(',','.');else t=t.replace(/,/g,'');return t===''?NaN:Number(t)};
  function make({id,start,sport,km,sec,elev,hr,name,source}){
    if(!(start instanceof Date)||isNaN(start)||!(km>=0&&km<=2000)||!(sec>=0&&sec<=864000)||(km===0&&sec===0))return null;
    const a={id,date:localDay(start),start:start.toISOString(),sport,km:round(km),sec:Math.round(sec),source};
    if(a.date<'2000-01-01'||a.date>'2100-12-31')return null;
    if(elev>0&&elev<20000)a.elev=Math.round(elev);if(hr>=30&&hr<=250)a.hr=Math.round(hr);if(name)a.name=String(name).slice(0,120);
    return a;
  }
  function fromCsv(text){
    const [head,...rows]=parseCsv(text);if(!head)throw Error('El archivo está vacío.');
    const names=head.map(x=>x.trim().toLowerCase()),all=(...k)=>names.flatMap((n,i)=>k.includes(n)?[i]:[]);
    const c={id:all('activity id','id de actividad','id de la actividad','activity_id')[0],date:all('activity date','fecha de la actividad','fecha de actividad','date','fecha')[0],name:all('activity name','nombre de la actividad','nombre de actividad')[0],type:all('activity type','tipo de actividad')[0],
      dist:all('distance','distancia'),kmOnly:all('distance_km','km')[0],moving:all('moving time','tiempo en movimiento')[0],elapsed:all('elapsed time','tiempo transcurrido')[0],elev:all('elevation gain','desnivel positivo','ganancia de altura')[0],hr:all('average heart rate','ritmo cardiaco promedio','frecuencia cardiaca media','frecuencia cardíaca media')[0],src:all('source')[0]};
    if(c.date===undefined||(!c.dist.length&&c.kmOnly===undefined))throw Error('No reconozco las columnas de este CSV. Usa el archivo activities.csv de la exportación de Strava.');
    let skipped=0;const items=[];
    rows.forEach((r,i)=>{
      // Strava repite «Distance»: la primera columna va en km y la última en metros.
      const km=c.kmOnly!==undefined?num(r[c.kmOnly]):c.dist.length>1&&num(r[c.dist.at(-1)])>=0?num(r[c.dist.at(-1)])/1000:num(r[c.dist[0]]);
      const source=(c.src!==undefined&&r[c.src])||'strava',time=num(r[c.moving])||num(r[c.elapsed])||0;
      const a=make({id:source+':'+(r[c.id]||r[c.date]+'-'+i),start:parseDate(r[c.date]),sport:c.type===undefined?'run':sportOf(r[c.type]),km:km||0,sec:time,elev:num(r[c.elev]),hr:num(r[c.hr]),name:r[c.name],source});
      a?items.push(a):skipped++;
    });
    return {items,skipped};
  }
  function meters(a,b){const r=Math.PI/180,x=Math.sin((b.lat-a.lat)*r/2)**2+Math.cos(a.lat*r)*Math.cos(b.lat*r)*Math.sin((b.lon-a.lon)*r/2)**2;return 12742000*Math.asin(Math.min(1,Math.sqrt(x)))}
  function fromXml(text,name){
    const doc=new DOMParser().parseFromString(text,'application/xml');if(doc.querySelector('parsererror'))throw Error('El archivo está dañado.');
    const tags=(n,t)=>[...n.getElementsByTagNameNS('*',t)],value=(n,t)=>tags(n,t)[0]?.textContent.trim();
    if(doc.documentElement.localName==='gpx'){
      const items=tags(doc,'trk').map(trk=>{
        const pts=tags(trk,'trkpt').map(p=>({lat:Number(p.getAttribute('lat')),lon:Number(p.getAttribute('lon')),t:Date.parse(value(p,'time')),e:Number(value(p,'ele')),hr:Number(value(p,'hr'))}));
        let m=0,sec=0,up=0,ref=pts[0]?.e;
        for(let i=1;i<pts.length;i++){const d=meters(pts[i-1],pts[i]),dt=(pts[i].t-pts[i-1].t)/1000;m+=d;if(dt>0&&d/dt>0.5)sec+=dt;if(pts[i].e-ref>3){up+=pts[i].e-ref;ref=pts[i].e}else if(pts[i].e<ref)ref=pts[i].e}
        const hrs=pts.map(p=>p.hr).filter(x=>x>0),start=new Date(pts[0]?.t);
        return make({id:'file:'+(isNaN(start)?'':start.toISOString()),start,sport:sportOf(value(trk,'type')||'run'),km:m/1000,sec,elev:up,hr:hrs.length?hrs.reduce((a,b)=>a+b)/hrs.length:0,name:tags(trk,'name')[0]?.textContent||name,source:'gpx'});
      });
      return {items:items.filter(Boolean),skipped:items.filter(x=>!x).length};
    }
    if(doc.documentElement.localName==='TrainingCenterDatabase'){
      const items=tags(doc,'Activity').map(act=>{
        const laps=tags(act,'Lap'),direct=(l,t)=>Number([...l.children].find(x=>x.localName===t)?.textContent)||0,sec=laps.reduce((n,l)=>n+direct(l,'TotalTimeSeconds'),0);
        const hr=laps.reduce((n,l)=>n+(Number(value([...l.children].find(x=>x.localName==='AverageHeartRateBpm')||l.ownerDocument.createElement('x'),'Value'))||0)*direct(l,'TotalTimeSeconds'),0)/(sec||1),start=new Date(value(act,'Id'));
        return make({id:'file:'+(isNaN(start)?'':start.toISOString()),start,sport:sportOf(act.getAttribute('Sport')),km:laps.reduce((n,l)=>n+direct(l,'DistanceMeters'),0)/1000,sec,hr,name,source:'tcx'});
      });
      return {items:items.filter(Boolean),skipped:items.filter(x=>!x).length};
    }
    throw Error('Formato no compatible. Usa FIT, TCX, GPX o el CSV de Strava.');
  }
  /** Lector FIT mínimo: solo el mensaje «session» (18), que resume la actividad. */
  function fromFit(buffer,name){
    const v=new DataView(buffer);if(v.byteLength<14||String.fromCharCode(v.getUint8(8),v.getUint8(9),v.getUint8(10),v.getUint8(11))!=='.FIT')throw Error('El archivo FIT está dañado.');
    let p=v.getUint8(0);const end=Math.min(v.byteLength,p+v.getUint32(4,true)),defs={},items=[];
    while(p<end){
      const h=v.getUint8(p++),compressed=h&0x80,local=compressed?(h>>5)&3:h&15;
      if(!compressed&&h&0x40){
        const little=v.getUint8(p+1)===0,global=v.getUint16(p+2,little),n=v.getUint8(p+4),fields=[];p+=5;
        for(let i=0;i<n;i++,p+=3)fields.push([v.getUint8(p),v.getUint8(p+1)]);
        let extra=0;if(h&0x20){const k=v.getUint8(p++);for(let i=0;i<k;i++,p+=3)extra+=v.getUint8(p+1)}
        defs[local]={little,global,fields,extra};continue;
      }
      const def=defs[local];if(!def)throw Error('El archivo FIT está dañado.');
      const f={};for(const [n,size] of def.fields){if(def.global===18&&p+size<=v.byteLength)f[n]=size===1?v.getUint8(p):size===2?v.getUint16(p,def.little):size===4?v.getUint32(p,def.little):null;p+=size}p+=def.extra;
      if(def.global===18){
        const ok=(x,bad)=>x===undefined||x===null||x===bad?0:x,start=new Date((ok(f[2],0xffffffff)+631065600)*1000);
        const a=make({id:'file:'+(isNaN(start)?'':start.toISOString()),start,sport:({1:'run',2:'ride',5:'swim',10:'gym',4:'gym',11:'hike',17:'hike'})[f[5]]||'other',km:ok(f[9],0xffffffff)/100000,sec:(ok(f[8],0xffffffff)||ok(f[7],0xffffffff))/1000,elev:ok(f[22],0xffff),hr:ok(f[16],0xff),name,source:'fit'});
        if(a)items.push(a);
      }
    }
    if(!items.length)throw Error('Este FIT no contiene un resumen de actividad.');
    return {items,skipped:0};
  }
  async function readFile(file){
    if(file.size>30_000_000)throw Error('El archivo supera 30 MB.');
    let name=file.name,blob=file;
    if(/\.gz$/i.test(name)){blob=await new Response(file.stream().pipeThrough(new DecompressionStream('gzip'))).blob();name=name.slice(0,-3)}
    const label=name.replace(/\.[^.]+$/,'');
    if(/\.fit$/i.test(name))return fromFit(await blob.arrayBuffer(),label);
    const text=await blob.text();
    return /\.csv$/i.test(name)?fromCsv(text):fromXml(text.trim(),label);
  }
  const same=(a,b)=>a.id===b.id||(a.date===b.date&&a.sport===b.sport&&Math.abs(a.km-b.km)<=Math.max(.15,b.km*.02)&&(!a.start||!b.start||Math.abs(Date.parse(a.start)-Date.parse(b.start))<300000));
  /** Añade sin duplicar y retira los registros manuales de km que correspondan a la misma carrera. */
  function merge(existing,incoming,logs){
    const list=[...existing],used=new Set();let added=0,duplicates=0;
    for(const a of incoming){
      if(list.some(b=>same(a,b))){duplicates++;continue}
      list.push(a);added++;
      if(a.sport==='run'){const l=logs.find(l=>l.type==='km'&&l.date===a.date&&!used.has(l.id)&&Math.abs(l.value-a.km)<=Math.max(.5,a.km*.05));if(l)used.add(l.id)}
    }
    return {activities:list,logs:logs.filter(l=>!used.has(l.id)),added,duplicates,replaced:used.size};
  }

  function yearProgress(total,target,year,today){
    const start=year+'-01-01',days=(utc(Number(year)+1+'-01-01')-utc(start))/DAY;
    if(today<start)return {state:'future',starts:(utc(start)-utc(today))/DAY};
    const elapsed=Math.min(days,(utc(today)-utc(start))/DAY+1),expected=target*elapsed/days,left=days-elapsed;
    return {state:left?'active':'closed',expected,delta:total-expected,percent:target?total/target*100:0,marker:elapsed/days*100,projection:total/elapsed*days,weekly:left?Math.max(0,target-total)/(left/7):0,early:elapsed<14};
  }
  function weeks(runs,today,n=8){
    const first=addDays(monday(today),-7*(n-1));
    return Array.from({length:n},(_,i)=>{const from=addDays(first,i*7),to=addDays(from,6),r=runs.filter(x=>x.date>=from&&x.date<=to&&x.date<=today);return {from,km:round(r.reduce((a,x)=>a+x.km,0),1),count:r.length}});
  }
  function between(runs,today,from,to){return runs.filter(r=>r.date>addDays(today,-from)&&r.date<=addDays(today,-to))}
  function summary(runs,today){
    const total=l=>l.reduce((a,r)=>a+r.km,0),pace=l=>{const t=l.filter(r=>r.sec>0&&r.km>0);return t.length?t.reduce((a,r)=>a+r.sec,0)/total(t):null};
    const last7=between(runs,today,7,0),base=between(runs,today,35,7),recent=between(runs,today,28,0),before=between(runs,today,56,28);
    const baseWeek=total(base)/4;
    return {week:round(total(last7),1),base:round(baseWeek,1),change:base.length>=4&&baseWeek>=5?total(last7)/baseWeek-1:null,longest:recent.reduce((a,r)=>Math.max(a,r.km),0),runs:recent.length,pace:pace(recent),previousPace:pace(before)};
  }
  /** Estimación de Riegel: T2 = T1 × (D2/D1)^1,06, con carreras de los últimos 90 días. */
  function predict(runs,km,today){
    const usable=between(runs,today,90,0).filter(r=>r.sec>0&&r.km>=Math.max(5,km/4)&&r.sec/r.km>=150);
    if(!usable.length)return null;
    return usable.map(r=>({sec:r.sec*(km/r.km)**1.06,from:r})).sort((a,b)=>a.sec-b.sec)[0];
  }
  function correlation(a,b){
    const sum=l=>{const m=new Map();for(const x of l)m.set(x.date,(m.get(x.date)||0)+x.value);return m},x=sum(a),y=sum(b),days=[...x.keys()].filter(d=>y.has(d)),n=days.length;
    if(n<14)return {n,r:null};
    const ax=days.reduce((t,d)=>t+x.get(d),0)/n,ay=days.reduce((t,d)=>t+y.get(d),0)/n;let xx=0,yy=0,xy=0;
    for(const d of days){const p=x.get(d)-ax,q=y.get(d)-ay;xx+=p*p;yy+=q*q;xy+=p*q}
    return {n,r:xx&&yy?round(xy/Math.sqrt(xx*yy)):null};
  }
  return {goalPace,make,sportOf,parseTime,fmtTime,fmtPace,parseDate,fromCsv,fromXml,fromFit,readFile,merge,yearProgress,weeks,summary,predict,correlation,addDays,monday,localDay};
})();
if(typeof module!=='undefined')module.exports=Training;
