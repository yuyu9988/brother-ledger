import { chromium } from "playwright-core";
import { createServer } from "vite";
import assert from "node:assert/strict";
const server = await createServer({
  envFile: false,
  define: { "import.meta.env.VITE_FIREBASE_CONFIG": "undefined" },
  server: { host: "127.0.0.1", port: 5238, strictPort: true },
});
await server.listen();
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({ viewport: { width: 375, height: 812 } });
  p.setDefaultTimeout(7000);
  p.on("dialog", (d) => d.accept());
  p.on("pageerror", console.error);
  const click = (text) => p.getByText(text, { exact: true }).first().click();
  await p.goto("http://127.0.0.1:5238/?quick=monthly");
  await click("登入本機測試帳號");
  await click("＋ 新增");
  await p.getByLabel("項目名稱").fill("測試月費");
  await p.getByLabel("每月金額").fill("399");
  await p.getByLabel("每月幾號").fill("1");
  await click("儲存固定花費");
  await p.locator(".monthly .record").waitFor();
  await click("首頁");
  await p.waitForSelector('h2:has-text("399")');
  await p.reload();
  await p.waitForSelector('h2:has-text("399")');
  assert.equal(await p.locator(".record").count(), 1);
  await click("設定");
  await p.locator(".monthly .record").click();
  await p.getByLabel("入帳結束日").fill("2099-12-31");
  await p.getByLabel("自動入帳").selectOption("pause");
  await p.getByLabel("暫停至", { exact: true }).fill("2099-01-01");
  await click("儲存固定花費");
  await p.getByText(/暫停至 2099-01-01/).waitFor();
  await p.locator(".monthly .record").click();
  assert.equal(await p.getByLabel("入帳結束日").inputValue(), "2099-12-31");
  await click("清除結束日");
  await p.getByLabel("自動入帳").selectOption("off");
  await click("儲存固定花費");
  await p.getByText(/已暫停/).waitFor();
  await p.locator(".monthly .record").click();
  await click("移除固定花費");
  await p.locator(".monthly .record").waitFor({ state: "detached" });
  await click("首頁");
  await p.waitForSelector('h2:has-text("399")');
  await p.locator(".record").click();
  const date = p.locator("dialog input[type=date]");
  await date.fill("2026-02-28");
  await p.locator("dialog .primary").click();
  await p.getByText(/2026-02-28 · 代購/).waitFor();
  assert.doesNotMatch(await p.locator(".record").innerText(), /\d\d:\d\d/);
  await click("哥哥給錢");
  await date.fill("2026-02-27");
  await p.locator("dialog input[type=number]").fill("500");
  await p.locator("dialog .primary").click();
  await p.reload();
  await p.getByText(/2026-02-27 · 哥哥給錢/).waitFor();
  await click("幫哥哥買東西");
  await click("飲料");
  await p.locator("dialog input[type=number]").fill("60");
  await click("＋ 加一項商品");
  await p.getByRole("button", { name: "便當", exact: true }).last().click();
  await p.locator("dialog input[type=number]").last().fill("90");
  assert.deepEqual(
    await p
      .getByLabel("商品名稱")
      .evaluateAll((els) => els.map((e) => e.value)),
    ["飲料", "便當"],
  );
  await p.locator("dialog .primary").click();
  await p
    .getByText("飲料、便當", { exact: true })
    .first()
    .waitFor({ timeout: 2000 })
    .catch(async () => {
      assert.match(
        await p.locator(".record").first().innerText(),
        /飲料、便當/,
      );
    });
  console.log("monthly, dates and common items OK");
} finally {
  await browser.close();
  await server.close();
}
