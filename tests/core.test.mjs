import { blank, ledger, sums } from "../model.ts";
import assert from "node:assert/strict";
import test from "node:test";
export function row(k, amount, day) {
  return {
    ...blank(k),
    items: [{ name: k === 1 ? "衣服" : "", amount }],
    date: "2026-12-" + day + "T12:00",
  };
}
test("重算、退款、退現、負值及期初", () => {
  let rows = [
    row(0, 5000, 15),
    row(1, 1800, 18),
    row(1, 850, 20),
    row(2, 100, 21),
    row(3, 2500, 22),
  ];
  const balances = () => ledger([...rows].reverse()).map((x) => x.balance);
  assert.deepEqual(balances(), [5000, 3200, 2350, 2450, -50]);
  rows[0].items[0].amount = 5050;
  assert.equal(balances().at(-1), 0);
  rows[1].deleted = true;
  rows.push(row(4, -300, 29));
  assert.equal(balances().at(-1), 1500);
});
import { report, restore, csv } from "../model.ts";
test("對帳區間、BOM、備份去重與驗證", () => {
  const a = row(0, 5000, 15),
    b = row(1, 1800, 18);
  const { part, text } = report([a, b], "", "2026-12-16", "2026-12-18");
  assert.match(text, /期初餘額：5,000/);
  assert.match(text, /期末餘額：3,200/);
  assert.equal(csv(part).charCodeAt(0), 65279);
  const data = () =>
    JSON.stringify({ version: 1, rows: [a, b, b], photos: {} });
  assert.deepEqual(restore(data(), [a]).batch, [b]);
  b.items[0].amount = -5;
  assert.throws(() => restore(data(), []));
});
