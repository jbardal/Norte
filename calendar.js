'use strict';
// Entrenos de Google Calendar. La app no puede leerlo sola, así que habla con un script del propio usuario
// que vive en su cuenta de Google y solo sabe hacer dos cosas: listar entrenos de día completo y cambiarlos de día.
const Cal=(()=>{
  const T=typeof module!=='undefined'?require('./training.js'):Training;
  const URL_OK=/^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,200}\/exec$/,clean=x=>String(x||'').replace(/<[^>]*>/g,' ').replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/\s+/g,' ').trim();
  /** «🏃 Plan S2 · Umbral 9 km + fuerza» pasa a ser una sesión del plan. */
  function parse(e){
    const raw=clean(e.title).replace(/^[^\p{L}\p{N}]+/u,''),t=raw.replace(/^[^·]{0,30}\bS\d+\s*·\s*/,''),m=/(\d+(?:[.,]\d+)?)(?:\s*[–-]\s*(\d+(?:[.,]\d+)?))?\s*km\b/i.exec(t),n=x=>Number(x.replace(',','.')),km=m?Math.min(200,(n(m[1])+n(m[2]||m[1]))/2):0,mm=/(\d+)(?:\s*[–-]\s*(\d+))?\s*min\b/i.exec(t),has=r=>r.test(t);
    const kind=/^(descanso|viaje)/i.test(t)||/^\s*🧘/u.test(e.title)?'rest':has(/\bbici/i)||/^\s*(🚲|🚴)/u.test(e.title)?'bike':km?(has(/umbral|series|cuestas|\d\s*[×x]\s*\d/i)?'hard':has(/tirada|largo|larga/i)?'long':'easy'):has(/fuerza|gimnasio|gym|pecho|espalda|pierna|superior|abdomen/i)||/^\s*(💪|🏋)/u.test(e.title)?'gym':'easy';
    let title=/^\d/.test(t)?t:t.replace(/\s*·?\s*\d+(?:[.,]\d+)?(?:\s*[–-]\s*\d+(?:[.,]\d+)?)?\s*km\b/i,'').replace(/\s{2,}/g,' ').trim();if(!title)title=t||'Entreno';
    const out={kind,title:title.slice(0,120).replace(/^./,x=>x.toUpperCase()),text:clean(e.text).slice(0,1200),km:['easy','hard','long'].includes(kind)?km:0};if(mm&&['bike','gym'].includes(kind))out.min=(Number(mm[1])+Number(mm[2]||mm[1]))/2;return out}
  const FREE={kind:'rest',title:'Libre',text:'Sin sesión en tu calendario.',km:0};
  /** Vuelca los eventos sobre los días del plan. Los días que has cambiado a mano se respetan si su evento no se ha movido. */
  function merge(custom,events,{from,today,first=false}){
    const out={},by=new Map(),last=events.reduce((a,e)=>e.date>a?e.date:a,'');
    for(const e of events)by.set(e.date,[...(by.get(e.date)||[]),e]);
    for(const [d,c] of Object.entries(custom||{}))if(d<from||!c.gid&&(!first||d<today||d>last||c.kind==='rest'))out[d]=c;
    for(const [d,l] of by){const old=custom?.[d],ids=l.map(e=>e.id).sort();if(old?.own&&old.gid?.length===ids.length&&old.gid.slice().sort().every((x,i)=>x===ids[i])){out[d]=old;continue}
      const p=l.map(parse),lead=p.find(x=>x.km)||p.find(x=>x.kind!=='rest')||p[0],rest=p.filter(x=>x!==lead&&x.kind!=='rest');
      out[d]={...lead,title:[lead,...rest].map(x=>x.title).join(' + '),text:[lead,...rest].map(x=>x.text).filter(Boolean).join(' '),km:p.reduce((a,x)=>a+x.km,0),gid:ids}}
    for(let d=today;d<last;d=T.addDays(d,1))out[d]??={...FREE};
    return Object.fromEntries(Object.entries(out).sort((a,b)=>a[0].localeCompare(b[0])))}
  /** Intercambia dos días del plan. Devuelve los cambios que hay que llevar al calendario. */
  function swap(custom,a,b,from,to){
    const day=x=>{const o={kind:x.kind,title:x.title,text:x.text||'',km:x.km||0};if(x.min)o.min=x.min;if(x.gid)o.gid=x.gid;if(x.own)o.own=true;return o},out={...custom,[to]:day(a),[from]:b.kind==='rest'&&!b.gid?{...FREE,text:'Has movido la sesión de este día.'}:day(b)};
    const moves={};for(const g of a.gid||[])moves[g]=to;for(const g of b.gid||[])moves[g]=from;return {custom:out,moves}}
  const script=key=>`// NORTE: deja leer y cambiar de día tus entrenos. Nada más.
const CLAVE = '${key}';
const ENTRENO = /^\\s*(🏃|💪|⛰|🧘|🚲|🚴|🏋|🏊)|\\b(rodaje|tirada|umbral|series|cuestas|regenerativo)\\b/iu;

function esEntreno(e) {
  return e && e.isAllDayEvent() && !e.isRecurringEvent() && ENTRENO.test(e.getTitle());
}
function fecha(texto) {
  const p = texto.split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2], 12);
}
function doPost(e) {
  let r;
  try {
    const p = JSON.parse(e.postData.contents), c = CalendarApp.getDefaultCalendar(), zona = Session.getScriptTimeZone();
    if (p.clave !== CLAVE) throw new Error('clave');
    if (p.accion === 'mover') {
      Object.keys(p.cambios).slice(0, 20).forEach(function (id) {
        const x = c.getEventById(id);
        if (esEntreno(x)) x.setAllDayDate(fecha(p.cambios[id]));
      });
      r = { ok: true };
    } else {
      r = { ok: true, eventos: c.getEvents(fecha(p.desde), fecha(p.hasta)).filter(esEntreno).map(function (x) {
        return { id: x.getId(), date: Utilities.formatDate(x.getAllDayStartDate(), zona, 'yyyy-MM-dd'), title: x.getTitle(), text: x.getDescription().slice(0, 1500) };
      }) };
    }
  } catch (err) { r = { ok: false, error: err.message }; }
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}
`;
  async function call(g,body){
    let r;try{r=await fetch(g.url,{method:'POST',body:JSON.stringify({clave:g.key,...body}),redirect:'follow',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(25000)})}catch{throw Error(navigator.onLine===false?'Sin conexión. El calendario se pondrá al día después.':'No he podido hablar con tu script de Google. Revisa que el acceso sea para cualquier usuario.')}
    let j;try{j=await r.json()}catch{throw Error('Google no ha respondido lo esperado. Revisa que el acceso del script sea para cualquier usuario.')}
    if(!j?.ok)throw Error(j?.error==='clave'?'La clave del script no coincide. Vuelve a copiarlo entero.':'El script de Google ha dado un error.');
    return j}
  const valid=l=>Array.isArray(l)&&l.length<400&&l.every(e=>record(e)&&typeof e.id==='string'&&e.id.length<300&&validDate(e.date)&&typeof e.title==='string'&&typeof e.text==='string');
  let busy=null,turn=0;
  /** Primero lleva los cambios pendientes y luego trae el calendario. */
  async function run(){
    for(let i=0;i<4;i++){
      const g=s.gcal,mine=++turn,todo={...g.pending};
      if(Object.keys(todo).length){await call(g,{accion:'mover',cambios:todo});if(s.gcal!==g)return;for(const k in todo)if(g.pending?.[k]===todo[k])delete g.pending[k]}
      const t=day(),from=Training.addDays(t,-7),j=await call(g,{accion:'listar',desde:from,hasta:Training.addDays(t,150)});
      if(!unlocked||locking||s.gcal!==g)return;if(!valid(j.eventos))throw Error('El script ha devuelto datos que no entiendo.');
      if(mine!==turn||Object.keys(g.pending||{}).length)continue;
      if(s.plan)s.plan.custom=merge(s.plan.custom,j.eventos,{from,today:t,first:!g.last});
      g.last=new Date().toISOString();g.count=j.eventos.length;await save();return j.eventos.length}
  }
  function sync(){return busy??=run().finally(()=>{busy=null})}
  function queueMoves(moves){if(!s.gcal?.url)return false;const g=s.gcal;g.pending={...g.pending,...moves};turn++;return Object.keys(moves).length>0}
  return {URL_OK,parse,merge,swap,script,call,sync,queueMoves,get busy(){return !!busy},due:()=>!!s.gcal?.url&&(!s.gcal.last||Date.now()-Date.parse(s.gcal.last)>10*6e4||Object.keys(s.gcal.pending||{}).length>0)};
})();
if(typeof module!=='undefined')module.exports=Cal;

