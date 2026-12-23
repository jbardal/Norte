'use strict';
// Aspecto: letra, tamaño y tema. No es información personal, así que se guarda aparte y también vale para la pantalla de acceso.
const Look=(()=>{
  const BACK={objetivos:['#F7F3EA','#1C170E'],crecer:['#EEF4EF','#0D1B15'],diario:['#F4F0F6','#181221']},KEY='norte.look',FONTS=[['mixta','Mixta','Títulos clásicos, texto moderno'],['clasica','Clásica','Todo con aire de libro'],['moderna','Moderna','La letra de tu móvil']],THEMES=[['auto','Automático'],['light','Claro'],['dark','Oscuro']];
  let v={font:'mixta',theme:'auto',size:100,dawn:true};
  try{const x=JSON.parse(localStorage.getItem(KEY));if(x&&typeof x==='object')v={font:FONTS.some(f=>f[0]===x.font)?x.font:'mixta',theme:THEMES.some(t=>t[0]===x.theme)?x.theme:'auto',size:x.size>=90&&x.size<=120?Number(x.size):100,dawn:x.dawn!==false}}catch{/* Se usan los valores normales. */}
  const zoom=()=>v.size/100*(v.font==='clasica'?1.06:1);
  function apply(){
    const r=document.documentElement;r.dataset.font=v.font;if(v.theme==='auto')delete r.dataset.theme;else r.dataset.theme=v.theme;r.style.setProperty('--zoom',zoom());
    document.querySelectorAll('meta[name=theme-color]').forEach(m=>{const dark=/dark/.test(m.media);m.content=(v.theme==='auto'?dark:v.theme==='dark')?(BACK[r.dataset.area]||[,'#0B1C2C'])[1]:(BACK[r.dataset.area]||['#E9F0F4'])[0]})}
  /** Cada sección tiene su color. */
  function area(a){const d=document.documentElement;if((d.dataset.area||'')===a)return;if(a)d.dataset.area=a;else delete d.dataset.area;apply()}
  function set(k,x){v={...v,[k]:x};apply();try{localStorage.setItem(KEY,JSON.stringify(v))}catch{/* Durará hasta cerrar. */}}
  apply();return {FONTS,THEMES,set,area,zoom,get value(){return v}};
})();
