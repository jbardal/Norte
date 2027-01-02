const CACHE='norte-static-v23.0';
const CORE=['./','./index.html','./app.css','./look.js','./vault.js','./quotes.js','./fonts/alegreya.woff','./fonts/alegreya-italica.woff','./storage.js','./training.js','./session.js','./coros.js','./daily.js','./charts.js','./insights.js','./tips.js','./plan.js','./racebook.js','./review.js','./calendar.js','./feel.js','./metas.js','./grow.js','./barcode.js','./views.js','./app.js','./gate.js','./manifest.json','./icon.svg','./icon-192.png','./icon-512.png','./apple-touch-icon.png'];
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(CORE.map(p=>new Request(p,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE&&(k.startsWith('norte-static-')||k.startsWith('norte-v'))).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const scope=new URL(self.registration.scope),u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return;
  if(e.request.mode==='navigate'){e.respondWith(caches.open(CACHE).then(c=>c.match('./index.html')).then(r=>r||fetch(e.request)));return}
  // Las fotos se guardan al verlas por primera vez, para no descargar todas en la instalación.
  if(/\/(photos\/\d\d\.jpg|fonts\/[a-z-]+\.woff)$/.test(u.pathname)){e.respondWith(caches.open(CACHE).then(async c=>{const old=await c.match(e.request);if(old)return old;const r=await fetch(e.request);if(r.ok)await c.put(e.request,r.clone()).catch(()=>{});return r}));return}
  if(!CORE.some(x=>new URL(x,scope).pathname===u.pathname))return;
  e.respondWith(caches.open(CACHE).then(async c=>(await c.match(e.request,{ignoreSearch:true}))||fetch(e.request)));
});
