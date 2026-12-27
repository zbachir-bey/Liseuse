const F=['./','style.css','index.html','app.js','book.js','catalogue.js','epub.js','decor.js','garamond.ttf','garamond-italic.ttf','pdf.min.mjs','pdf.worker.min.mjs','supabase.js','manifest.json','icon.png'];
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open('v7').then(c=>c.addAll(F)))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!=='v7').map(n=>caches.delete(n)))).then(()=>clients.claim())));
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'||new URL(e.request.url).origin!==location.origin)return;
  e.respondWith(fetch(e.request,{cache:'no-cache'}).then(r=>{const c=r.clone();caches.open('v7').then(x=>x.put(e.request,c));return r}).catch(()=>caches.match(e.request,{ignoreSearch:true})));
});
