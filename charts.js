'use strict';
// Gráficas en SVG, sin librerías. Cada una lleva título, lectura al tocar y tabla con los mismos datos.
const Charts=(()=>{
  const DAY=86400000,n=x=>Math.round(x*10)/10,e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let inset=0;const width=()=>typeof innerWidth==='undefined'?314:Math.max(210,Math.min(innerWidth/Look.zoom(),640)-76-inset);
  /** Dibuja más estrecho, para que en el carrusel asome la tarjeta siguiente. */
  const narrow=f=>{inset=26;try{return f()}finally{inset=0}};
  const at=d=>Date.parse(d+'T00:00:00Z')/DAY,short=d=>new Date(d+'T12:00:00').toLocaleDateString('es-ES',{day:'numeric',month:'short'});
  const STEPS=[1,2,2.5,5,10],TIME=[1,2,5,10,15,20,30,60,120,300,600,900,1800,3600];
  /** Entre tres y cinco marcas redondas que cubren el intervalo. */
  function ticks(min,max,time=false){
    if(!(max>min)){max=min+1}const raw=(max-min)/3;let step;
    if(time)step=TIME.find(s=>s>=raw)||Math.ceil(raw/3600)*3600;else{const p=10**Math.floor(Math.log10(raw));step=STEPS.find(s=>s*p>=raw)*p}
    const out=[];for(let v=Math.floor(min/step+1e-9)*step;;v+=step){out.push(Math.round(v*1e6)/1e6);if(v>=max-1e-9)break}return out;
  }
  const card=(title,sub,tip,body,table,legend='')=>`<section class="chart"><h3>${title}</h3>${sub?`<p class="soft">${sub}</p>`:''}${legend}${body?`<p class="readout" aria-live="polite">${tip}</p>${body}`:''}${table?`<details><summary>Ver datos</summary><div class="scroll"><table><thead><tr>${table[0].map(h=>`<th scope="col">${e(h)}</th>`).join('')}</tr></thead><tbody>${table[1].map(r=>`<tr>${r.map(c=>`<td>${e(c)}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`:''}</section>`;
  const legend=list=>`<ul class="legend">${list.map(([c,l])=>`<li><i class="${c}"></i>${e(l)}</li>`).join('')}</ul>`;
  const grid=(ts,y,W,L,f)=>ts.map(t=>`<line class="grid" x1="${L}" x2="${W}" y1="${n(y(t))}" y2="${n(y(t))}"/><text class="tick" x="${L-6}" y="${n(y(t)+4)}" text-anchor="end">${e(f(t))}</text>`).join('');
  /** Zonas de toque: cada punto ocupa hasta la mitad de la distancia al siguiente. */
  const hits=(marks,W,H,L)=>marks.map((m,i)=>{const a=i?(marks[i-1].x+m.x)/2:L,b=i<marks.length-1?(marks[i+1].x+m.x)/2:W;return `<rect class="hit" x="${n(a)}" y="0" width="${n(Math.max(.5,b-a))}" height="${H}" data-x="${n(m.x)}" data-tip="${e(m.tip)}"/>`}).join('');
  const frame=(W,H,label,inside,marks,L)=>`<svg class="plot" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" tabindex="0" aria-label="${e(label)}">${inside}<line class="cross" y1="0" y2="${H-20}" x1="-9" x2="-9"/>${hits(marks,W,H,L)}</svg>`;

  /** Líneas y puntos en el tiempo. series: [{color,points:[[fecha,valor]],dots,line}]. */
  function time({series,format=String,label,tip,time:isTime=false,flip=false,goal,band,zero=false,cap=Infinity,H=190}){
    const all=series.flatMap(s=>s.points);if(!all.length)return '';
    const W=width(),L=isTime?44:38,R=10,vals=[...all.map(p=>p[1]),...(goal?goal.map(p=>p[1]):[]),...(band||[])];let lo=Math.min(...vals),hi=Math.max(...vals);if(zero)lo=0;else{const pad=(hi-lo||Math.abs(hi)*.1||1)*.08;lo-=pad;hi+=pad}
    const ts=ticks(lo,hi,isTime),y0=ts[0],y1=Math.max(Math.min(ts.at(-1),cap),Math.max(...vals)),days=all.map(p=>at(p[0])).concat(goal?goal.map(p=>at(p[0])):[]),x0=Math.min(...days),x1=Math.max(...days);
    const x=d=>L+4+(W-R-L-4)*(x1>x0?(at(d)-x0)/(x1-x0):.5),y=v=>{const k=(v-y0)/(y1-y0);return 10+(H-34)*(flip?k:1-k)};
    const path=pts=>pts.map((p,i)=>`${i?'L':'M'}${n(x(p[0]))} ${n(y(p[1]))}`).join('');
    const span=x1-x0,marksX=[0,.5,1].map(k=>new Date((x0+span*k)*DAY).toISOString().slice(0,10)),ends=[...new Set(marksX)];
    const inside=(band?`<rect class="band" x="${L}" width="${W-L}" y="${n(Math.min(y(band[0]),y(band[1])))}" height="${n(Math.abs(y(band[0])-y(band[1])))}"/>`:'')+grid(ts.filter(t=>t<=y1),y,W,L,format)+
      (goal?`<path class="goal" d="${path(goal)}"/>`:'')+
      series.map(s=>(s.line===false?'':`<path class="line ${s.color}" d="${path(s.points)}"/>`)+(s.dots?s.points.map(p=>`<circle class="dot ${s.color}" cx="${n(x(p[0]))}" cy="${n(y(p[1]))}" r="${s.r?n(s.r(p)):4}"/>`).join(''):s.points.length?`<circle class="dot ${s.color}" cx="${n(x(s.points.at(-1)[0]))}" cy="${n(y(s.points.at(-1)[1]))}" r="4.5"/>`:'')).join('')+
      ends.map((d,i)=>`<text class="tick" x="${n(x(d))}" y="${H-4}" text-anchor="${ends.length===1?'middle':i===0?'start':i===ends.length-1?'end':'middle'}">${short(d)}</text>`).join('');
    const seen=new Map();for(const s of series)for(const p of s.points)if(!s.quiet)seen.set(p[0],x(p[0]));
    return frame(W,H,label,inside,[...seen].sort((a,b)=>a[1]-b[1]).map(([d,px])=>({x:px,tip:tip(d)})),L);
  }
  /** Columnas, apiladas si hay varias partes. data: [{label,parts:[[color,valor]],tip}]. */
  function columns({data,label,format=String,every=1,H=180,ref}){
    if(!data.length)return '';const W=width(),L=40,sums=data.map(d=>d.parts.reduce((a,p)=>a+p[1],0)),ts=ticks(0,Math.max(...sums,ref||0)||1),y=v=>10+(H-34)*(1-v/ts.at(-1)),slot=(W-L-4)/data.length,bw=Math.min(24,Math.max(3,slot-(slot>8?4:2)));
    let inside=grid(ts,y,W,L,format);const marks=[];
    data.forEach((d,i)=>{const cx=L+4+slot*(i+.5);let base=0;const parts=d.parts.filter(p=>p[1]>0);parts.forEach(([c,v],k)=>{const top=y(base+v),h=Math.max(1,y(base)-top-(k?2:0)),last=k===parts.length-1,r=last?Math.min(4,bw/2,h):0,x=cx-bw/2;inside+=`<path class="bar ${c}" d="M${n(x)} ${n(top+h)}V${n(top+r)}q0 ${-n(r)} ${n(r)} ${-n(r)}h${n(bw-2*r)}q${n(r)} 0 ${n(r)} ${n(r)}V${n(top+h)}z"/>`;base+=v});
      if(i%every===0)inside+=`<text class="tick" x="${n(cx)}" y="${H-4}" text-anchor="middle">${e(d.label)}</text>`;marks.push({x:cx,tip:d.tip})});
    if(ref)inside+=`<path class="goal" d="M${L} ${n(y(ref))}H${W}"/>`;
    return frame(W,H,label,inside,marks,L);
  }
  /** Puntos con dos medias: por debajo y por encima de un corte. points: [[x,y,texto]]. */
  function scatter({points,split,xf,yf,label,H=200}){
    const W=width(),L=46,R=10,xs=points.map(p=>p[0]),ys=points.map(p=>p[1]),a=Math.min(...xs),b=Math.max(...xs),pad=(b-a||1)*.05,lim=Math.max(...ys.map(Math.abs),1),ts=ticks(-lim,lim),y0=ts[0],y1=ts.at(-1),x=v=>L+4+(W-R-L-4)*(v-a+pad)/(b-a+2*pad),y=v=>10+(H-34)*(1-(v-y0)/(y1-y0));
    const l=points.slice().sort((p,q)=>p[0]-q[0]),mid=split&&x(split[0]);
    const inside=grid(ts,y,W,L,yf)+l.map(p=>`<circle class="dot s1" cx="${n(x(p[0]))}" cy="${n(y(p[1]))}" r="4.5"/>`).join('')+(split?`<path class="line s2" d="M${L+4} ${n(y(split[1]))}H${n(mid)}"/><path class="line s2" d="M${n(mid)} ${n(y(split[2]))}H${W-R}"/>`:'')+[[a,'start'],[(a+b)/2,'middle'],[b,'end']].map(([v,k])=>`<text class="tick" x="${n(x(v))}" y="${H-4}" text-anchor="${k}">${e(xf(v))}</text>`).join('');
    return frame(W,H,label,inside,l.map(p=>({x:x(p[0]),tip:p[2]})),L);
  }
  /** Calendario: una columna por semana, de lunes a domingo, con cuatro intensidades. */
  function calendar({days,label}){
    const W=width(),cols=Math.ceil(days.length/7),L=16,step=Math.min(26,(W-L)/cols),c=step-3,H=Math.round(step*7+22),max=Math.max(...days.filter(d=>d.value>0).map(d=>d.value),1);let out='';
    ['L','M','X','J','V','S','D'].forEach((l,i)=>{if(i%2===0)out+=`<text class="tick" x="0" y="${n(18+step*i+c*.75)}">${l}</text>`});
    let month='',lastX=-99;days.forEach((d,i)=>{const col=Math.floor(i/7),row=i%7,x=L+col*step;if(row===0&&d.date.slice(0,7)!==month){month=d.date.slice(0,7);if(x-lastX>28){out+=`<text class="tick" x="${n(x)}" y="11">${new Date(d.date+'T12:00:00').toLocaleDateString('es-ES',{month:'short'})}</text>`;lastX=x}}
      if(!d.future)out+=`<rect class="cell q${d.value>0?Math.min(4,Math.ceil(d.value/max*4)):0}" x="${n(x)}" y="${n(18+row*step)}" width="${n(c)}" height="${n(c)}" rx="${n(Math.min(5,c/4))}" data-tip="${e(d.tip)}"/>`});
    return `<svg class="plot calendar" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img" tabindex="0" aria-label="${e(label)}">${out}</svg>`;
  }
  /** Barras horizontales con el valor escrito al lado. */
  const bars=(rows,max=Math.max(...rows.map(r=>r[1]),1))=>`<ul class="hbars">${rows.map(([l,v,text,c='s1'])=>`<li><span>${e(l)}</span><b class="num">${e(text)}</b><i><u class="${c}" style="width:${n(Math.max(1,v/max*100))}%"></u></i></li>`).join('')}</ul>`;
  /** Anillo para un porcentaje. */
  function ring(value,text,caption){const r=46,len=2*Math.PI*r,v=Math.max(0,Math.min(100,value));return `<div class="ring"><svg viewBox="0 0 110 110" width="118" height="118" role="img" aria-label="${e(caption)}: ${e(text)}"><circle cx="55" cy="55" r="${r}"/><circle class="on" cx="55" cy="55" r="${r}" stroke-dasharray="${n(len*v/100)} ${n(len)}" transform="rotate(-90 55 55)"/><text x="55" y="63" text-anchor="middle">${e(text)}</text></svg></div>`}

  if(typeof document!=='undefined'){
    const show=hit=>{const svg=hit.closest('svg'),out=svg.closest('.chart')?.querySelector('.readout');if(out)out.textContent=hit.dataset.tip;svg.querySelectorAll('.picked').forEach(x=>x.classList.remove('picked'));hit.classList.add('picked');const c=svg.querySelector('.cross');if(c&&hit.dataset.x){c.setAttribute('x1',hit.dataset.x);c.setAttribute('x2',hit.dataset.x)}};
    const find=ev=>{const el=document.elementFromPoint(ev.clientX,ev.clientY);return el?.closest?.('.plot [data-tip]')};
    for(const type of ['pointerdown','pointermove'])document.addEventListener(type,ev=>{if(!ev.target.closest?.('.plot'))return;const h=find(ev);if(h)show(h)},{passive:true});
    document.addEventListener('keydown',ev=>{const svg=ev.target.closest?.('.plot'),d={ArrowRight:1,ArrowLeft:-1}[ev.key];if(!svg||!d)return;ev.preventDefault();const l=[...svg.querySelectorAll('[data-tip]')],i=l.findIndex(x=>x.classList.contains('picked'));show(l[i<0?l.length-1:Math.max(0,Math.min(l.length-1,i+d))])});
  }
  return {narrow,ticks,card,legend,time,columns,scatter,calendar,bars,ring,short,width};
})();
if(typeof module!=='undefined')module.exports=Charts;
