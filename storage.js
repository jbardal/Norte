'use strict';
const TYPES=new Set(['km','saving','book','sleep','phone','english','speech','gym','quiet','ia']);
function blankState(){return {version:1,checks:{},tasks:[],logs:[],journal:[],goals:{},closed:{},focus:{}}}
function record(x){return x!==null&&typeof x==='object'&&!Array.isArray(x)}
function validDate(x){if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x))return false;const d=new Date(x+'T00:00:00Z');return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===x&&x>='2000-01-01'&&x<='2100-12-31'}
function validMetric(t,n){return TYPES.has(t)&&typeof n==='number'&&Number.isFinite(n)&&n>=(t==='saving'?-1e9:0)&&n<=({sleep:24,phone:1440}[t]??1e9)}
function validateState(x){if(!record(x)||x.version!==1||!['checks','goals','closed'].every(k=>record(x[k]))||!['tasks','logs','journal'].every(k=>Array.isArray(x[k])))throw Error('Formato inválido');if(x.focus!==undefined&&!record(x.focus))throw Error('Prioridades inválidas');if(!x.logs.every(l=>record(l)&&typeof l.id==='string'&&validDate(l.date)&&validMetric(l.type,l.value)))throw Error('Registros inválidos');if(!x.tasks.every(t=>record(t)&&typeof t.id==='string'&&typeof t.text==='string'&&validDate(t.date)))throw Error('Tareas inválidas');if(!x.journal.every(j=>record(j)&&typeof j.id==='string'&&typeof j.text==='string'&&validDate(j.date)))throw Error('Diario inválido');if(!Object.values(x.goals).every(g=>record(g)&&['title','desc','next','baseline','status'].every(k=>g[k]===undefined||typeof g[k]==='string')))throw Error('Objetivos inválidos');if(x.habits!==undefined&&(!Array.isArray(x.habits)||!x.habits.every(t=>typeof t==='string')))throw Error('Hábitos inválidos');if(x.deadlines!==undefined&&(!Array.isArray(x.deadlines)||!x.deadlines.every(t=>Array.isArray(t)&&t.length===2&&validDate(t[0])&&typeof t[1]==='string')))throw Error('Fechas inválidas');if(x.targets!==undefined&&(!record(x.targets)||!Object.entries(x.targets).every(([k,v])=>TYPES.has(k)&&typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e9)))throw Error('Metas inválidas');if(x.decisions!==undefined&&(!Array.isArray(x.decisions)||!x.decisions.every(d=>record(d)&&typeof d.id==='string'&&typeof d.title==='string'&&typeof d.reason==='string'&&validDate(d.review)&&typeof d.outcome==='string')))throw Error('Decisiones inválidas');if(x.targetsByYear!==undefined&&(!record(x.targetsByYear)||!Object.entries(x.targetsByYear).every(([y,g])=>/^20\d\d$/.test(y)&&record(g)&&Object.entries(g).every(([k,v])=>TYPES.has(k)&&typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=1e9))))throw Error('Metas inválidas');if(x.drafts!==undefined&&(!record(x.drafts)||!Object.values(x.drafts).every(d=>record(d)&&Object.values(d).every(v=>typeof v==='string'))))throw Error('Borradores inválidos');if(x.lastExport!==undefined&&!validDate(x.lastExport))throw Error('Fecha de copia inválida');validateNew(x);return x}
const STATUSES=['En curso','Pendiente','En pausa','Mantenimiento','Conseguido'],SPORT_IDS=['run','ride','swim','gym','hike','other'];
function validateNew(x){
  const list=(k,ok)=>{if(x[k]!==undefined&&!(Array.isArray(x[k])&&x[k].every(i=>record(i)&&typeof i.id==='string'&&ok(i))))throw Error('Datos inválidos: '+k)};
  const text=v=>typeof v==='string',optional=(v,ok)=>v===undefined||ok(v),range=(a,b)=>v=>typeof v==='number'&&Number.isFinite(v)&&v>=a&&v<=b;
  if(x.coros!==undefined&&(!record(x.coros)||(x.coros.base!==undefined&&!/^https:\/\/mcp(eu|us)\.coros\.com$/.test(x.coros.base))))throw Error('Conexión inválida');
  if(x.gcal!==undefined&&!(record(x.gcal)&&optional(x.gcal.key,v=>/^[0-9a-f]{48}$/.test(v))&&optional(x.gcal.url,v=>/^https:\/\/script\.google\.com\/macros\/s\/[\w-]{20,200}\/exec$/.test(v))&&optional(x.gcal.pending,p=>record(p)&&Object.values(p).every(validDate))))throw Error('Calendario inválido');
  list('habitList',i=>text(i.text)&&optional(i.archived,v=>typeof v==='boolean'));
  if(record(x.goals)&&!Object.values(x.goals).every(g=>optional(g.steps,l=>Array.isArray(l)&&l.every(i=>record(i)&&text(i.id)&&text(i.text)&&optional(i.date,v=>v===''||validDate(v))&&optional(i.done,v=>typeof v==='boolean')&&optional(i.auto,v=>record(v)&&TYPES.has(v.type)&&/^\d{4}$/.test(v.year)&&range(0,1e9)(v.value))))))throw Error('Etapas inválidas');
  list('milestones',i=>text(i.title)&&validDate(i.date));
  list('races',i=>text(i.name)&&range(.1,1000)(i.km)&&(i.date===''||validDate(i.date))&&['sec','dream','result'].every(k=>optional(i[k],range(1,864000)))&&optional(i.status,v=>['','idea','sorteo','inscrito','no'].includes(v))&&optional(i.ref,v=>text(v)&&/^[a-z0-9-]{1,60}$/.test(v))&&optional(i.prep,v=>record(v)&&Object.values(v).every(b=>typeof b==='boolean')));
  list('books',i=>text(i.title)&&['leyendo','quiero','leido','dejado'].includes(i.status)&&['start','end'].every(k=>optional(i[k],v=>v===''||validDate(v)))&&optional(i.rating,range(1,5))&&optional(i.progress,range(0,100))&&optional(i.year,range(1900,2200))&&optional(i.isbn,v=>/^(97[89]\d{10})?$/.test(v))&&['author','note'].every(k=>optional(i[k],text))&&optional(i.cover,v=>text(v)&&v.length<80000&&/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(v)));
  if(x.quotes!==undefined&&!(Array.isArray(x.quotes)&&x.quotes.every(text)))throw Error('Citas inválidas');
  if(x.mood!==undefined&&!(record(x.mood)&&Object.entries(x.mood).every(([d,m])=>validDate(d)&&record(m)&&['mood','energy'].every(k=>optional(m[k],range(1,10))))))throw Error('Balance inválido');
  if(!optional(x.savingStart,range(-1e9,1e9)))throw Error('Ahorro inválido');
  if(x.plan!==undefined&&!(record(x.plan)&&[5,6].includes(x.plan.days)&&range(5,250)(x.plan.km)&&validDate(x.plan.start)&&optional(x.plan.custom,c=>record(c)&&Object.entries(c).every(([d,v])=>validDate(d)&&record(v)&&['easy','hard','long','bike','gym','rest'].includes(v.kind)&&text(v.title)&&optional(v.text,text)&&optional(v.km,range(0,200))&&optional(v.min,range(0,1440))&&optional(v.gid,g=>Array.isArray(g)&&g.length<20&&g.every(text))&&optional(v.own,o=>typeof o==='boolean')))))throw Error('Plan inválido');
  list('activities',i=>validDate(i.date)&&SPORT_IDS.includes(i.sport)&&range(0,2000)(i.km)&&range(0,864000)(i.sec)&&optional(i.elev,range(0,20000))&&optional(i.hr,range(30,250))&&optional(i.effort,range(1,10))&&['name','note','source','start'].every(k=>optional(i[k],text)));
}
const KEY='norte.v1', VKEY='norte.secure.v1';let s=blankState(),storeOK=true,storageReadError=false,unreadableBackup=null;
let vaultKey=null,vaultSalt=null,lastCipher=null,queue=Promise.resolve(),unlocked=false,locking=false;
function readLegacy(){s=blankState();try{const raw=localStorage.getItem(KEY);if(raw){unreadableBackup=raw;const parsed=JSON.parse(raw);validateState(parsed);s=parsed;unreadableBackup=null;}const old=localStorage.getItem('norte.v3');if(old&&!s.migratedV3){unreadableBackup=old;const v=JSON.parse(old);for(const [k,g] of Object.entries(v.goals||{})){const key=({unhas:'uñas',sueno:'sueño'})[k]||k;if(!s.goals[key])s.goals[key]={title:g.title||key,desc:g.goal||'',next:g.next||'',baseline:g.note||'',status:['Mantenimiento','En curso','Pendiente','Conseguido','En pausa'].includes(g.status)?g.status:'En curso'}};for(const [d,arr] of Object.entries(v.checks||{})){if(Array.isArray(arr)){s.checks[d]??={};arr.forEach(i=>s.checks[d]['h'+i]=true)}};for(const [i,l] of (v.logs||[]).entries()){if(l&&typeof l.value==='number')s.logs.push({...l,id:l.id||'v3-log-'+i})};for(const [i,j] of (v.journal||[]).entries())if(j.text)s.journal.push({id:'v3-j-'+i,date:j.date||'',type:j.title||'Reflexión',text:j.text,next:''});if(!s.habits)s.habits=v.habits;if(!s.deadlines)s.deadlines=v.deadlines;if(!s.targets)s.targets=Object.fromEntries(Object.entries(v.targets||{}).filter(([k,val])=>['saving','km','book'].includes(k)&&val>0));if(!s.tasks.length)s.tasks=(v.tasks||[]).map((t,i)=>({...t,id:t.id||'v3-task-'+i}));s.migratedV3=true;validateState(s);unreadableBackup=null;}}catch(e){throw Error("No se pudo leer la copia anterior. No se ha modificado.")}s.focus??={};validateState(s);return s;}
// Completa campos añadidos en versiones posteriores sin cambiar el formato cifrado.
function normalize(state){state.focus??={};state.drafts??={};state.targetsByYear??=(state.targets?{2027:{...state.targets}}:{});delete state.kind;
  state.habitList??=(state.habits||[]).map((text,i)=>({id:'h'+i,text}));
  state.milestones??=(state.deadlines||[]).map(([date,title],i)=>({id:'d'+i,date,title}));
  delete state.habits;delete state.deadlines;state.activities??=[];state.races??=[];state.decisions??=[];state.books??=[];state.quotes??=[];state.mood??={};return state}
