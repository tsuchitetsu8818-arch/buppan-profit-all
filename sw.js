const PREFIX='nagomi-auction:'+self.registration.scope+':'
const CACHE=PREFIX+'2.0-pages'
const ASSETS=['./','./index.html','./manifest.webmanifest','./icon-192.png','./icon-512.png',
  './css/style.css','./docs/fee-sources.md','./js/app.js','./js/settings.js','./js/calculator.js',
  ...['registry','yahoo','eco','jba','div','reva'].map(k=>'./js/auctions/'+k+'.js')]
self.addEventListener('install',event=>event.waitUntil(
  caches.open(CACHE).then(cache=>cache.addAll(ASSETS.map(path=>new Request(path,{cache:'reload'})))).then(()=>self.skipWaiting())
))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const k of await caches.keys()){
    if(k==='nagomi-auction-v1' || k==='nagomi-auction-v2.0' || (k.startsWith(PREFIX) && k!==CACHE)) await caches.delete(k)
  }
  await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
  const req=event.request
  if(req.method!=='GET'||!req.url.startsWith(self.registration.scope)) return
  event.respondWith((async()=>{
    const cache=await caches.open(CACHE)
    return await cache.match(req,{ignoreSearch:true}) || fetch(req)
  })())
})
