'use strict';
// Crecer: libros, ahorro, inglés y oratoria.
let growView='libros',tipStep={ingles:0,hablar:0},coverDraft=null,bookId=null,talkTimer=null,simMonthly=null;
const GROW=[['libros','Libros'],['ahorro','Ahorro'],['ingles','Inglés'],['hablar','Hablar']];
const BOOK_STATUS=[['leyendo','Leyendo'],['quiero','Quiero leerlo'],['leido','Leído'],['dejado','Lo dejé']];
const euro=x=>(x<0?'−':'')+fmt(Math.abs(x),2)+' €';
function viewGrow(){return heading('Crecer','',growView==='libros'?`<span class="pair"><button class="icon" data-act="scan" aria-label="Escanear un libro">${svg('<path d="M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 8.500v7M11 8.500v7M13.500 8.500v7M16 8.500v7"/>')}</button><button data-act="book">Añadir</button></span>`:growView==='ahorro'?'<button data-act="money">Apuntar</button>':'')+
  `<div class="seg">${GROW.map(([k,l])=>`<button data-act="grow" data-id="${k}" aria-pressed="${growView===k}">${l}</button>`).join('')}</div>`+({libros:growBooks,ahorro:growMoney,ingles:()=>growTip('ingles'),hablar:()=>growTip('hablar')})[growView]()}

const cover=(b,cls='')=>`<span class="cover ${cls}">${b.cover?`<img src="${esc(b.cover)}" alt="">`:`<span>${esc(b.title)}</span>`}</span>`;
function growBooks(){
  const y=day().slice(0,4),l=s.books,by=k=>l.filter(b=>b.status===k),yearOf=b=>(b.end||String(b.year||'')).slice(0,4),read=by('leido').sort((a,b)=>(b.end||yearOf(b)).localeCompare(a.end||yearOf(a))),years=[...new Set(read.map(yearOf))],goal=targetsFor(y).book?y:targetsFor(String(Number(y)+1)).book?String(Number(y)+1):null;
  const shelf=list=>`<ul class="shelf">${list.map(b=>`<li><button data-act="book" data-id="${esc(b.id)}" aria-label="${esc(b.title)}">${cover(b)}${b.rating?`<small>${'★'.repeat(b.rating)}</small>`:''}</button></li>`).join('')}</ul>`;
  if(!l.length)return empty(ICON.diario,'Tu estantería','Empieza por el que tienes en la mesilla. Escanea el código de barras y la portada llega sola.','<button class="primary" data-act="scan">Escanear un libro</button><button data-act="book">Escribir el título</button>');
  return `<section class="panel" style="margin:0 0 12px">${readBlock()}</section>`+by('leyendo').map(b=>`<section class="reading">${b.cover?`<img class="glow" src="${esc(b.cover)}" alt="">`:''}<button class="bare" data-act="book" data-id="${esc(b.id)}" aria-label="Editar ${esc(b.title)}">${cover(b,'big')}</button><div><p class="soft">Leyendo${b.start?` desde el ${showDate(b.start,{day:'numeric',month:'short'})}`:''}</p><h2>${esc(b.title)}</h2>${b.author?`<p class="soft">${esc(b.author)}</p>`:''}${slider('bp-'+esc(b.id),'Llevas',b.progress||0,0,100,5,(b.progress||0)+' %',`data-book="${esc(b.id)}"`)}<button class="primary" data-act="bookDone" data-id="${esc(b.id)}">Lo he terminado</button></div></section>`).join('')+
  (goal?`<section class="block"><div class="sheetlist">${rumbo('book',goal).replace(readBlock(),'')}</div></section>`:'')+
  years.map(yy=>`<section class="block"><h2>${yy?`Leídos en ${yy}`:'Leídos'}</h2>${shelf(read.filter(b=>yearOf(b)===yy))}</section>`).join('')+
  [['quiero','Quiero leer'],['dejado','Los dejé']].map(([k,t])=>by(k).length?`<section class="block"><h2>${t}</h2>${shelf(by(k))}</section>`:'').join('')}
