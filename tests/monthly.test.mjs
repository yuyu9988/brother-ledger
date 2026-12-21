import { test } from "node:test";
import assert from "node:assert/strict";
import { due, postOnce, newPlan, expense } from "../monthly.ts";
import { ledger, restore } from "../model.ts";
const p = newPlan("2024-01-31");
p.items = [{ name: "月租", amount: 599 }];
p.rev = "first";
const dates = due(p, "2024-04-29", new Set());
test("月底、跨年、閏年、尚未到期與暫停", () => {
  assert.deepEqual(
    dates.map((d) => d.date.slice(0, 10)),
    ["2024-01-31", "2024-02-29", "2024-03-31"],
  );
  assert.equal(due(p, "2025-02-28", new Set()).at(-1).date, "2025-02-28T00:00");
  assert.equal(
    due(
      { ...p, monthly: { ...p.monthly, active: false } },
      "2025-01-01",
      new Set(),
    ).length,
    0,
  );
  assert.equal(due(p, "2024-01-30", new Set()).length, 0);
});
test("同月兩裝置競爭後重試、已刪除不補、設定過期不入帳", async () => {
  const map = new Map([[p.id, p]]);
  const post = () =>
    postOnce(
      p,
      dates[0],
      async (id) => map.get(id),
      (r) => map.set(r.id, r),
    );
  assert.equal(await post(), true);
  assert.equal(await post(), false);
  map.get(dates[0].id).deleted = true;
  assert.equal(await post(), false);
  assert.equal(due(p, "2024-04-29", new Set(map.keys())).length, 2);
  map.set(p.id, { ...p, rev: "new" });
  assert.equal(
    await postOnce(
      p,
      dates[1],
      async (id) => map.get(id),
      () => assert.fail(),
    ),
    false,
  );
});
test("備份還原、設定不計入餘額及無效日期", () => {
  const rows = [p, ...dates.map((d) => expense(p, d))];
  const backup = () => JSON.stringify({ version: 1, rows, photos: {} });
  const { batch } = restore(backup(), []);
  assert.deepEqual(batch[0].monthly, p.monthly);
  assert.equal(ledger(batch).at(-1).balance, -1797);
  rows[0] = { ...p, monthly: { ...p.monthly, day: 32 } };
  assert.throws(() => restore(backup(), []));
});
import { schedule, stateOf } from "../monthly.ts";
import { frequent } from "../model.ts";
test("結束日含當天，暫停日至當日都不入帳，舊版不執行受限排程", async () => {
  const plan = {
    ...p,
    monthly: schedule(p.monthly, true, "2024-04-30", "2024-02-29"),
  };
  assert.equal(plan.monthly.active, false);
  assert.equal(stateOf(plan.monthly, "2024-02-29"), "暫停至 2024-02-29");
  assert.equal(stateOf(plan.monthly, "2024-03-01"), "啟用");
  assert.equal(stateOf(plan.monthly, "2024-05-01"), "已結束");
  assert.deepEqual(
    due(plan, "2025-01-01", new Set()).map((x) => x.date),
    ["2024-03-31T00:00", "2024-04-30T00:00"],
  );
  assert.equal(
    await postOnce(
      plan,
      dates[1],
      async () => plan,
      () => assert.fail(),
    ),
    false,
  );
  const backup = () => JSON.stringify({ version: 1, rows: [plan], photos: {} });
  assert.deepEqual(restore(backup(), []).batch[0].monthly, plan.monthly);
  plan.monthly.end = "2024-02-30";
  assert.throws(() => restore(backup(), []));
});
test("常買保留飲料並排除刪除項目與固定費用", () => {
  const buy = {
    ...p,
    id: "buy",
    deleted: false,
    items: [{ name: "紅茶", amount: 30 }],
  };
  const bill = expense(p, dates[0]);
  assert.deepEqual(frequent([buy, buy, bill, bill, p, p]).slice(0, 2), [
    "飲料",
    "紅茶",
  ]);
  assert.ok(
    !frequent([buy, { ...buy, deleted: true }, bill, bill]).includes("月租"),
  );
});
import { backfill } from "../monthly.ts";
test("已結束手動暫停項目可一次補登且不重新啟用", () => {
  const plan = {
    ...p,
    monthly: { start: "2024-08", day: 14, active: false, end: "2024-12-14" },
  };
  const fill = (rows) => backfill(plan, rows, "2025-01-20");
  const periods = fill([plan]);
  assert.deepEqual(
    periods.map((p) => p.date.slice(0, 10)),
    ["2024-08-14", "2024-09-14", "2024-10-14", "2024-11-14", "2024-12-14"],
  );
  const posted = periods.map(({ date, id }) => expense(plan, { date, id }));
  assert.equal(fill(posted).length, 0);
  assert.equal(fill([{ ...posted[0], id: "manual" }]).length, 4);
  assert.equal(due(plan, "2026-01-01", new Set()).length, 0);
});

test("早餐不列入常買，保留歷史交易", () => {
  const row = { ...p, deleted: false, items: [{ name: "早餐", amount: 60 }] };
  assert.ok(!frequent([]).includes("早餐"));
  assert.ok(!frequent([row, row]).includes("早餐"));
  assert.equal(ledger([row])[0].balance, -60);
});
