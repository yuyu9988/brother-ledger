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