function sheetBook(id,status,found={}){
  const b=s.books.find(x=>x.id===id)||{title:'',author:'',status:'leyendo',start:found.status==='leido'?'':day(),note:'',...found},now=Number(day().slice(0,4)),st=status||b.status,year=b.year||Number((b.end||'').slice(0,4))||(status==='leido'||!id?now:'');bookId=id||null;coverDraft=b.cover||null;
  openSheet(id?'Libro':'Nuevo libro',`<form id="bookform" data-id="${esc(id||'')}"><div class="bookhead"><div id="coverbox">${cover(b,'big')}</div><div class="grow"><label for="btitle" style="margin-top:0">Título</label><input id="btitle" name="title" required maxlength="200" value="${esc(b.title)}"><label for="bauthor">Autor</label><input id="bauthor" name="author" maxlength="160" value="${esc(b.author||'')}"></div></div>
  <input type="hidden" name="isbn" value="${esc(b.isbn||'')}"><div class="actions">${id?'':'<button type="button" data-act="scan">Escanear código</button>'}<button type="button" data-act="coverSearch">Buscar portada</button><button type="button" data-act="coverPhoto">Hacer foto</button></div><p class="soft" id="coverinfo" role="status" style="margin-top:8px">${esc(b.info||'Al buscar, el título o el código se envían a Open Library. Nada más sale de tu móvil.')}</p><ul class="shelf results" id="coverlist"></ul>
  <label for="bstatus">Estado</label><select id="bstatus" name="status">${options(BOOK_STATUS,st)}</select><div id="readbox" class="two" ${st==='leido'?'':'hidden'}><div><label for="byear">Año de lectura</label><select id="byear" name="year">${options([['','No lo recuerdo'],...Array.from({length:70},(_,i)=>[now-i,String(now-i)])],year)}</select></div><div><label for="bend">Fecha (opcional)</label><input id="bend" name="end" type="date" max="${day()}" value="${esc(b.end||(status==='leido'&&id?day():''))}"></div></div><div id="startbox" ${st==='leyendo'?'':'hidden'}><label for="bstart">Empezado</label><input id="bstart" name="start" type="date" max="${day()}" value="${esc(b.start||'')}"></div>
  <label for="brating">Valoración</label><select id="brating" name="rating">${options([['','Sin valorar'],[1,'★'],[2,'★★'],[3,'★★★'],[4,'★★★★'],[5,'★★★★★']],b.rating||'')}</select><label for="bnote">Con qué te quedas</label><textarea id="bnote" name="note" maxlength="3000">${esc(b.note||'')}</textarea>${errorLine}<div class="actions"><button class="primary">Guardar</button>${found.isbn?'<button type="button" data-act="bookNext">Guardar y escanear otro</button>':''}${id?`<button type="button" class="danger" data-act="bookRemove" data-id="${esc(id)}">Eliminar</button>`:''}</div></form>`)}
/** Reduce la portada a 150 × 225 para que muchas quepan cifradas en el móvil. */
async function shrinkCover(blob){
  const i=await createImageBitmap(blob),W=150,H=225,c=document.createElement('canvas'),k=Math.max(W/i.width,H/i.height);c.width=W;c.height=H;c.getContext('2d').drawImage(i,(W-i.width*k)/2,(H-i.height*k)/2,i.width*k,i.height*k);i.close?.();
  const out=c.toDataURL('image/jpeg',.72);if(!out.startsWith('data:image/jpeg'))throw Error();return out}
