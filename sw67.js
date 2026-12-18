/* NEON SIEGE V67 N008 cache policy (static split web build).
   - BUILD-named shell cache holds HTML + hashed chunks; old web shell caches are deleted on activate.
   - Hashed media/audio live in a shared immutable content cache kept across builds.
   - Evicted shell/media entries are refetched and re-cached; stale hashed chunks are never mixed in.
   - Saves stay in localStorage and are never touched by this worker. */
const BUILD='94e46683747c',CACHE='neon-web-shell-'+BUILD,ASSETS='neon-web-media-v1',SCOPE=self.registration.scope;
const shell=["./", "./index.html", "./status.html", "./assets/telemetry.40eb45ab1d3c.js", "./assets/app.3330cf8f2838.css", "./assets/game.4786091b9869.js", "./assets/boot.77b8b1a021a8.js"];
const CHUNKS=["assets/app.3330cf8f2838.css", "assets/boot.77b8b1a021a8.js", "assets/game.4786091b9869.js", "assets/telemetry.40eb45ab1d3c.js"];
const assetPath=u=>/\/(?:assets|audio)\/[a-zA-Z0-9_.-]+\.(?:webp|png|mp3)$/.test(u.pathname);
const chunkPath=u=>/\/assets\/(?:game|telemetry|boot|app)\.[0-9a-f]+\.(?:js|css)$/.test(u.pathname);
self.addEventListener('install',e=>e.waitUntil((async()=>{
  const c=await caches.open(CACHE);
  await Promise.allSettled(shell.map(async x=>{const req=new Request(new URL(x,SCOPE),{cache:'reload'});const r=await fetch(req);if(r.ok)await c.put(new URL(x,SCOPE),r.clone())}));
  await self.skipWaiting();
})()));
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  const keys=await caches.keys();
  await Promise.all(keys.filter(k=>k.startsWith('neon-web-')&&k!==CACHE&&k!==ASSETS||k.startsWith('neon-web-media-')&&k!==ASSETS&&k!=='neon-web-media-v1').map(k=>caches.delete(k)));
  await self.clients.claim();
})()));
async function openCache(n){try{return await caches.open(n)}catch(_){return null}}
async function match(c,r,o){try{return await c?.match(r,o)}catch(_){return undefined}}
async function store(c,r,res){try{if(c&&res&&res.ok)await c.put(r,res.clone())}catch(_){}}
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(SCOPE))return;
  const rel=u.pathname.slice(new URL(SCOPE).pathname.length);
  if(e.request.mode==='navigate'&&['','index.html','status.html'].includes(rel)){
    e.respondWith((async()=>{
      const c=await openCache(CACHE),key=new URL(rel==='status.html'?'./status.html':'./index.html',SCOPE);
      try{const r=await fetch(new Request(e.request,{cache:'no-cache'}));await store(c,key,r);return r}
      catch(_){const hit=await match(c,key);if(hit)return hit;return new Response('<!doctype html><meta name="viewport" content="width=device-width"><title>NEON SIEGE offline</title><body style="background:#07141d;color:#eef8fc;font:14px system-ui;padding:24px">NEON SIEGE is offline and its shell cache was evicted. Reconnect once to restore the local cache. Saves remain on this device.</body>',{status:200,headers:{'Content-Type':'text/html; charset=utf-8'}})}
    })());return;
  }
  const isMedia=assetPath(u),isChunk=chunkPath(u)||rel==='asset-manifest.json';
  if(!isMedia&&!isChunk)return;
  e.respondWith((async()=>{
    const c=await openCache(isMedia?ASSETS:CACHE),hit=await match(c,e.request);
    if(hit)return hit;
    const r=await fetch(e.request);await store(c,e.request,r);return r;
  })());
});
self.addEventListener('message',e=>{if(e.data==='NEON_CACHE_VERSION')e.source?.postMessage({build:BUILD,shell:CACHE,assets:ASSETS,chunks:CHUNKS})});
