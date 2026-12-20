import fs from "node:fs";
const files = fs
  .readdirSync("dist", { recursive: true })
  .filter((f) => f !== "sw.js" && fs.statSync("dist/" + f).isFile());
const version = Date.now().toString();
fs.writeFileSync(
  "dist/sw.js",
  `
const scope=self.registration.scope,prefix='ledger-'+scope+'-',key=prefix+'${version}'
const files=${JSON.stringify(files)}
self.oninstall=e=>e.waitUntil((async()=>{
  const cache=await caches.open(key)
  // Keep the previous working version if Pages is between deployments.
  try{
    await Promise.all(files.map(async path=>{
      const url=new URL(path,scope)
      const response=await fetch(url.href+'?build=${version}',{cache:'no-store'})
      if(!response.ok)throw Error(path)
      if(path==='index.html'){
        const html=await response.clone().text()
        if(!files.filter(f=>f.startsWith('assets/')&&/\\.(js|css)$/.test(f)).every(f=>html.includes(f)))throw Error('inconsistent build')
      }
      await cache.put(url.href,response)
    }))
    await self.skipWaiting()
  }catch(error){await caches.delete(key);throw error}
})())
self.onactivate=e=>e.waitUntil((async()=>{
  await self.clients.claim()
  await Promise.all((await caches.keys()).filter(k=>k.startsWith(prefix)&&k!==key).map(k=>caches.delete(k)))
})())
self.onfetch=e=>{
  if(e.request.method!=='GET'||!e.request.url.startsWith(scope))return
  const navigation=e.request.mode==='navigate'
  // Only serve the matching shell and assets installed as one version.
  e.respondWith(caches.open(key).then(c=>c.match(navigation?'index.html':e.request,{ignoreVary:true})).then(r=>r||fetch(e.request)))
}
`,
);