function setCover(data){if((lastCipher||'').length>2_300_000)throw Error('Casi no queda espacio en el navegador. El libro se guardará sin portada.');coverDraft=data;const b=$('#coverbox');if(b)b.innerHTML=cover({cover:data},'big')}
const coverInfo=t=>{const x=$('#coverinfo');if(x)x.textContent=t};
async function coverPhoto(file){try{setCover(await shrinkCover(file));coverInfo('Portada lista. Recuerda guardar.')}catch(e){coverInfo(e.message||'No se ha podido leer la imagen.')}}
async function coverGet(id,size){const r=await fetch(`https://covers.openlibrary.org/b/id/${id}-${size}.jpg`,{credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw Error();return shrinkCover(await r.blob())}
/** El buscador enseña la portada original: aquí se buscan las de las ediciones en español. */
async function spanishCovers(d){
  if(!/^\/works\/OL\d+W$/.test(d.key||''))return [];
  try{const r=await fetch(`https://openlibrary.org${d.key}/editions.json?limit=200`,{credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)return [];
    return (await r.json()).entries.filter(e=>e.languages?.some(l=>l.key==='/languages/spa')&&e.covers?.[0]>0).slice(0,4).map(e=>({title:e.title,author_name:d.author_name,cover_i:e.covers[0]}))}catch{return []}}
async function coverSearch(){
  const t=$('#btitle').value.trim(),a=$('#bauthor').value.trim(),box=$('#coverlist');if(!t){coverInfo('Escribe antes el título.');return}
  box.replaceChildren();coverInfo('Buscando…');
  try{
    const q=new URLSearchParams({q:t+(a?' '+a:''),fields:'key,title,author_name,cover_i',limit:'12',lang:'es'}),r=await fetch('https://openlibrary.org/search.json?'+q,{credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw Error();
    const docs=(await r.json()).docs.filter(d=>Number.isInteger(d.cover_i)&&d.cover_i>0),seen=new Set(),found=[...(await Promise.all(docs.slice(0,2).map(spanishCovers))).flat().slice(0,5),...docs].filter(d=>!seen.has(d.cover_i)&&seen.add(d.cover_i)).slice(0,9);if(box!==$('#coverlist'))return;
    if(!found.length){coverInfo('No hay portada para ese título. Prueba con el título original o haz una foto.');return}
    coverInfo('Toca la portada correcta. Si no está tu edición, haz una foto.');
    await Promise.all(found.map(async d=>{try{const img=await coverGet(d.cover_i,'M'),li=document.createElement('li');if(box!==$('#coverlist'))return;li.innerHTML=`<button type="button" aria-label="${esc(d.title)}">${cover({cover:img})}<small>${esc(d.author_name?.[0]||'')}</small></button>`;li.firstChild.onclick=()=>{try{setCover(img);if(!$('#bauthor').value&&d.author_name?.[0])$('#bauthor').value=d.author_name[0].slice(0,160);box.replaceChildren();coverInfo('Portada lista. Recuerda guardar.')}catch(e){coverInfo(e.message)}};box.append(li)}catch{/* Esa portada no está disponible. */}}));
    if(box===$('#coverlist')&&!box.children.length)coverInfo('No se han podido descargar las portadas. Haz una foto.');
  }catch{coverInfo('Open Library no responde. Prueba más tarde o haz una foto.')}}

// Escáner de ISBN: la imagen se analiza en el móvil; a Open Library solo va el número.
let camera=null,scanKeep=null,bookAgain=false;
function stopCamera(){camera?.getTracks().forEach(t=>t.stop());camera=null}
async function sheetScan(keep=null){
  scanKeep=keep;openSheet('Escanear libro',`<div class="viewfinder"><video id="scanvideo" muted playsinline></video><i></i></div><p id="scaninfo" role="status" style="margin-top:12px">Abriendo la cámara…</p><div class="actions"><button data-act="scanPhoto">Usar una foto</button></div><form id="isbnform"><label for="isbn">O escribe el ISBN</label><div class="inline" style="margin-top:0"><input id="isbn" name="isbn" inputmode="numeric" autocomplete="off" placeholder="978…"><button>Buscar</button></div>${errorLine}</form>`);
  const video=$('#scanvideo'),info=$('#scaninfo');stopCamera();
  try{
    const stream=await navigator.mediaDevices.getUserMedia({audio:false,video:{facingMode:'environment',width:{ideal:1280},height:{ideal:720}}});
    if(!video.isConnected){stream.getTracks().forEach(t=>t.stop());return}
    camera=stream;video.srcObject=stream;await video.play();info.textContent='Pon el código de barras dentro del recuadro, a un palmo.';
  }catch{if(info.isConnected){info.textContent='No puedo usar la cámara. Haz una foto del código o escribe el ISBN.';$('.viewfinder').hidden=true}return}
  const c=document.createElement('canvas'),x=c.getContext('2d',{willReadFrequently:true});
  while(video.isConnected&&camera){
    if(video.videoWidth){const w=video.videoWidth,h=video.videoHeight,cw=w*.86,ch=Math.min(h*.7,cw*.75);c.width=800;c.height=Math.round(800*ch/cw);x.drawImage(video,(w-cw)/2,(h-ch)/2,cw,ch,0,0,c.width,c.height);const code=Barcode.decode(x.getImageData(0,0,c.width,c.height));
      if(code){if(Barcode.isIsbn(code)){navigator.vibrate?.(40);await foundIsbn(code);return}info.textContent='Ese código no es de un libro. Busca el que empieza por 978.'}}
    await new Promise(r=>setTimeout(r,110))}
  stopCamera()}
async function scanPhoto(file){
  const info=$('#scaninfo');try{const i=await createImageBitmap(file);for(const size of [1000,1600,700]){const k=Math.min(1,size/Math.max(i.width,i.height)),c=document.createElement('canvas');c.width=Math.round(i.width*k);c.height=Math.round(i.height*k);const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0,c.width,c.height);const code=Barcode.decode(x.getImageData(0,0,c.width,c.height));if(code&&Barcode.isIsbn(code))return foundIsbn(code)}}catch{/* Se avisa abajo. */}
  if(info?.isConnected)info.textContent='No leo el código en esa foto. Acércate más o escribe el ISBN.'}
async function foundIsbn(isbn){
  stopCamera();const had=s.books.find(b=>b.isbn===isbn);if(had){sheetBook(had.id);coverInfo('Este libro ya estaba en tu estantería.');return}
  const info=$('#scaninfo');if(info)info.textContent=`Buscando el libro ${isbn}…`;const book={isbn,...(scanKeep||{})};
  try{
    const r=await fetch(`https://openlibrary.org/api/books?format=json&jscmd=data&bibkeys=ISBN:${isbn}`,{credentials:'omit',referrerPolicy:'no-referrer'});if(!r.ok)throw Error();
    const j=(await r.json())['ISBN:'+isbn];
    if(j?.title){const t=String(j.title);book.title=(t===t.toUpperCase()?t[0]+t.slice(1).toLowerCase():t).slice(0,200);book.author=(j.authors||[]).map(a=>a.name).join(', ').slice(0,160);book.info='Libro encontrado. Comprueba los datos y guarda.';
      try{const p=await fetch(`https://covers.openlibrary.org/b/isbn/${isbn}-M.jpg?default=false`,{credentials:'omit',referrerPolicy:'no-referrer'});if(p.ok&&(lastCipher||'').length<=2_300_000)book.cover=await shrinkCover(await p.blob())}catch{/* Sin portada: se puede hacer una foto. */}
      if(!book.cover)book.info='Libro encontrado, pero sin portada. Puedes hacerle una foto.'}
    else book.info='Open Library no tiene este libro. Escribe el título y haz una foto de la portada.';
  }catch{book.info='No hay conexión con Open Library. Escribe el título; el ISBN ya queda guardado.'}
  if($('#sheet').open)sheetBook(null,null,book)}
function moneyFacts(t){
  const l=s.logs.filter(x=>x.type==='saving'),y=t.slice(0,4),next=String(Number(y)+1),goalYear=targetsFor(y).saving?y:targetsFor(next).saving?next:null,months=Array.from({length:12},(_,i)=>{const d=new Date(Number(y),Number(t.slice(5,7))-1-11+i,1),k=Training.localDay(d).slice(0,7);return {k,date:k+'-01',value:l.filter(x=>x.date.startsWith(k)&&x.date<=t).reduce((a,x)=>a+x.value,0)}});
  const goal=goalYear&&targetsFor(goalYear).saving,done=goal?total('saving',goalYear):0,left=goalYear===y?13-Number(t.slice(5,7)):12;
  return {l,balance:(s.savingStart||0)+l.filter(x=>x.date<=t).reduce((a,x)=>a+x.value,0),months,goalYear,goal,done,left,need:goal?Math.max(0,goal-done)/left:0}}
function growMoney(){
  const t=day(),m=moneyFacts(t),any=m.l.length,recent=m.months.slice(-4,-1).filter(x=>x.value),avg=recent.length?recent.reduce((a,x)=>a+x.value,0)/recent.length:0,sim=simMonthly??Math.ceil((m.need||avg||0)/25)*25,top=Math.max(1000,Math.ceil(Math.max(m.need,avg,simMonthly||0)*2/500)*500),tip=x=>`${new Date(x.date+'T12:00:00').toLocaleDateString('es-ES',{month:'long',year:'numeric'})}: ${euro(x.value)}`;
  return `<p class="big">${euro(m.balance)}</p><p class="soft">Ahorro total${s.savingStart?`, con ${euro(s.savingStart)} de partida`:''}. <button class="plain inlinebtn" data-act="moneyStart">${s.savingStart?'Cambiar saldo inicial':'Indicar lo que ya tenías'}</button></p>
  ${m.goal?`<section class="block"><div class="sheetlist">${rumbo('saving',m.goalYear)}</div>${m.done<m.goal&&m.goalYear!==t.slice(0,4)?`<p style="margin-top:12px">Para llegar, aparta <b>${euro(Math.ceil(m.need))}</b> cada mes de ${m.goalYear}.</p>`:''}</section>`:'<div class="note"><p>Pon una meta anual de ahorro en Objetivos y verás cuánto apartar cada mes.</p></div>'}
  ${any?Charts.card('Mes a mes','Últimos doce meses, aportaciones menos retiradas.',tip(m.months.at(-1)),Charts.columns({label:'Ahorro neto por mes',format:x=>x>=1000?fmt(x/1000)+' k':fmt(x,0),every:2,ref:m.goal&&m.goalYear===t.slice(0,4)?m.goal/12:0,data:m.months.map((x,i)=>({label:new Date(x.date+'T12:00:00').toLocaleDateString('es-ES',{month:'narrow'}),parts:[[i===11?'s1':'s1 past',Math.max(0,x.value)]],tip:tip(x)}))}),[['Mes','Neto'],m.months.slice().reverse().map(x=>[x.k,euro(x.value)])]):''}
  <section class="chart"><h3>¿Y si apartas…?</h3>${slider('simmonth','Al mes',Math.min(top,Math.max(0,Math.round(sim/25)*25)),0,top,25,euro(Math.round(sim/25)*25))}<p id="simtext" style="margin-top:12px" aria-live="polite">${simText(m,Math.round(sim/25)*25)}</p><p class="soft" style="margin-top:6px">Sin contar intereses ni inflación.</p></section>
  ${any?`<section class="block"><h2 class="head">Movimientos</h2><ul class="list">${m.l.slice().sort((a,b)=>b.date.localeCompare(a.date)).slice(0,30).map(x=>`<li class="line"><span class="grow">${esc(x.note||(x.value<0?'Retirada':'Aportación'))}<br><span class="soft">${showDate(x.date)}</span></span><span class="num">${x.value>0?'+':''}${euro(x.value)}</span>${discard('logs',x.id,'movimiento')}</li>`).join('')}</ul></section>`:''}`}
function simText(m,x){if(!(x>0))return 'Desliza y verás adónde te lleva.';const y=euro(m.balance+x*12);if(!m.goal)return `En un año tendrías ${y}.`;const n=Math.ceil((m.goal-m.done)/x);return n<=0?'Ya has llegado a tu meta.':`Con ${euro(x)} al mes llegarías a la meta de ${m.goalYear} en ${plural(n,'mes','meses')}${n>m.left?`: ${plural(n-m.left,'mes','meses')} tarde`:n<m.left?`, ${plural(m.left-n,'mes','meses')} antes`:', justo a tiempo'}. En un año tendrías ${y} en total.`}
function sheetMoney(){openSheet('Apuntar ahorro',`<form id="moneyform"><div class="chips" style="margin-top:0"><label><input type="radio" name="kind" value="in" checked><span>He ahorrado</span></label><label><input type="radio" name="kind" value="out"><span>He retirado</span></label></div><div class="two"><div><label for="mvalue">Cantidad (€)</label><input id="mvalue" name="value" inputmode="decimal" autocomplete="off" required></div><div><label for="mday">Fecha</label><input id="mday" name="date" type="date" max="${day()}" value="${day()}" required></div></div><label for="mnote">Concepto (opcional)</label><input id="mnote" name="note" maxlength="80" placeholder="Nómina, paga extra, viaje…">${errorLine}<button class="primary">Guardar</button></form>`)}
function sheetMoneyStart(){openSheet('Lo que ya tenías',`<form id="moneystart"><label for="mstart" style="margin-top:0">Saldo inicial (€)</label><input id="mstart" name="start" inputmode="decimal" autocomplete="off" value="${s.savingStart?String(s.savingStart).replace('.',','):''}"><p class="soft" style="margin-top:10px">Se suma a tu ahorro total, pero no cuenta para la meta del año.</p>${errorLine}<button class="primary">Guardar</button></form>`)}

const dayNumber=()=>Math.floor(Date.parse(day()+'T00:00:00Z')/86400000);
function growTip(k){
  const en=k==='ingles',list=en?ENGLISH:SPEAKING,i=(dayNumber()*7+tipStep[k])%list.length,[title,text,...x]=list[i],topic=TOPICS[(dayNumber()+tipStep.hablar)%TOPICS.length];
  return `<article class="tip"><p class="soft">${tipStep[k]?'Otro consejo':'Consejo de hoy'}</p><h2>${esc(title)}</h2><p>${esc(text)}</p>${en?`<blockquote lang="en"><p>${esc(x[0])}</p><footer lang="es">${esc(x[1])}</footer>${'speechSynthesis' in window?`<button data-act="say" data-text="${esc(x[0])}">Escuchar</button>`:''}</blockquote>`:''}<div class="try"><h3>Pruébalo hoy</h3><p>${esc(en?x[2]:x[0])}</p></div><button class="primary" data-act="tip" data-id="${k}">Otro consejo</button></article>`+
  (en?'':`<section class="chart talk"><h3>Un minuto sin parar</h3><p class="soft">Tema: ${esc(topic)}.</p><p class="big" id="clock" role="timer">1:00</p><button data-act="talk">Empezar</button></section>`)+
  `<details class="more"><summary>Ver los ${list.length} consejos</summary><ul class="list">${list.map((v,n)=>`<li><button class="line" data-act="tipAt" data-id="${k}" data-n="${n}"><span class="grow">${esc(v[0])}</span></button></li>`).join('')}</ul></details>`}
function talk(b){
  clearInterval(talkTimer);const c=$('#clock');if(b.textContent==='Parar'){b.textContent='Empezar';c.textContent='1:00';return}
  let n=60;const end=Date.now()+60000;b.textContent='Parar';talkTimer=setInterval(()=>{if(!c.isConnected){clearInterval(talkTimer);return}n=Math.max(0,Math.ceil((end-Date.now())/1000));c.textContent=n?`0:${String(n).padStart(2,'0')}`:'Bien hecho';if(!n){clearInterval(talkTimer);b.textContent='Empezar'}},250)}
function say(text){speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text),v=speechSynthesis.getVoices().filter(v=>v.lang.startsWith('en'));u.lang='en-GB';u.voice=v.find(x=>x.lang==='en-GB')||v[0]||null;u.rate=.9;speechSynthesis.speak(u)}
