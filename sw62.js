const CACHE='neon62-game-272823cd80d9.js',SCOPE=self.registration.scope;
const shell=['./','./index.html','./game-272823cd80d9.js','./status.html'];
self.addEventListener('install',e=>e.waitUntil((async()=>{const c=await caches.open(CACHE);await c.addAll(shell);await self.skipWaiting()})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{for(const k of await caches.keys())if(/^neon(?:59|60|61|62)-/.test(k)&&k!==CACHE)await caches.delete(k);await self.clients.claim()})()));
async function openCache(){try{return await caches.open(CACHE)}catch(_){return null}}
async function match(c,r,opts){try{return await c?.match(r,opts)}catch(_){return undefined}}
async function store(c,r,response){try{if(c&&response.ok)await c.put(r,response.clone())}catch(_){}}
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(SCOPE))return;
if(e.request.mode==='navigate'){e.respondWith((async()=>{const c=await openCache(),cached=await match(c,e.request,{ignoreSearch:true}),ctrl=new AbortController(),timer=cached?setTimeout(()=>ctrl.abort(),2200):null;try{const r=await fetch(e.request,{cache:'no-cache',signal:ctrl.signal});if(r.ok){await store(c,e.request,r);return r}if(r.status<500)return r;throw Error('server error')}catch(_){return cached||await match(c,'./index.html')||Response.error()}finally{clearTimeout(timer)}})());return}
if(!/\/(?:assets|audio)\//.test(u.pathname)&&!u.pathname.endsWith('/game-272823cd80d9.js'))return;
e.respondWith((async()=>{const c=await openCache(),hit=await match(c,e.request);if(hit)return hit;const r=await fetch(e.request);await store(c,e.request,r);return r})())});