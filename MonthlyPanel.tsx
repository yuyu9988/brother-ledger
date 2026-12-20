import { useState } from "react";
import { CalendarDays, ChevronRight, X } from "lucide-react";
import {
  schedule,
  backfill,
  expense,
  stateOf,
  enabled,
  due,
  isPlan,
  newPlan,
  type Plan,
  validSchedule,
} from "./monthly";
import { money, now, type Row } from "./model";
import type { useBook } from "./sync";
export function MonthlyPanel({ book }: { book: ReturnType<typeof useBook> }) {
  const [draft, D] = useState<Plan | null>(null),
    [busy, B] = useState(false);
  const plans = book.rows.filter(isPlan);
  const today = now().slice(0, 10),
    r = draft,
    m = r?.monthly;
  const mode =
    m && !enabled(m)
      ? "off"
      : m?.skipThrough && m.skipThrough >= today
        ? "pause"
        : "on";
  const periods = r ? due(r, today, new Set(book.rows.map((t) => t.id))) : [];
  const total = plans.reduce(
    (s, p) =>
      s + (stateOf(p.monthly, today) === "啟用" ? p.items[0].amount : 0),
    0,
  );
  const savedPlan = plans.find((p) => p.id === r?.id);
  const missing = savedPlan ? backfill(savedPlan, book.rows, today) : [];
  async function save(row: Row | Row[]) {
    if (busy) return;
    B(true);
    try {
      await book.write(Array.isArray(row) ? row : [row]);
      D(null);
    } catch (e) {
      alert(String(e));
    } finally {
      B(false);
    }
  }
  return (
    <section className="monthly">
      <h3>
        <CalendarDays size={21} />
        每月固定花費<button onClick={() => D(newPlan(today))}>＋ 新增</button>
      </h3>
      <p className="metric">
        啟用中每月合計 <b>NT$ {money(total)}</b>
      </p>
      {plans
        .sort((a, b) => a.monthly.day - b.monthly.day)
        .map((p) => (
          <button
            className="record"
            key={p.id}
            onClick={() =>
              D({
                ...p,
                monthly: schedule(
                  p.monthly,
                  enabled(p.monthly),
                  p.monthly.end,
                  p.monthly.skipThrough,
                ),
              })
            }
          >
            <span>
              {p.items[0].name}
              <small>
                {stateOf(p.monthly, today)} · 每月 {p.monthly.day} 日
              </small>
              <small>
                {p.monthly.start} 起
                {p.monthly.end ? " 至 " + p.monthly.end : ""}
              </small>
            </span>
            <strong
              className={stateOf(p.monthly, today) === "啟用" ? "red" : ""}
            >
              {money(p.items[0].amount)} 元
            </strong>
            <ChevronRight size={16} />
          </button>
        ))}
      <small>
        依台北時間自動記為代購支出。未開啟或離線時，下次開啟並連線後補登。這項功能只記帳，不會實際付款。
      </small>
      {r && m && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={() => D(null)}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (m.end && m.end < m.start + "-01")
                return alert("結束日不能早於起始月份");
              if (mode === "pause" && m.end && m.skipThrough! >= m.end)
                return alert("暫停至必須早於入帳結束日，否則請選擇暫停");
              if (!validSchedule(m) || !r.items[0].name.trim())
                return alert("請確認名稱、月份與日期");
              if (
                periods.length &&
                !confirm(
                  "將自動記入 " +
                    periods.length +
                    " 筆支出，共 " +
                    money(periods.length * r.items[0].amount) +
                    " 元。請確認沒有手動記過相同費用。",
                )
              )
                return;
              save({
                ...r,
                items: [{ ...r.items[0], name: r.items[0].name.trim() }],
              });
            }}
          >
            <h3>
              {r.rev ? "編輯" : "新增"}固定花費
              <button type="button" aria-label="關閉" onClick={() => D(null)}>
                <X />
              </button>
            </h3>
            {savedPlan &&
              savedPlan.rev === r.rev &&
              savedPlan.monthly.end &&
              savedPlan.monthly.end < today && (
                <section className="catchup">
                  <b>已結束 · 依已儲存的設定核對</b>
                  {missing.length ? (
                    <>
                      <p>
                        {savedPlan.items[0].name} · 每筆{" "}
                        {money(savedPlan.items[0].amount)} 元
                      </p>
                      <small>
                        {missing.map((p) => p.date.slice(0, 10)).join("、")}
                      </small>
                      <small>
                        包含暫停期間
                        {missing.some((p) => p.previous)
                          ? "及曾刪除的月份"
                          : ""}
                        。補登不會重新啟用排程。
                      </small>
                      <button
                        disabled={
                          busy || !["已同步", "測試帳號"].includes(book.status)
                        }
                        type="button"
                        onClick={() => {
                          if (
                            confirm(
                              "確認一次補登 " +
                                savedPlan.items[0].name +
                                " " +
                                missing.length +
                                " 筆，共 " +
                                money(
                                  missing.length * savedPlan.items[0].amount,
                                ) +
                                " 元？不會變更固定花費設定。",
                            )
                          )
                            save(
                              missing.map((period) => ({
                                ...expense(savedPlan, {
                                  id: period.id,
                                  date: period.date,
                                }),
                                rev: period.previous?.rev ?? "",
                              })),
                            );
                        }}
                      >
                        補登 {missing.length} 筆 ·{" "}
                        {money(missing.length * savedPlan.items[0].amount)} 元
                      </button>
                    </>
                  ) : (
                    <small>有效期間內沒有缺少的月份。</small>
                  )}
                </section>
              )}
            <label>
              項目名稱
              <input
                required
                placeholder="例如：手機費"
                maxLength={80}
                value={r.items[0].name}
                onChange={(e) =>
                  D({ ...r, items: [{ ...r.items[0], name: e.target.value }] })
                }
              />
            </label>
            <label>
              每月金額（元）
              <input
                type="number"
                inputMode="numeric"
                min={1}
                max={999999999}
                required
                value={r.items[0].amount || ""}
                onChange={(e) =>
                  D({
                    ...r,
                    items: [{ ...r.items[0], amount: +e.target.value }],
                  })
                }
              />
            </label>
            <label>
              每月幾號入帳
              <input
                type="number"
                required
                inputMode="numeric"
                min={1}
                max={31}
                value={m.day || ""}
                onChange={(e) =>
                  D({ ...r, monthly: { ...m, day: +e.target.value } })
                }
              />
            </label>
            <small>當月沒有這一天時，改在當月最後一天入帳。</small>
            <label>
              起始月份
              <input
                type="month"
                required
                min="2000-01"
                max="2099-12"
                pattern="20[0-9]{2}-(0[1-9]|1[012])"
                value={m.start}
                onChange={(e) =>
                  D({ ...r, monthly: { ...m, start: e.target.value } })
                }
              />
            </label>
            <label>
              入帳結束日（選填）
              <input
                type="date"
                min={m.start + "-01"}
                max="2099-12-31"
                value={m.end ?? ""}
                onChange={(e) =>
                  D({
                    ...r,
                    monthly: schedule(
                      m,
                      enabled(m),
                      e.target.value,
                      m.skipThrough,
                    ),
                  })
                }
              />
            </label>
            {m.end ? (
              <button
                type="button"
                onClick={() =>
                  D({
                    ...r,
                    monthly: schedule(m, enabled(m), "", m.skipThrough),
                  })
                }
              >
                清除結束日
              </button>
            ) : null}
            <small>結束日當天仍可入帳，留空就持續記帳。</small>
            <label>
              自動入帳
              <select
                value={mode}
                onChange={(e) => {
                  const choice = e.target.value;
                  const yesterday = new Date(
                    Date.parse(today + "T00:00Z") - 86400000,
                  )
                    .toISOString()
                    .slice(0, 10);
                  const through =
                    choice === "pause"
                      ? today
                      : choice === "on"
                        ? yesterday
                        : m.skipThrough;
                  D({
                    ...r,
                    monthly: schedule(m, choice !== "off", m.end, through),
                  });
                }}
              >
                <option value="on">啟用</option>
                <option value="pause">暫停至指定日期</option>
                <option value="off">暫停，手動恢復</option>
              </select>
            </label>
            {mode === "pause" && (
              <>
                <label>
                  暫停至
                  <input
                    type="date"
                    min={today}
                    max={m.end || "2099-12-31"}
                    required
                    value={m.skipThrough}
                    onChange={(e) =>
                      D({
                        ...r,
                        monthly: schedule(
                          m,
                          true,
                          m.end,
                          e.target.value || today,
                        ),
                      })
                    }
                  />
                </label>
                <small>
                  包含暫停結束當天，之後從下一個入帳日自動恢復。暫停期間不補登。
                </small>
              </>
            )}
            <small>
              {periods.length
                ? "截至今天應補登 " +
                  periods.length +
                  " 筆，共 " +
                  money(periods.length * r.items[0].amount) +
                  " 元。"
                : "已入帳的明細不會隨設定變更。"}
              {mode === "off" && " 手動恢復後從當天起計算，不補登暫停期間。"}
            </small>
            <button className="primary" disabled={busy}>
              儲存固定花費
            </button>
            {r.rev && (
              <button
                disabled={busy}
                type="button"
                className="red"
                onClick={() => {
                  if (confirm("停止並移除此設定？已入帳的交易會保留。")) {
                    const { monthly, ...removed } = r;
                    save(removed);
                  }
                }}
              >
                移除固定花費
              </button>
            )}
          </form>
        </dialog>
      )}
    </section>
  );
}