const RESCUE='norte.rescue.v1.';let savedCore='',pendingRescues=[],memoryRescues=[],dirtyDrafts=new Set();
function core(state){const {drafts,...rest}=state;return JSON.stringify(rest)}
function adopt(state,key,salt,raw){s=normalize(state);vaultKey=key;vaultSalt=salt;lastCipher=raw;savedCore=core(s);unlocked=true;storeOK=true;unreadableBackup=null}
async function save(){
  if(!unlocked||!vaultKey)return false;
  const snapshot=structuredClone(s),key=vaultKey,salt=vaultSalt,drafts=dirtyDrafts;dirtyDrafts=new Set();
  const job=queue.then(async()=>{
    try{
      validateState(snapshot);
      if(localStorage.getItem(VKEY)!==lastCipher)throw Error('conflict');
      const raw=JSON.stringify(await Vault.seal(key,salt,snapshot));
      if(localStorage.getItem(VKEY)!==lastCipher)throw Error('conflict');
      localStorage.setItem(VKEY,raw);
      if(localStorage.getItem(VKEY)!==raw)throw Error('No guardado');
      lastCipher=raw;savedCore=core(snapshot);storeOK=true;return true;
    }catch(e){
      for(const k of drafts)dirtyDrafts.add(k);
      // Si solo cambió un borrador, se incorporan los datos de la otra pestaña y se reintenta.
      if(e.message==='conflict'&&core(snapshot)===savedCore){setTimeout(async()=>{await syncFromOtherTab();if(unlocked&&!locking&&dirtyDrafts.size)save()});return false}
      storeOK=false;
      toast(e.message==='conflict'?'Otra pestaña cambió los datos. Bloquea y vuelve a entrar para combinarlos.':'No se pudo guardar. Exporta una copia cifrada.');
      return false;
    }
  });
  queue=job;return job;
}
async function startVault(password,confirmPassword){
  if(!crypto.subtle)throw Error('Se requiere HTTPS');
  if(password.length<12||password!==confirmPassword)throw Error('Usa al menos 12 caracteres y repite la contraseña');
  if(localStorage.getItem(VKEY))throw Error('Ya existe una caja cifrada.');
  const state=normalize(readLegacy()),salt=Vault.random(16),key=await Vault.derive(password,salt),raw=JSON.stringify(await Vault.seal(key,salt,state));
  if(localStorage.getItem(VKEY))throw Error('Ya existe una caja cifrada.');
  localStorage.setItem(VKEY,raw);
  const check=await Vault.open(password,JSON.parse(localStorage.getItem(VKEY)));validateState(check.state);
  if(JSON.stringify(check.state)!==JSON.stringify(state))throw Error('No se pudo verificar la migración');
  localStorage.removeItem(KEY);localStorage.removeItem('norte.v3');adopt(state,key,salt,raw);
}
async function unlockVault(password){
  const raw=localStorage.getItem(VKEY);if(!raw)throw Error('No hay copia cifrada');
  const result=await Vault.open(password,JSON.parse(raw));validateState(result.state);
  adopt(result.state,result.key,result.salt,raw);await findRescues();
}
async function changePassword(current,next,repeat){
  if(next.length<12)throw Error('Usa al menos 12 caracteres.');
  if(next!==repeat)throw Error('Las contraseñas nuevas no coinciden.');
  if(next===current)throw Error('La contraseña nueva debe ser distinta.');
  if(pendingRescues.length)throw Error('Bloquea, vuelve a entrar y combina antes los cambios recuperados.');
  const job=queue.then(async()=>{
    const raw=localStorage.getItem(VKEY);
    if(!unlocked||raw!==lastCipher||!storeOK)throw Error('Hay cambios sin guardar. Bloquea y vuelve a entrar.');
    try{await Vault.open(current,JSON.parse(raw))}catch{throw Error('La contraseña actual no es correcta.')}
    const snapshot=structuredClone(s),salt=Vault.random(16),key=await Vault.derive(next,salt),box=JSON.stringify(await Vault.seal(key,salt,snapshot));
    const check=await Vault.open(next,JSON.parse(box));
    if(JSON.stringify(check.state)!==JSON.stringify(snapshot))throw Error('No se pudo verificar el nuevo cifrado. No se ha cambiado nada.');
    if(!unlocked||localStorage.getItem(VKEY)!==raw)throw Error('Los datos cambiaron durante el proceso. No se ha cambiado nada.');
    localStorage.setItem(VKEY,box);vaultKey=key;vaultSalt=salt;lastCipher=box;savedCore=core(snapshot);
  });
  queue=job.catch(()=>{});return job;
}
async function exportVault(){await queue;return JSON.stringify(await Vault.seal(vaultKey,vaultSalt,{...s,coros:undefined,gcal:undefined,kind:'backup'}))}