/** Botones para mover una sesión: los próximos siete días y cualquier otra fecha. */
function moveBlock(d){
  if(d.kind==='race')return '';const t=day(),l=Array.from({length:8},(_,i)=>Training.addDays(t,i)).filter(x=>x!==d.date).slice(0,7).map(planDay);
  return `<h3 style="margin-top:20px">Muévela a</h3><div class="moves">${l.map(x=>`<button type="button" data-act="move" data-from="${d.date}" data-to="${x.date}" ${x.kind==='race'?'disabled':''}><b>${x.date===t?'Hoy':nice(x.date,{weekday:'short',day:'numeric'}).replace(',','')}</b><span>${esc(x.kind==='rest'?'libre':x.km?fmt(x.km)+' km':x.kind==='bike'?'bici':x.kind==='gym'?'fuerza':'ocupado')}</span></button>`).join('')}</div>
  <form id="moveform" class="inline" data-id="${d.date}"><input type="date" name="date" aria-label="Otra fecha" required><button>Mover</button></form><p class="error" role="status"></p><p class="soft">Si ese día ya tiene sesión, se intercambian.${s.gcal?.url?' También cambia en tu Google Calendar.':''}</p>`}
async function moveSession(from,to){
  const a=planDay(from),b=planDay(to);need(a&&b&&from!==to&&a.kind!=='race'&&b.kind!=='race','Ese día no se puede cambiar.');
  const old=s.plan.custom&&structuredClone(s.plan.custom),r=Cal.swap(s.plan.custom,a,b,from,to),back={};for(const g of a.gid||[])back[g]=from;for(const g of b.gid||[])back[g]=to;
  s.plan.custom=r.custom;const remote=Cal.queueMoves(r.moves);if(!await save())return;
  closeSheet();render();toast(`Movida al ${nice(to,{weekday:'long',day:'numeric'}).replace(',','')}`,true,'good');
  undo=()=>{s.plan.custom=old||{};if(Cal.queueMoves(back))calUpdate(true)};if(remote)calUpdate(true)}
