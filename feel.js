'use strict';
// Tacto: lo que se mueve, cómo y cuándo. Nada de esto guarda datos ni retrasa una acción.
const still=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
const EASE='cubic-bezier(.2,.8,.2,1)';
const Feel=(()=>{
  const seen=new Map();let ring=null;
  /** El fondo de la opción activa viaja desde la anterior en lugar de aparecer. */
  function thumbs(root=document){
    for(const box of root.querySelectorAll('.seg,nav')){
      const l=[...box.querySelectorAll(':scope>button')],i=l.findIndex(b=>b.getAttribute('aria-pressed')==='true'||b.hasAttribute('aria-current'));box.querySelector(':scope>.thumb')?.remove();if(i<0)continue;
      const t=document.createElement('span'),key=box.tagName==='NAV'?'nav':(l[0].dataset.act||'')+(l[0].dataset.k||'')+l.length,was=seen.get(key);l.forEach((b,n)=>b.style.gridColumn=n+1);t.className='thumb';t.style.gridColumn=i+1;box.prepend(t);seen.set(key,i);
      if(was!==undefined&&was!==i&&l[was]&&!still())t.animate([{transform:`translateX(${l[was].offsetLeft-l[i].offsetLeft}px)`,width:l[was].offsetWidth+'px'},{transform:'none',width:l[i].offsetWidth+'px'}],{duration:320,easing:EASE});
      const over=l[i].offsetLeft+l[i].offsetWidth-box.scrollLeft-box.clientWidth;if(over>0)box.scrollLeft+=over+8}
  }
  /** El aro del día avanza desde donde estaba. */
  function compassTurn(){
    const c=document.querySelector('.compass');if(!c)return;const p=Number(c.dataset.p),f=c.querySelector('.fill'),C=2*Math.PI*46;
    if(ring!==null&&ring!==p&&!still()){f?.animate([{strokeDasharray:`${C*ring} ${C}`},{strokeDasharray:`${C*p} ${C}`}],{duration:620,easing:EASE});if(p===1)c.classList.add('full')}ring=p}
  function arrive(view){if(still())return;[...view.children].filter(x=>!x.matches('.banner,.dayhead')).slice(0,6).forEach((x,i)=>x.animate([{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:340,delay:i*26,easing:EASE,fill:'backwards'}))}
  /** Al cerrar, una copia inerte de la hoja baja; la de verdad ya no existe. */
  function leave(d){
    if(still()||!unlocked||locking)return;const r=d.getBoundingClientRect(),z=Number(getComputedStyle(document.documentElement).getPropertyValue('--zoom'))||1,g=document.createElement('div'),y=d.scrollTop;
    g.className='ghost';g.inert=true;g.setAttribute('aria-hidden','true');for(const n of d.childNodes)g.append(n.cloneNode(true));
    g.querySelectorAll('#toast,script').forEach(x=>x.remove());g.querySelectorAll('*').forEach(x=>{for(const a of ['id','for','name','href'])x.removeAttribute(a);for(const k in x.dataset)delete x.dataset[k]});
    Object.assign(g.style,{left:r.left/z+'px',top:r.top/z+'px',width:r.width/z+'px',height:r.height/z+'px'});document.body.append(g);g.scrollTop=y;setTimeout(()=>g.remove(),800);
    const wide=innerWidth>=700;g.animate(wide?[{opacity:1},{opacity:0,transform:'scale(.97)'}]:[{transform:'none'},{transform:`translateY(${r.height/z+40}px)`}],{duration:wide?160:260,easing:wide?'ease-out':'cubic-bezier(.4,0,.9,.6)'}).finished.catch(()=>{}).finally(()=>g.remove())}
  const clear=()=>{document.querySelectorAll('.ghost').forEach(g=>g.remove());ring=null;seen.clear()};
  // Arrastrar la hoja hacia abajo para cerrarla
  let drag=null;
  function bind(sheet){
    sheet.addEventListener('pointerdown',e=>{if(innerWidth>=700||e.button||!e.target.closest('.grab')||e.target.closest('button'))return;drag={id:e.pointerId,y:e.clientY,at:e.timeStamp,dy:0};sheet.setPointerCapture(e.pointerId)});
    sheet.addEventListener('pointermove',e=>{if(drag?.id!==e.pointerId)return;const dy=e.clientY-drag.y;drag.dy=dy;sheet.style.transform=`translateY(${dy>0?dy:dy/8}px)`});
    const end=e=>{if(drag?.id!==e.pointerId)return;const {dy,at}=drag,fast=dy/(e.timeStamp-at+1)>.55&&dy>30;drag=null;if(e.type==='pointerup'&&(dy>120||fast)){closeSheet();return}
      const from=sheet.style.transform;sheet.style.transform='';if(from&&!still())sheet.animate([{transform:from},{transform:'none'}],{duration:360,easing:EASE})};
    sheet.addEventListener('pointerup',end);sheet.addEventListener('pointercancel',end)}
  /** Marca el campo culpable, lo enfoca y explica qué pasa junto al botón. */
  function fail(form,err){
    const p=form.querySelector('.error');if(!p){toast(err.message);return}p.textContent=err.message;p.classList.remove('bad');void p.offsetWidth;p.classList.add('bad');
    const x=err.field&&form.elements[err.field];if(x?.setAttribute){x.setAttribute('aria-invalid','true');x.focus()}}
  function calm(form){form.querySelectorAll('[aria-invalid]').forEach(x=>x.removeAttribute('aria-invalid'));const p=form.querySelector('.error');if(p){p.textContent='';p.classList.remove('bad')}}
  /** Rueda de espera solo si la tarea se nota: por debajo de 180 ms sería un parpadeo. */
  async function wait(button,job){let on;const t=setTimeout(()=>{on=true;button?.classList.add('wait');button?.setAttribute('aria-busy','true')},180);if(button)button.disabled=true;
    try{return await job()}finally{clearTimeout(t);if(button){button.disabled=false;if(on){button.classList.remove('wait');button.removeAttribute('aria-busy')}}}}
  document.addEventListener('input',e=>{const x=e.target;if(x.getAttribute?.('aria-invalid'))x.removeAttribute('aria-invalid')});
  return {thumbs,compassTurn,arrive,leave,clear,bind,fail,calm,wait};
})();
const REFRESH='<path d="M20 12a8 8 0 1 1-2.400-5.700L20 8.500"/><path d="M20 4v4.500h-4.500"/>';
/** Estado vacío: qué es esto, para qué sirve y un primer paso. */
const empty=(icon,title,text,actions='')=>`<div class="empty"><i aria-hidden="true">${icon}</i><h3>${title}</h3><p class="soft">${text}</p>${actions?`<div class="actions">${actions}</div>`:''}</div>`;
