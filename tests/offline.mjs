import { chromium } from "playwright-core";
import { preview } from "vite";
import assert from "node:assert/strict";
const server = await preview({
  preview: { port: 4218, host: "127.0.0.1", strictPort: true },
});
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.on("requestfailed", (r) => console.log(r.url(), r.failure()));
  page.on("pageerror", console.error);
  page.on("console", (m) => console.log(m.text()));
  page.on("dialog", (d) => d.dismiss());
  page.setDefaultTimeout(5000);
  await page.goto("http://127.0.0.1:4218/");
  await page.evaluate(async () => {
    await Promise.race([
      navigator.serviceWorker.ready,
      new Promise((_, reject) =>
        setTimeout(() => reject(Error("SW timeout")), 5000),
      ),
    ]);
  });
  await page.context().setOffline(true);
  await page.goto("http://127.0.0.1:4218/?quick=buy");
  await page.waitForSelector(".login");
  assert.equal(await page.locator("nav,dialog,.hero,.record").count(), 0);
  console.log("offline shell and login gate OK");
} finally {
  await browser.close();
  server.httpServer.close();
}