async function calUpdate(quiet){
  try{const n=await Cal.sync();if(!unlocked||locking)return;if(n!==undefined)refreshView();if(!quiet)toast(`Calendario al día: ${plural(n||0,'entreno','entrenos')}`,false,'good');return true}
  catch(err){if(unlocked&&!locking){await save();if(!quiet||Object.keys(s.gcal?.pending||{}).length)toast(err.message)}return false}}
const calAuto=()=>{if(Cal.due())calUpdate(true)};
function calLine(){const g=s.gcal;if(!g?.url)return `<p class="soft">¿Tienes el plan en Google Calendar? <button class="plain" data-act="calSetup">Conectarlo</button></p>`;const n=Object.keys(g.pending||{}).length;return `<div class="head calline"><span class="soft">${n?`${plural(n,'cambio','cambios')} por llevar a tu calendario`:g.last?`Google Calendar, ${g.last.slice(0,10)===new Date().toISOString().slice(0,10)?new Date(g.last).toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'}):showDate(Training.localDay(new Date(g.last)))}`:'Google Calendar'}</span><button class="plain" data-act="calSync">Actualizar</button></div>`}
async function sheetCal(){
  s.gcal??={key:Array.from(crypto.getRandomValues(new Uint8Array(24)),x=>x.toString(16).padStart(2,'0')).join('')};await save();
  openSheet('Conectar Google Calendar',`<p>NORTE leerá tus entrenos y, si mueves uno, lo cambiará también allí. Se hace una vez, mejor en un ordenador.</p>
  <ol class="setup"><li>Copia el script.<textarea id="prompt" readonly rows="4" aria-label="Script para Google">${esc(Cal.script(s.gcal.key))}</textarea><button type="button" data-act="copyPrompt">Copiar script</button></li>
  <li>Abre ${outLink('https://script.google.com/home/projects/create','script.google.com')} con tu cuenta, borra lo que haya, pégalo y guarda.</li>
  <li>Pulsa Implementar, Nueva implementación, y elige Aplicación web. Ejecutar como: <b>tú</b>. Acceso: <b>cualquier usuario</b> (Anyone).</li>
  <li>Autoriza el acceso. Google avisará de que la app no está verificada: es tu propio script. Entra en Configuración avanzada para seguir.</li>
  <li>Copia la dirección que acaba en /exec y pégala aquí.</li></ol>
  <form id="calform"><label for="calurl">Dirección del script</label><input id="calurl" name="url" type="url" autocomplete="off" required placeholder="https://script.google.com/macros/s/…/exec" value="${esc(s.gcal.url||'')}">${errorLine}<button class="primary">Conectar</button></form>
  <p class="soft" style="margin-top:14px">El script solo ve eventos de día completo que parecen entrenos y no puede borrar nada. Su clave se guarda cifrada aquí: no compartas ni el script ni la dirección.</p>`)}
