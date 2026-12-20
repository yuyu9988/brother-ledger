import { chromium } from "playwright-core";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(6000);
  p.on("pageerror", console.error);
  const click = (text) => p.getByText(text, { exact: true }).first().click();
  await p.goto("http://127.0.0.1:5173/");
  await click("登入本機測試帳號");
  await p.goto("http://127.0.0.1:5173/?quick=income");
  await p.locator("[type=number]").fill("5000");
  await p.locator(".primary").dblclick();
  await click("幫哥哥買東西");
  await click("＋ 加一項商品");
  for (const [i, n] of ["衣服", "生活用品"].entries()) {
    await p.getByLabel("商品名稱").nth(i).fill(n);
    await p
      .locator("[type=number]")
      .nth(i)
      .fill(i ? "850" : "1800");
  }
  await p.locator("[type=file]:visible").setInputFiles("public/192.png");
  await p.waitForSelector("dialog img");
  await p.locator(".primary").click();
  await p.waitForSelector('h2:has-text("2,350")');
  await p.reload();
  await p.waitForSelector('h2:has-text("2,350")');
  if ((await p.locator(".record").count()) !== 2) throw Error("重複交易");
  await click("產生帳單");
  if (!(await p.locator("textarea").inputValue()).includes("2,350"))
    throw Error("statement");
  await click("設定");
  const downloaded = p.waitForEvent("download");
  await click("匯出 JSON 完整備份");
  const f = await (await downloaded).path();
  const { readFileSync } = await import("node:fs");
  const backup = JSON.parse(readFileSync(f));
  if (Object.keys(backup.photos).length !== 1) throw Error("attachment");
  p.on("dialog", (d) => d.accept());
  await p.locator("input[type=file]:visible").setInputFiles(f);
  await click("首頁");
  await p.locator(".record").first().click();
  await click("刪除紀錄");
  await p.locator(".toast").click();
  await p.waitForSelector('h2:has-text("2,350")');
  await click("設定");
  await click("登出");
  await p.waitForSelector(".login");
  console.log("mobile OK");
} finally {
  await b.close();
}
