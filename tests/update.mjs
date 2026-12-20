import { preview } from "vite";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
let old = true;
const server = await preview({
  preview: { host: "127.0.0.1", port: 4219, strictPort: true },
  plugins: [
    {
      name: "old-shell",
      configurePreviewServer(s) {
        s.middlewares.use((req, res, next) => {
          if (old && req.url === "/sw.js") {
            res.setHeader("Content-Type", "text/javascript");
            res.end(
              `self.onactivate=e=>e.waitUntil(self.clients.claim());self.onfetch=e=>{if(e.request.mode==='navigate')e.respondWith(new Response('<body>Old version</body>',{headers:{'Content-Type':'text/html'}}))}`,
            );
          } else next();
        });
      },
    },
  ],
});
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  p.setDefaultTimeout(10000);
  await p.goto("http://127.0.0.1:4219/");
  await p.waitForFunction(() => !!navigator.serviceWorker.controller);
  await p.reload();
  await p.getByText("Old version").waitFor();
  old = false;
  await p.evaluate(async () => {
    const ready = await navigator.serviceWorker.ready;
    const changed = new Promise((resolve) =>
      navigator.serviceWorker.addEventListener(
        "controllerchange",
        () => resolve(true),
        { once: true },
      ),
    );
    await ready.update();
    return changed;
  });
  await p.context().setOffline(true);
  await p.reload();
  await p.waitForSelector(".login");
  assert.equal(await p.locator(".record").count(), 0);
  console.log("old controller replaced without closing, offline reload OK");
} finally {
  await b.close();
  server.httpServer.close();
}