// Si no se puede guardar, los cambios se apartan cifrados para poder bloquear siempre.
async function rescueUnsaved(){
  const raw=JSON.stringify(await Vault.seal(vaultKey,vaultSalt,s));
  try{const name=RESCUE+Date.now();localStorage.setItem(name,raw);if(localStorage.getItem(name)!==raw)throw Error()}
  catch{memoryRescues.push(raw)}
}
async function findRescues(){
  pendingRescues=[];
  const names=Array.from({length:localStorage.length},(_,i)=>localStorage.key(i)).filter(k=>k.startsWith(RESCUE)).sort();
  for(const [name,raw] of [...names.map(n=>[n,localStorage.getItem(n)]),...memoryRescues.map(r=>[null,r])]){
    try{const state=normalize(validateState(await Vault.unseal(vaultKey,JSON.parse(raw))));
      if(core(state)===core(s)&&JSON.stringify(state.drafts)===JSON.stringify(s.drafts))dropRescue({name,raw});else pendingRescues.push({name,raw,state});
    }catch{/* Cifrado con otra contraseña: se conserva sin tocarlo. */}
  }
}
function dropRescue({name,raw}){if(name)localStorage.removeItem(name);else memoryRescues=memoryRescues.filter(r=>r!==raw)}
function mergeStates(base,extra){
  const out=structuredClone(base);
  for(const k of ['tasks','logs','journal','decisions','activities','habitList','milestones','races','books']){if(!extra[k])continue;const map=new Map((out[k]||[]).map(x=>[x.id,x]));for(const x of extra[k])map.set(x.id,x);out[k]=[...map.values()]}
  const daily=new Map();out.logs=out.logs.filter(l=>{if(!['sleep','phone'].includes(l.type))return true;daily.set(l.type+l.date,l);return false}).concat([...daily.values()]);
  for(const k of ['goals','closed','focus','targets','drafts'])if(extra[k])out[k]={...out[k],...extra[k]};
  out.quotes=[...new Set([...(out.quotes||[]),...(extra.quotes||[])])];out.mood={...(out.mood||{}),...(extra.mood||{})};
  for(const k of ['plan','savingStart'])if(extra[k]!==undefined)out[k]=extra[k];
  for(const k of ['checks','targetsByYear'])for(const [d,v] of Object.entries(extra[k]||{}))out[k][d]={...out[k][d],...v};
  return out;
}
async function applyRescues(){
  const before=s,list=pendingRescues;let merged=s;for(const r of list)merged=mergeStates(merged,r.state);
  s=merged;if(!await save()){s=before;return false}
  for(const r of list)dropRescue(r);pendingRescues=[];return true;
}
// Otra pestaña guardó: se adoptan sus datos salvo que aquí haya cambios pendientes.
async function syncFromOtherTab(){
  const job=queue.then(async()=>{
    if(!unlocked||locking)return 'skip';
    const raw=localStorage.getItem(VKEY);if(raw===lastCipher)return 'skip';
    if(!raw)return 'lock';
    let state;try{state=normalize(validateState(await Vault.unseal(vaultKey,JSON.parse(raw))))}catch{return 'lock'}
    if(core(s)!==savedCore){storeOK=false;return 'conflict'}
    for(const k of dirtyDrafts)if(Object.hasOwn(s.drafts,k))state.drafts[k]=s.drafts[k];else delete state.drafts[k];
    adopt(state,vaultKey,vaultSalt,raw);return 'updated';
  });
  queue=job.catch(()=>{});const result=await job;
  if(result==='conflict')toast('Otra pestaña cambió los datos. Bloquea y vuelve a entrar para combinarlos.');
  if(result==='lock'){storeOK=false;await lockVault()}
  else if(result==='updated'&&!$('#view').contains(document.activeElement))render();
}
window.addEventListener('storage',e=>{if(e.key===VKEY||e.key===null)syncFromOtherTab()});
async function lockVault(){
  if(!unlocked||locking)return;
  showApp(false);closeModal();closeSheet();
  clearTimeout(draftTimer);draftTimer=null;
  const flush=storeOK?save():queue;locking=true;
  try{await flush;if(!storeOK||dirtyDrafts.size)await rescueUnsaved()}catch{/* El bloqueo continúa siempre. */}
  finally{
    unlocked=false;vaultKey=null;vaultSalt=null;savedCore='';pendingRescues=[];dirtyDrafts=new Set();s=blankState();resetViews();
    locking=false;showGate();
  }
}
