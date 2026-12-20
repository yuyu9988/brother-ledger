import { UpdateButton, UpdateNotice } from "./updates";
import { MonthlyPanel } from "./MonthlyPanel";
import { Stats, Backup, Picture } from "./extras";
import { Gate, useBook } from "./sync";
import { useState as state, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Home,
  List,
  ChartColumn,
  Settings,
  Wallet,
  ArrowDownLeft,
  ShoppingBag,
  Undo2,
  Banknote,
  Plus,
  Minus,
  ChevronRight,
  Paperclip,
  X,
  Search,
  ReceiptText,
  Cloud,
} from "lucide-react";
import {
  frequent,
  type Row,
  names,
  blank,
  ledger,
  sums,
  now,
  uid,
  title,
  money,
  signed,
  delta,
} from "./model.ts";
import "./style.css";
const icons = [ArrowDownLeft, ShoppingBag, Undo2, Banknote, Wallet];
const tabs = ["首頁", "明細", "統計", "設定"];
function App({ user, logout }: { user: string; logout: () => void }) {
  const book = useBook(user),
    { rows, write, ready, status, warning, photos } = book;
  const [loading, lock] = state(false);
  const [page, P] = state(0),
    [draft, D] = state<Row | null>(null),
    [undo, U] = state<Row | null>(null);
  const [q, Q] = state(""),
    [type, T] = state(""),
    [sort, S] = state(0),
    [month, M] = state(""),
    [from, F] = state(""),
    [to, E] = state("");
  const [clock, C] = state(now());
  useEffect(() => {
    const t = setInterval(() => C(now()), 15000);
    return () => clearInterval(t);
  }, []);
  const all = ledger(rows),
    tx = all.filter((r) => r.k !== 4),
    bal = all.at(-1)?.balance ?? 0,
    total = sums(tx),
    m = sums(tx.filter((r) => r.date.startsWith(clock.slice(0, 7))));
  const common = draft?.k === 1 ? frequent(tx) : [];
  const filtered = tx.filter(
    (r) =>
      r.date.startsWith(month) &&
      r.date >= from &&
      (!to || r.date.slice(0, 10) <= to),
  );
  const list = filtered
    .filter(
      (r) =>
        (!type ||
          String(r.k) === type ||
          (type === "+" && r.k % 2 === 0) ||
          (type === "-" && r.k % 2 === 1)) &&
        [title(r), r.shop, r.note]
          .join(" ")
          .toLowerCase()
          .includes(q.toLowerCase()),
    )
    .reverse()
    .sort((a, b) =>
      sort >= 2
        ? (Math.abs(a.value) - Math.abs(b.value)) * (sort === 2 ? -1 : 1)
        : 0,
    );
  if (sort === 1) list.reverse();
  const busy = useRef(false);
  const [quick, Quick] = state(() =>
    new URLSearchParams(location.search).get("quick"),
  );
  useEffect(() => {
    if (!ready || !quick) return;
    history.replaceState(null, "", location.pathname);
    if (quick === "income" || quick === "buy") open(quick === "income" ? 0 : 1);
    if (quick === "monthly") P(3);
    Quick(null);
  }, [ready, quick]);
  async function save(r: Row) {
    if (busy.current || loading) return;
    busy.current = true;
    try {
      const [next] = await write([r]);
      const prior = rows.find((a) => a.id === r.id)?.pic;
      if (prior && prior !== r.pic) await photos.remove(prior).catch(() => {});
      D(null);
      if (r.deleted) {
        U(next);
        setTimeout(() => U((v) => (v === next ? null : v)), 8000);
      } else U(null);
    } catch (e) {
      alert(String(e));
    } finally {
      busy.current = false;
    }
  }
  function open(k: number) {
    D(k === 4 ? (rows.find((r) => r.id === "opening") ?? blank(k)) : blank(k));
  }
  const dates = (
    <div className="dates">
      <label>
        月份
        <input
          type="month"
          value={month}
          onChange={(e) => {
            M(e.target.value);
            F("");
            E("");
          }}
        />
      </label>
      <label>
        起日
        <input
          type="date"
          value={from}
          onChange={(e) => {
            F(e.target.value);
            M("");
          }}
        />
      </label>
      <label>
        迄日
        <input
          type="date"
          value={to}
          onChange={(e) => {
            E(e.target.value);
            M("");
          }}
        />
      </label>
      <button
        onClick={() => {
          M("");
          F("");
          E("");
        }}
      >
        全部
      </button>
    </div>
  );
  function records(data: typeof all) {
    return data.length ? (
      data.map((r) => {
        const Icon = icons[r.k];
        return (
          <button className="record" key={r.id} onClick={() => D(r)}>
            <i className={"t" + r.k}>
              <Icon />
            </i>
            <span>
              {title(r)} {r.pic && <Paperclip size={14} />}
              <small>
                {r.date.slice(0, 10)} · {r.k === 1 ? "代購" : names[r.k]}
              </small>
            </span>
            <strong className={r.value > 0 ? "green" : "red"}>
              {signed(r.value)}
              <small>餘額 {money(r.balance)}</small>
            </strong>
          </button>
        );
      })
    ) : (
      <center>
        <ReceiptText size={32} />
        <p>{tx.length ? "沒有符合的交易" : "尚無交易，從上方按鈕開始記帳"}</p>
      </center>
    );
  }
  const r = draft;
  const cancel = () => {
    if (r?.pic && !rows.some((v) => v.pic === r.pic)) photos.remove(r.pic);
    D(null);
  };
  const patch = (p: Partial<Row>) => D((old) => old && { ...old, ...p });
  if (!ready) return <main>{status}</main>;
  return (
    <main>
      <header>
        <i>
          <Wallet />
        </i>
        <h1>哥哥的代購帳本</h1>
        <small>
          <Cloud size={16} /> {status}
        </small>
      </header>
      <UpdateNotice />
      {warning}
      {page === 0 && (
        <>
          <section className="hero">
            <img src="./wallet.svg" alt="" />
            <b>
              {bal < 0 ? "哥哥還欠我" : bal ? "目前剩餘金額" : "目前已結清"}
            </b>
            <h2
              style={{
                fontSize:
                  Math.abs(bal) > 999999 ? "clamp(19px,5vw,30px)" : undefined,
              }}
              className={bal < 0 ? "red" : "green"}
            >
              <em>NT$</em> {money(Math.abs(bal))}
            </h2>
            <div className="pair">
              <span>
                累計收到<b>{money(total[0])}</b>
              </span>
              <span>
                累計代購<b>{money(total[1])}</b>
              </span>
            </div>
          </section>
          <div className="actions">
            <button onClick={() => open(0)}>
              <Plus />
              哥哥給錢
            </button>
            <button onClick={() => open(1)}>
              <Minus />
              幫哥哥買東西
            </button>
          </div>
          <div className="links">
            <button onClick={() => open(2)}>
              <Undo2 />
              商品退款
            </button>
            <button onClick={() => open(3)}>
              <Banknote />
              退還現金
            </button>
            <button onClick={() => P(2)}>
              <ReceiptText />
              產生帳單
            </button>
          </div>
          <section className="pair">
            <span>
              本月收入<b className="green">{signed(m[0] + m[2])}</b>
            </span>
            <span>
              本月支出<b className="red">{signed(-m[1] - m[3])}</b>
            </span>
          </section>
          <section>
            <h3>
              最近交易
              <button
                onClick={() => {
                  Q("");
                  T("");
                  M("");
                  F("");
                  E("");
                  S(0);
                  P(1);
                }}
              >
                全部明細
                <ChevronRight size={16} />
              </button>
            </h3>
            {records(tx.slice(-5).reverse())}
          </section>
        </>
      )}
      {page === 1 && (
        <>
          <section>
            <h3>
              交易明細
              <button onClick={() => open(1)}>
                <Plus />
                代購
              </button>
            </h3>
            <input
              placeholder="搜尋商品、店家或備註"
              value={q}
              onChange={(e) => Q(e.target.value)}
            />
            {dates}
            <div className="line">
              <select value={type} onChange={(e) => T(e.target.value)}>
                <option value="">所有類型</option>
                <option value="+">收入</option>
                <option value="-">支出</option>
                {names.slice(0, 4).map((n, i) => (
                  <option key={i} value={i}>
                    {n}
                  </option>
                ))}
              </select>
              <select value={sort} onChange={(e) => S(+e.target.value)}>
                {["最新優先", "最早優先", "金額大到小", "金額小到大"].map(
                  (n, i) => (
                    <option value={i} key={i}>
                      {n}
                    </option>
                  ),
                )}
              </select>
            </div>
          </section>
          <section>{records(list)}</section>
        </>
      )}
      {page === 2 && <Stats rows={rows} />}
      {page === 3 && <MonthlyPanel book={book} />}
      <div hidden={page !== 3}>
        <Backup book={book} />
      </div>
      {page === 3 && (
        <section>
          <h3>設定</h3>
          <UpdateButton />
          {["income", "buy", "balance", "monthly"].map((action, i) => (
            <button
              key={action}
              onClick={async () => {
                const url =
                  location.origin + location.pathname + "?quick=" + action;
                try {
                  await navigator.clipboard.writeText(url);
                  alert("已複製捷徑網址");
                } catch {
                  prompt("捷徑網址", url);
                }
              }}
            >
              複製捷徑網址 ·{" "}
              {names[i] && i < 2 ? names[i] : i === 3 ? "固定花費" : "查餘額"}
            </button>
          ))}
          <button onClick={logout}>登出</button>
          <button onClick={() => open(4)}>
            期初餘額 NT$ {money(all.find((a) => a.k === 4)?.value ?? 0)}{" "}
            <ChevronRight />
          </button>
        </section>
      )}
      <nav>
        {[Home, List, ChartColumn, Settings].map((Icon, i) => (
          <button
            key={i}
            className={page === i ? "active" : ""}
            onClick={() => {
              P(i);
              window.scrollTo(0, 0);
            }}
          >
            <Icon />
            {tabs[i]}
          </button>
        ))}
      </nav>
      {undo && (
        <button
          className="toast"
          onClick={() => save({ ...undo, deleted: false })}
        >
          已刪除　↶ 復原
        </button>
      )}
      {r && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onCancel={(e) => {
            if (loading) e.preventDefault();
            else cancel();
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (r.items.some((i) => r.k === 1 && !i.name.trim()))
                return alert("請填寫商品名稱");
              save(r);
            }}
          >
            <h3>
              {names[r.k]}
              <button
                type="button"
                disabled={loading}
                aria-label="關閉"
                onClick={cancel}
              >
                <X />
              </button>
            </h3>
            {r.items.map((it, i) => {
              function update(v: Partial<typeof it>) {
                patch({
                  items: r!.items.map((a, j) => (i === j ? { ...a, ...v } : a)),
                });
              }
              return (
                <div key={i}>
                  <div className="line">
                    {r.k === 1 && (
                      <label>
                        商品名稱
                        <input
                          required
                          maxLength={80}
                          value={it.name}
                          onChange={(e) => update({ name: e.target.value })}
                        />
                      </label>
                    )}
                    <label>
                      金額（元）
                      <input
                        required
                        type="number"
                        inputMode="numeric"
                        min={r.k === 4 ? -999999999 : 1}
                        max={999999999}
                        value={r.k === 4 ? it.amount : it.amount || ""}
                        onChange={(e) => update({ amount: +e.target.value })}
                      />
                    </label>
                    {r.items.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          patch({ items: r.items.filter((a) => a !== it) })
                        }
                      >
                        <X />
                      </button>
                    )}
                  </div>
                  {r.k === 1 && (
                    <div className="common">
                      <small>常買</small>
                      {common.map((name) => (
                        <button
                          type="button"
                          key={name}
                          aria-pressed={it.name === name}
                          onClick={(e) => {
                            update({ name });
                            e.currentTarget.parentElement?.previousElementSibling
                              ?.querySelector<HTMLInputElement>(
                                "input[type=number]",
                              )
                              ?.focus();
                          }}
                        >
                          {name}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
            {r.k === 1 && (
              <button
                type="button"
                disabled={r.items.length >= 50}
                onClick={() =>
                  patch({ items: [...r.items, { name: "", amount: 0 }] })
                }
              >
                ＋ 加一項商品
              </button>
            )}
            {r.k !== 4 ? (
              <label>
                日期
                <input
                  required
                  type="date"
                  max="9999-12-31"
                  value={r.date.slice(0, 10)}
                  onChange={(e) => {
                    const day = e.target.value;
                    const time =
                      r.date.slice(10) ||
                      rows.find((x) => x.id === r.id)?.date.slice(10) ||
                      now().slice(10);
                    patch({ date: day ? day + time : "" });
                  }}
                />
              </label>
            ) : (
              <button
                type="button"
                onClick={() =>
                  patch({ items: [{ name: "", amount: -r.items[0].amount }] })
                }
              >
                切換正負號
              </button>
            )}
            {!r.k && (
              <label>
                收款方式
                <select
                  value={r.method}
                  onChange={(e) => patch({ method: e.target.value })}
                >
                  <option value="">未指定</option>
                  <option>現金</option>
                  <option>轉帳</option>
                  <option>其他</option>
                </select>
              </label>
            )}
            {r.k === 1 && (
              <>
                <label>
                  店家或平台
                  <input
                    maxLength={120}
                    value={r.shop}
                    onChange={(e) => patch({ shop: e.target.value })}
                  />
                </label>
                <label>
                  商品網址
                  <input
                    type="url"
                    pattern="https?://.+"
                    maxLength={1500}
                    value={r.url}
                    onChange={(e) => patch({ url: e.target.value })}
                  />
                </label>
              </>
            )}
            {r.k === 2 && (
              <label>
                原始代購
                <select
                  value={r.ref}
                  onChange={(e) => patch({ ref: e.target.value })}
                >
                  <option value="">不關聯</option>
                  {r.ref && !tx.some((a) => a.id === r.ref) && (
                    <option value={r.ref}>原紀錄已移除</option>
                  )}
                  {tx
                    .filter((a) => a.k === 1)
                    .reverse()
                    .map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.date.slice(0, 10)} {title(a)} {money(-a.value)}
                      </option>
                    ))}
                </select>
              </label>
            )}
            <label>
              備註
              <input
                maxLength={500}
                value={r.note}
                onChange={(e) => patch({ note: e.target.value })}
              />
            </label>
            {r.k === 1 && (
              <Picture
                photos={photos}
                pic={r.pic}
                lock={lock}
                onChange={(pic) => {
                  if (r.pic && !rows.some((v) => v.pic === r.pic))
                    photos.remove(r.pic);
                  patch({ pic });
                }}
              />
            )}
            <button disabled={loading} className="primary">
              儲存　{signed(delta(r))} 元
            </button>
            {r.rev && r.k !== 4 && (
              <button
                type="button"
                className="red"
                onClick={() =>
                  confirm("確定刪除這筆紀錄？") && save({ ...r, deleted: true })
                }
              >
                刪除紀錄
              </button>
            )}
          </form>
        </dialog>
      )}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(
  <Gate>
    {(user, logout) => <App key={user} user={user} logout={logout} />}
  </Gate>,
);
