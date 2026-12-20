import { useState } from "react";
import { CalendarDays, ChevronRight, X } from "lucide-react";
import { due, isPlan, newPlan, type Plan, validSchedule } from "./monthly";
import { money, now, type Row } from "./model";
import type { useBook } from "./sync";
export function MonthlyPanel({ book }: { book: ReturnType<typeof useBook> }) {
  const [draft, D] = useState<Plan | null>(null),
    [busy, B] = useState(false);
  const plans = book.rows.filter(isPlan);
  const today = now(),
    r = draft,
    m = r?.monthly;
  const periods = r ? due(r, today, new Set(book.rows.map((t) => t.id))) : [];
  const total = plans.reduce(
    (s, p) => s + (p.monthly.active ? p.items[0].amount : 0),
    0,
  );
  async function save(row: Row) {
    if (busy) return;
    B(true);
    try {
      await book.write([row]);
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
        每月合計 <b>NT$ {money(total)}</b>
      </p>
      {plans
        .sort((a, b) => a.monthly.day - b.monthly.day)
        .map((p) => (
          <button className="record" key={p.id} onClick={() => D(p)}>
            <span>
              {p.items[0].name}
              <small>
                {p.monthly.active ? "每月 " + p.monthly.day + " 日" : "已暫停"}{" "}
                · {p.monthly.start} 起
              </small>
            </span>
            <strong className={p.monthly.active ? "red" : ""}>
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
              自動入帳
              <select
                value={m.active ? "on" : "off"}
                onChange={(e) =>
                  D({
                    ...r,
                    monthly: {
                      ...m,
                      active: e.target.value === "on",
                      start:
                        e.target.value === "on" && m.start < today.slice(0, 7)
                          ? today.slice(0, 7)
                          : m.start,
                    },
                  })
                }
              >
                <option value="on">啟用</option>
                <option value="off">暫停</option>
              </select>
            </label>
            <small>
              {periods.length
                ? "截至今天應補登 " +
                  periods.length +
                  " 筆，共 " +
                  money(periods.length * r.items[0].amount) +
                  " 元。"
                : "已入帳的明細不會隨設定變更。"}
              {!m.active && " 恢復時預設從本月或原訂未來月份開始。"}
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
