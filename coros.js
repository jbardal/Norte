'use strict';
// Conexión de solo lectura con COROS (servidor MCP oficial, OAuth con PKCE). Los permisos viven dentro de la caja cifrada.
const Coros=(()=>{
  const GATE='https://mcp.coros.com',HOSTS=['https://mcpeu.coros.com','https://mcpus.coros.com'],PENDING='norte.coros.pending',SCOPE='openid offline_access mcp.tools';
  const T=typeof module!=='undefined'?require('./training.js'):Training;
  const READER=4;let arriving=null,busy=null,samples=[];

  // --- Lectura de respuestas (texto en inglés, según la guía oficial) ---
  const CODES={104:'hike',105:'hike',900:'hike',400:'gym',401:'gym',402:'gym'};
  const sportOf=(code,label)=>CODES[code]||({1:'run',2:'ride',3:'swim'})[code>=100&&code<400?Math.floor(code/100):0]||T.sportOf(label);
  const amount=t=>Number(t.replace(/,(?=\d{3}(\D|$))/g,'').replace(',','.'));
  const seconds=t=>{const c=t.match(/^(?:(\d+):)?(\d+):(\d\d)/);if(c)return Number(c[1]||0)*3600+Number(c[2])*60+Number(c[3]);const h=t.match(/(\d+)\s*h/i),m=t.match(/(\d+)\s*m/i),s=t.match(/(\d+)\s*s/i);return (h?h[1]*3600:0)+(m?m[1]*60:0)+(s?Number(s[1]):0)};
  const field=(text,names)=>text.match(new RegExp('(?:^|[|\\n])[ \\t*-]*(?:'+names+')[ \\t]*(?:\\([^)\\n]*\\))?[ \\t]*[:=][ \\t]*([^|\\n]+)','i'))?.[1].trim();
  function parseMetrics(text){
    const n=v=>v===undefined?undefined:amount(v.match(/[\d.,]*\d/)?.[0]||''),dist=field(text,'(?:Total )?Distance'),unit=dist?.match(/\d\s*(km|mi|m)\b/i)?.[1].toLowerCase(),time=field(text,'Workout Time|Moving Time|Duration|Total Time');
    return {km:dist?n(dist)*({km:1,mi:1.609344,m:.001}[unit]??1):0,sec:time?seconds(time):0,hr:n(field(text,'(?:Average|Avg\\.?) (?:Heart Rate|HR)')),elev:n(field(text,'(?:Total )?(?:Elevation Gain|Elev\\.? Gain|Ascent)'))};
  }
  function parseRecords(text){
    const items=[];let skipped=0;
    for(const block of text.split(/^(?=[ \t]*\d+\.\s)/m)){
      if(!/^[ \t]*\d+\.\s/.test(block))continue;
      const head=block.split('\n')[0],id=block.match(/labelId\W{0,5}(\d+)/i)?.[1],stamp=block.match(/startTimestamp\W{0,5}(\d{10,13})/i)?.[1],d=head.match(/(20\d\d)-(\d\d)-(\d\d)/)||block.match(/(20\d\d)-(\d\d)-(\d\d)/);
      const code=Number(block.match(/sportType\W{0,5}(\d+)/i)?.[1]||head.match(/\((\d+)\)/)?.[1]||0),label=head.replace(/^\s*\d+\.\s*/,'').split(/\s[—–-]\s/)[0].replace(/\(\d+\)/,'').trim(),m=parseMetrics(block);
      const start=stamp?new Date(Number(stamp.padEnd(13,'0'))):d?new Date(`${d[1]}-${d[2]}-${d[3]}T12:00:00`):new Date(NaN);
      const a=T.make({id:'coros:'+(id||`${d?.[0]}-${m.sec}-${m.km}`),start,sport:sportOf(code,label),...m,source:'coros'});
      if(!a){skipped++;continue}
      if(d)a.date=d.slice(1).join('-');if(!stamp)delete a.start;
      items.push({a,id,code});
    }
    return {items,skipped};
  }
  /** COROS envía el texto como una cadena JSON: entre comillas y con «\\n» en lugar de saltos de línea. */
  function plain(text){for(let i=0;i<2&&/^\s*"/.test(text);i++){try{const v=JSON.parse(text);if(typeof v!=='string')break;text=v}catch{break}}return text.replace(/\r\n?/g,'\n')}
  /** Trozos de texto encabezados por una fecha: [[fecha, texto]]. */
  function byDate(text){const out=[];for(const line of text.split('\n')){const c=line.match(/^\s*-+\s*(20\d\d)(\d\d)(\d\d)\s*-+\s*$/);if(c){out.push([c.slice(1).join('-'),'']);continue}const d=line.match(/^\W*(?:Date:?\s*)?(20\d\d-\d\d-\d\d)\b(?!\s+\d\d:\d\d)/);if(d)out.push([d[1],line.slice(d[0].length)]);else if(out.length)out.at(-1)[1]+='\n'+line}return out}
  function parseSleep(text){
    return byDate(text).flatMap(([date,t])=>{const v=field(t,'Daily Sleep')||field(t,'Main Sleep')||field(t,'Total Sleep'),h=v?seconds(v)/3600:0,score=Number(field(t,'Sleep Score')?.match(/\d+/)?.[0]);return h>0&&h<=24?[{date,hours:Math.round(h*100)/100,...(score>0&&score<=100?{score}:{})}]:[]});
  }
  /** Tras las medias diarias vienen cientos de lecturas sueltas de la noche: no son la media. */
  const averages=text=>text.split(/^.*HRV Time Series.*$/im)[0];
  function parseHrv(text){
    const days=byDate(averages(text)).flatMap(([date,t])=>{const n=Number((t.match(/HRV[^\d\n]*?(\d+(?:\.\d+)?)/i)||t.match(/(\d+(?:\.\d+)?)\s*ms\b/i))?.[1]);return n>0&&n<400?[{date,hrv:Math.round(n)}]:[]}).sort((a,b)=>b.date.localeCompare(a.date));
    return days[0]||null;
  }
  const FACTS=[['recovery','Recuperación','(?:Current )?Recovery(?: Percentage| Status| Rate)?',/\d+(?:\.\d+)?\s*%/],['full','Recuperación completa','(?:Estimated )?(?:Time to )?Full Recovery(?: Time)?|Estimated Time to Full Recovery',/\d.*/],['vo2','VO₂ máx.','(?:Running )?VO.? ?max',/\d+(?:\.\d+)?/],['level','Nivel de carrera','Running (?:Level|Performance|Fitness)',/\d+(?:\.\d+)?/],['tpace','Ritmo umbral','(?:Lactate )?Threshold Pace',/\d+[:'′]\d\d/],['thr','Pulso umbral','(?:Lactate )?Threshold (?:Heart Rate|HR)',/\d+/],['p10','Previsión 10 km','10 ?K(?:m)?(?: Prediction)?',/\d+:[\d:]+/],['p21','Previsión media','Half[- ]Marathon(?: Prediction)?',/\d+:[\d:]+/],['p42','Previsión maratón','(?:Full )?Marathon(?: Prediction)?',/\d+:[\d:]+/],['load','Carga reciente','Load Assessment',/.+/],['ratio','Relación de carga','(?:Training )?Load Ratio',/\d+(?:\.\d+)?\s*%?/]];
  function parseFacts(text){const out={};for(const [key,,names,shape] of FACTS){const v=field(text,names)?.match(shape)?.[0];if(v)out[key]=v.trim().slice(0,40)}return out}
  const DAILY={
    load:[['st','Short-Term Load'],['lt','Long-Term Load']],
    recovery:[['rec','(?:Average |Daily )?Recovery(?: Percentage| Rate)?']],
    fitness:[['vo2','(?:Running )?VO.? ?max']],
    heartRate:[['rhr','(?:(?:Test|Average|Avg\\.?) )?(?:RHR|Resting (?:Heart Rate|HR))']],
    stress:[['stress','(?:(?:Daily )?(?:Average|Avg\\.?) )?Stress(?: Level)?']],
    steps:[['steps','(?:Total |Daily )?Steps?(?: Count)?']],
    sleep:[['score','Sleep Score'],['deep','Deep Sleep(?: Ratio)?'],['rem','REM(?: Sleep)?(?: Ratio)?'],['light','Light Sleep(?: Ratio)?'],['awake','Awake Time']],
    hrv:[]};
  /** Serie diaria {fecha:{clave:número}}, tanto si COROS usa bloques por fecha como una tabla. */
  function parseDaily(text,kind){
    const out={},put=(d,k,v)=>{if(Number.isFinite(v)&&v>0)(out[d]??={})[k]=v},number=v=>amount(v?.match(/\d[\d.,]*/)?.[0].replace(/[.,]$/,'')||'x');
    const cells=l=>l.replace(/^\s*\||\|\s*$/g,'').split('|').map(x=>x.trim()),lines=text.split('\n'),h=lines.findIndex(l=>/\|/.test(l)&&/^date/i.test(cells(l)[0]));
    if(h>=0){const names=cells(lines[h]);for(const l of lines.slice(h+1)){const c=cells(l),d=c[0]?.match(/^20\d\d-\d\d-\d\d/)?.[0];if(d)for(const [k,re] of DAILY[kind]){const i=names.findIndex(x=>new RegExp('^(?:'+re+')\\b','i').test(x));if(i>0)put(d,k,number(c[i]))}}return out}
    for(const [d,t] of byDate(kind==='hrv'?averages(text):text)){
      if(kind==='fitness'){const n=re=>Number(t.match(re)?.[1]),p=t.match(/threshold pace (\d+):(\d\d)/i);put(d,'vo2',n(/VO.? ?max (\d+(?:\.\d+)?)/i));put(d,'level',n(/running level (\d+(?:\.\d+)?)/i));put(d,'st',n(/load \d+-day (\d+(?:\.\d+)?)/i));put(d,'lt',n(/load \d+-week (\d+(?:\.\d+)?)/i));if(p)put(d,'tpace',Number(p[1])*60+Number(p[2]))}
      for(const [k,re] of DAILY[kind])put(d,k,number(field(t,re)));
      if(kind==='recovery'&&!out[d])put(d,'rec',number(t.match(/\d+(?:\.\d+)?\s*%/)?.[0]));
      if(kind==='hrv'){put(d,'hrv',parseHrv(d+'\n'+t)?.hrv);const r=t.match(/(?:range|baseline)[^\d\n]*(\d+)\s*(?:ms)?\s*[-–~]\s*(\d+)/i);if(r){put(d,'hlo',Number(r[1]));put(d,'hhi',Number(r[2]))}}
    }
    return out;
  }
  const LOAD={maintaining:'Mantenimiento',optimized:'Óptima',performance:'Rendimiento',excessive:'Excesiva',resuming:'Retomando',decreasing:'En descenso'};
  /** La carga llega día a día y sin orden garantizado: cuenta la más reciente. */
  function parseLoad(text){
    const last=byDate(text).sort((a,b)=>b[0].localeCompare(a[0]))[0];if(!last)return parseFacts(text);
    const out=parseFacts(last[1]),c=field(last[1],'Comment');if(c)out.load=LOAD[c.toLowerCase()]||c.slice(0,30);return out;
  }
  /** Muestra de la respuesta sin cifras, sitios ni nombres, para ajustar la lectura si COROS cambia el formato. */
  const mask=t=>t.split('\n').slice(0,40).map(l=>l.replace(/((?:location|place|name|title|device|note|city)[^:|\n]*[:=])[^|]*/ig,'$1 …').replace(/\d/g,'0')).join('\n').slice(0,2500);

  // --- Red ---
  const b64=u=>btoa(String.fromCharCode(...u)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,''),random=()=>b64(crypto.getRandomValues(new Uint8Array(32)));
  const home=()=>new URL('./',location.href).href;
  async function http(url,options={}){
    const stop=new AbortController(),timer=setTimeout(()=>stop.abort(),30000);
    try{return await fetch(url,{credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store',signal:stop.signal,...options})}
    catch{throw Error('No hay respuesta de COROS. Comprueba tu conexión.')}
    finally{clearTimeout(timer)}
  }
  const post=(url,data)=>http(url,{method:'POST',body:new URLSearchParams(data)});
  const tokens=(j,clientId,base)=>{if(typeof j.access_token!=='string')throw Error('COROS no ha dado permiso.');return {clientId,base,access:j.access_token,refresh:j.refresh_token||'',expires:Date.now()+(Number(j.expires_in)||3600)*1000}};
  async function connect(){
    const meta=await (await http(GATE+'/.well-known/oauth-authorization-server')).json(),base=HOSTS.includes(meta.issuer)?meta.issuer:HOSTS[0];
    const r=await http(base+'/connect/register',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({client_name:'NORTE',redirect_uris:[home()],grant_types:['authorization_code','refresh_token'],response_types:['code'],scope:SCOPE,token_endpoint_auth_method:'none'})});
    const clientId=r.ok?(await r.json()).client_id:null;if(!clientId)throw Error(`COROS no ha aceptado la conexión (${r.status}).`);
    const verifier=random(),state=random(),challenge=b64(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(verifier))));
    await save();localStorage.setItem(PENDING,JSON.stringify({state,verifier,clientId,base,at:Date.now()}));
    location.assign(base+'/oauth2/authorize?'+new URLSearchParams({response_type:'code',client_id:clientId,redirect_uri:home(),scope:SCOPE,code_challenge:challenge,code_challenge_method:'S256',resource:base+'/mcp',state}));
  }
  /** Al volver de COROS: el código caduca pronto, así que se canjea antes de pedir la contraseña y queda solo en memoria. */
  function arrive(){
    const q=new URLSearchParams(location.search);if(!q.has('state')||!(q.has('code')||q.has('error')))return;
    history.replaceState(null,'',home());let p=null;try{p=JSON.parse(localStorage.getItem(PENDING))}catch{}localStorage.removeItem(PENDING);
    arriving=(async()=>{
      if(q.has('error'))throw Error('No se ha conectado COROS: el permiso se ha cancelado.');
      if(!p||p.state!==q.get('state')||Date.now()-p.at>1200000)throw Error('La conexión con COROS ha caducado. Vuelve a intentarlo desde Entreno.');
      const base=HOSTS.includes(q.get('iss'))?q.get('iss'):p.base,r=await post(base+'/oauth2/token',{grant_type:'authorization_code',client_id:p.clientId,code:q.get('code'),redirect_uri:home(),code_verifier:p.verifier});
      if(!r.ok)throw Error(`COROS no ha completado la conexión (${r.status}). Vuelve a intentarlo.`);
      return tokens(await r.json(),p.clientId,base);
    })();arriving.catch(()=>{});
  }
  async function renew(){
    const c=s.coros,r=await post(c.base+'/oauth2/token',{grant_type:'refresh_token',client_id:c.clientId,refresh_token:c.refresh});
    if(r.status===400||r.status===401){if(s.coros===c){delete c.access;delete c.refresh;await save()}throw Error('El permiso de COROS ha caducado. Vuelve a conectarlo.')}
    if(!r.ok)throw Error(`COROS no responde ahora (${r.status}).`);
    const t=tokens(await r.json(),c.clientId,c.base);if(!unlocked||s.coros!==c)throw Error('Bloqueado');
    Object.assign(c,t,{refresh:t.refresh||c.refresh});await save();
  }
  async function rpc(method,params,retry=true){
    const c=s.coros;if(!c?.access)throw Error('COROS no está conectado.');
    const r=await http(c.base+'/mcp',{method:'POST',headers:{'Content-Type':'application/json',Accept:'application/json, text/event-stream',Authorization:'Bearer '+c.access},body:JSON.stringify({jsonrpc:'2.0',id:1,method,params})});
    if(r.status===401&&retry&&c.refresh){if(s.coros?.access===c.access)await(renew.job??=renew().finally(()=>{renew.job=null}));return rpc(method,params,false)}
    if(!r.ok)throw Error(`COROS ha respondido con un error (${r.status}).`);
    const raw=await r.text();let j;
    try{j=JSON.parse(raw)}catch{j=raw.split(/\r?\n\r?\n/).map(e=>e.split(/\r?\n/).filter(l=>l.startsWith('data:')).map(l=>l.slice(5)).join('\n')).filter(Boolean).map(x=>{try{return JSON.parse(x)}catch{return null}}).find(x=>x&&('result' in x||'error' in x))}
    if(!j||j.error)throw Error('COROS no ha podido responder a la consulta.');
    return j.result;
  }
  async function call(name,args){
    const r=await rpc('tools/call',{name,arguments:args}),text=(r.content||[]).filter(c=>c.type==='text').map(c=>plain(c.text)).join('\n');
    // Por herramienta se guarda la respuesta más larga: las vacías no enseñan el formato.
    const title=[name,args.section,args.metrics,args.section&&args.startDate?'historial':''].filter(Boolean).join(' ')+'\n',sample=title+mask(text),i=samples.findIndex(x=>x.startsWith(title));if(i<0)samples.push(sample);else if(sample.length>samples[i].length)samples[i]=sample;
    if(r.isError)throw Error('COROS no ha podido responder a la consulta.');
    return text;
  }
  async function pool(list,job){const out=[];let i=0;await Promise.all(Array.from({length:3},async()=>{while(i<list.length){const n=i++;out[n]=await job(list[n])}}));return out}

  async function sync(){return busy??=run().finally(()=>{busy=null})}
  async function run(){
    const c=s.coros;if(c.reader!==READER)delete c.last; // Las versiones que leían mal repiten la primera carga.
    const first=!c.last,today=T.localDay(new Date()),compact=d=>d.replaceAll('-',''),alive=()=>{if(!unlocked||locking||s.coros!==c)throw Error('Bloqueado')};samples=[];
    if(c.expires<Date.now()+60000&&c.refresh)await renew();
    // Primera vez: el año en curso y al menos 90 días. Después, desde una semana antes de la última lectura.
    const year=today.slice(0,4)+'-01-01',old=T.addDays(today,-90);let from=c.last?T.addDays(c.last.slice(0,10),-7):year<old?year:old;
    const spans=[];while(from<=today){const to=T.addDays(from,27);spans.push([compact(from),compact(to<today?to:today)]);from=T.addDays(to,1)}
    const texts=await pool(spans,([startDate,endDate])=>call('querySportRecords',{startDate,endDate,limit:100}));alive();
    const parsed=texts.map(parseRecords),hidden=new Set(c.hidden||[]),known=new Set(s.activities.map(a=>a.id));
    const fresh=parsed.flatMap(p=>p.items).filter(x=>!known.has(x.a.id)&&!hidden.has(x.a.id)),skipped=parsed.reduce((n,p)=>n+p.skipped,0),odd=!parsed.some(p=>p.items.length)&&texts.some(t=>/\([1-9]\d* records?\)|labelId/i.test(t));
    // El listado no trae el desnivel, y a veces tampoco el pulso: se piden para las carreras recientes.
    const recent=T.addDays(today,-100),stored=new Map(s.activities.map(a=>[a.id,a])),blank=parsed.flatMap(p=>p.items).filter(x=>!hidden.has(x.a.id)).map(x=>({...x,a:stored.get(x.a.id)||x.a}));
    await pool(blank.filter(x=>x.a.sport==='run'&&(!x.a.hr||!x.a.detail)&&x.id&&x.code&&x.a.date>=recent).sort((a,b)=>b.a.date.localeCompare(a.a.date)).slice(0,40),async x=>{try{const m=parseMetrics(await call('queryActivitySummary',{labelId:x.id,sportType:x.code}));x.a.detail=true;if(m.hr>=30&&m.hr<=250)x.a.hr=Math.round(m.hr);if(m.elev>0&&m.elev<20000)x.a.elev=Math.round(m.elev)}catch{/* Se guarda sin esos datos. */}});
    const soft=async(name,args,read)=>{try{return read(await call(name,args))}catch{return null}};
    const age=c.last?Math.min(90,Math.ceil((Date.now()-Date.parse(c.last))/86400000)):90,sleepFrom=T.addDays(today,-Math.min(27,age+3));
    const back=Math.min(90,age+6),since=n=>({startDate:compact(T.addDays(today,-n)),endDate:compact(today)}),DAYS=[['queryEvoLab',{section:'trainingLoad',days:c.last?Math.max(7,Math.min(42,age+3)):42},'load'],['queryEvoLab',{section:'recovery',...since(back)},'recovery'],['queryEvoLab',{section:'overview',...since(back)},'fitness'],['queryDailyHealthData',{metrics:'heartRate',...since(back)},'heartRate'],['queryDailyHealthData',{metrics:'stress',...since(back)},'stress'],['queryDailyHealthData',{metrics:'steps',...since(back)},'steps']];
    const [night,beat,recovery,fitness,load,...history]=await Promise.all([soft('querySleepOverview',{startDate:compact(sleepFrom),endDate:compact(today)},t=>({list:parseSleep(t),days:parseDaily(t,'sleep')})),soft('querySleepHrv',since(Math.min(27,age+3)),t=>({last:parseHrv(t),days:parseDaily(t,'hrv')})),soft('queryEvoLab',{section:'recovery'},parseFacts),soft('queryEvoLab',{section:'overview'},parseFacts),soft('queryEvoLab',{section:'trainingLoad',days:7},parseLoad),...DAYS.map(([name,args,kind])=>soft(name,args,t=>parseDaily(t,kind)))]);alive();
    // Historial diario para las gráficas: se completa sin borrar lo ya guardado, hasta 400 días.
    const days={...(c.days||{})},keep=T.addDays(today,-400);const sleep=night?.list,hrv=beat?.last;for(const set of [...history,night?.days,beat?.days])for(const [d,v] of Object.entries(set||{}))if(d<=today)days[d]={...days[d],...v};
    c.days=Object.fromEntries(Object.entries(days).filter(([d])=>d>=keep).sort());
    const m=T.merge(s.activities,fresh.map(x=>x.a),s.logs);s.activities=m.activities;s.logs=m.logs;
    for(const n of sleep||[]){const id='coros-sleep:'+n.date;if(hidden.has(id)||s.logs.some(l=>l.type==='sleep'&&l.date===n.date&&l.id!==id))continue;s.logs=s.logs.filter(l=>l.id!==id);s.logs.push({id,type:'sleep',date:n.date,value:n.hours})}
    c.body={date:today,...fitness,...load,...recovery,...(hrv?{hrv:hrv.hrv,hrvDate:hrv.date}:{}),...(sleep?.length?(({date,hours,score})=>({sleepDate:date,sleep:hours,score}))(sleep.slice().sort((a,b)=>b.date.localeCompare(a.date))[0]):{})};
    if(!odd){c.last=new Date().toISOString();c.reader=READER}
    if(!await save())throw Error('No se pudo guardar.');
    return {added:m.added,replaced:m.replaced,skipped,odd,empty:first&&!parsed.some(p=>p.items.length)};
  }
  /** Tras abrir la caja: guarda la conexión recién autorizada o actualiza si hace más de una hora. */
  async function unlockedNow(){
    if(arriving){const job=arriving;arriving=null;const t=await job;if(!unlocked||locking)return null;s.coros={...(s.coros||{}),...t};delete s.coros.last;await save();return sync()}
    if(due())return sync();
    return null;
  }
  const due=()=>!!s.coros?.access&&(s.coros.reader!==READER||Date.now()-Date.parse(s.coros.last||0)>3600000);
  async function disconnect(){const c=s.coros;delete s.coros;await save();if(c?.refresh)try{await post(c.base+'/oauth2/revoke',{token:c.refresh,token_type_hint:'refresh_token',client_id:c.clientId})}catch{return false}return true}
  function hide(id){if(s.coros&&/^coros/.test(id))(s.coros.hidden??=[]).push(id)}
  function show(id){if(s.coros?.hidden)s.coros.hidden=s.coros.hidden.filter(x=>x!==id)}
  return {FACTS,parseDaily,plain,parseLoad,due,parseRecords,parseMetrics,parseSleep,parseHrv,parseFacts,mask,connect,arrive,sync,unlockedNow,disconnect,hide,show,get arriving(){return !!arriving},get busy(){return !!busy},get samples(){return samples}};
})();
if(typeof module!=='undefined')module.exports=Coros;
