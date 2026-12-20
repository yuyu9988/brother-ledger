import fs from "node:fs";
const files = fs
  .readdirSync("dist", { recursive: true })
  .filter((f) => f !== "sw.js" && fs.statSync("dist/" + f).isFile());
fs.writeFileSync(
  "dist/sw.js",
  `
const prefix='ledger-'+self.registration.scope+'-',key=prefix+'${Date.now()}'
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(${JSON.stringify(files)})))
self.onactivate=e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith(prefix)&&k!==key).map(k=>caches.delete(k)))).then(()=>clients.claim()))
self.onfetch=e=>{
if(e.request.method!=='GET'||!e.request.url.startsWith(self.registration.scope))return
e.respondWith(caches.open(key).then(c=>c.match(e.request.mode==='navigate'?'index.html':e.request,{ignoreVary:true})).then(r=>r||fetch(e.request)))
}`,
);
