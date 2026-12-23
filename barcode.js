'use strict';
// Lector de códigos EAN-13 (ISBN) sin librerías: analiza líneas de la imagen y nada sale del dispositivo.
const Barcode=(()=>{
  const L=['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'],FIRST=['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
  const runs=s=>{const o=[];let n=1;for(let i=1;i<=s.length;i++)if(s[i]===s[i-1])n++;else{o.push(n);n=1}return o},A=L.map(runs),G=A.map(r=>r.slice().reverse());
  const valid=c=>/^\d{13}$/.test(c)&&[...c].reduce((a,d,i)=>a+d*(i%2?3:1),0)%10===0;
  /** Bordes de una línea con precisión menor que un píxel: así aguanta algo de desenfoque. */
  function edges(v){
    const n=v.length,w=Math.max(12,n>>4),out=[];let sum=0;const pre=new Float64Array(n+1);for(let i=0;i<n;i++)pre[i+1]=sum+=v[i];
    let lo=255,hi=0;for(const x of v){if(x<lo)lo=x;if(x>hi)hi=x}if(hi-lo<40)return out;
    const mid=i=>{const a=Math.max(0,i-w),b=Math.min(n,i+w+1);return ((pre[b]-pre[a])/(b-a)+(lo+hi)/2)/2};
    let dark=v[0]<mid(0),last=v[0]-mid(0);
    for(let i=1;i<n;i++){const d=v[i]-mid(i),now=d<0;if(now!==dark){out.push({at:i-1+last/(last-d),dark:now});dark=now}last=d}
    return out;
  }
  function digit(r,sets){
    const w=r[0]+r[1]+r[2]+r[3];let best=null,second=1e9;
    for(const [k,set] of sets)for(let d=0;d<10;d++){let e=0;for(let i=0;i<4;i++){const x=r[i]/w*7-set[d][i];e+=x*x}if(!best||e<best.e){second=best?best.e:1e9;best={e,d,k}}else if(e<second)second=e}
    return best.e<1.1&&second-best.e>.08?best:null;
  }
  function line(v){
    const e=edges(v);
    for(let s=0;s+59<e.length;s++){
      if(!e[s].dark)continue;const W=e[s+59].at-e[s].at,m=W/95;if(m<.9)continue;
      const r=Array.from({length:59},(_,i)=>e[s+i+1].at-e[s+i].at),near=(i,k=1)=>Math.abs(r[i]/m-k)<.75;
      if(![0,1,2,27,28,29,30,31,56,57,58].every(i=>near(i)))continue;
      const quiet=s?e[s].at-e[s-1].at:e[s].at;if(quiet<m*3)continue;
      let par='',code='',ok=true;
      for(let i=0;i<6&&ok;i++){const d=digit(r.slice(3+i*4,7+i*4),[['L',A],['G',G]]);if(d){par+=d.k;code+=d.d}else ok=false}
      for(let i=0;i<6&&ok;i++){const d=digit(r.slice(32+i*4,36+i*4),[['R',A]]);if(d)code+=d.d;else ok=false}
      if(!ok)continue;const f=FIRST.indexOf(par);if(f>=0&&valid(f+code))return f+code;
    }
    return null;
  }
  /** Prueba líneas horizontales y verticales, en los dos sentidos. Exige que coincidan dos lecturas. */
  function decode({data,width,height},need=2){
    const g=(x,y)=>{const i=(y*width+x)*4;return data[i]*.3+data[i+1]*.59+data[i+2]*.11},seen=new Map(),N=28;
    const take=v=>{const c=line(v)||line(v.slice().reverse());if(!c)return null;const n=(seen.get(c)||0)+1;seen.set(c,n);return n>=need?c:null};
    for(let k=0;k<N;k++){
      const off=(k%2?1:-1)*Math.ceil(k/2)/N,y=Math.round(height*(.5+off*.9)),x=Math.round(width*(.5+off*.9));
      let v=new Float32Array(width);for(let i=0;i<width;i++)v[i]=(g(i,Math.max(0,y-1))+g(i,y)+g(i,Math.min(height-1,y+1)))/3;let c=take(v);if(c)return c;
      v=new Float32Array(height);for(let i=0;i<height;i++)v[i]=(g(Math.max(0,x-1),i)+g(x,i)+g(Math.min(width-1,x+1),i))/3;c=take(v);if(c)return c;
    }
    return null;
  }
  const isIsbn=c=>valid(c)&&/^97[89]/.test(c);
  /** ISBN escrito a mano: acepta guiones y el formato antiguo de diez cifras. */
  function clean(t){
    const c=t.replace(/[\s-]/g,'').toUpperCase();if(isIsbn(c))return c;
    if(/^\d{9}[\dX]$/.test(c)&&[...c].reduce((a,d,i)=>a+(d==='X'?10:Number(d))*(10-i),0)%11===0){const b='978'+c.slice(0,9),s=[...b].reduce((a,d,i)=>a+d*(i%2?3:1),0);return b+(10-s%10)%10}
    return null}
  return {decode,isIsbn,clean,L,FIRST};
})();
if(typeof module!=='undefined')module.exports=Barcode;
