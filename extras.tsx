import { useState, useEffect } from "react";
import {
  type Row,
  report,
  restore,
  csv,
  money,
  names,
  sums,
  uid,
  now,
} from "./model.ts";
import type { useBook } from "./sync";
type Book = ReturnType<typeof useBook>;
function download(name: string, data: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([data], {
      type: name.endsWith("csv")
        ? "text/csv;charset=utf-8"
        : "application/json",
    }),
  );
  a.download = "代購帳本-" + now().slice(0, 10) + "." + name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
export function Stats({ rows }: { rows: Row[] }) {
  const [month, M] = useState(now().slice(0, 7)),
    [start, S] = useState(""),
    [end, E] = useState("");
  const { text, part } = report(rows, month, start, end);
  const balances = part.map((r) => r.balance);
  const low = Math.min(0, ...balances),
    high = Math.max(0, ...balances);
  const y = (n: number) => 95 - (90 * (n - low)) / (high - low || 1);
  return (
    <>
      <section>
        <h3>收支統計</h3>
        <div className="dates">
          <label>
            月份
            <input
              type="month"
              value={month}
              onChange={(e) => {
                M(e.target.value);
                S("");
                E("");
              }}
            />
          </label>
          <label>
            起日
            <input
              type="date"
              value={start}
              onChange={(e) => {
                S(e.target.value);
                M("");
              }}
            />
          </label>
          <label>
            迄日
            <input
              type="date"
              value={end}
              onChange={(e) => {
                E(e.target.value);
                M("");
              }}
            />
          </label>
          <button
            onClick={() => {
              S("");
              E("");
              M("");
            }}
          >
            全部
          </button>
        </div>
        {start > end && end ? (
          <p>迄日必須在起日之後</p>
        ) : (
          <>
            {sums(part)
              .slice(0, 4)
              .map((n, i) => (
                <p className="metric" key={i}>
                  {names[i]}
                  <b className={i % 2 ? "red" : "green"}>{money(n)}</b>
                </p>
              ))}
            {part.length > 0 && (
              <>
                <h3>交易後餘額</h3>
                <svg viewBox="0 0 320 100" width="100%">
                  <path
                    d={"M0 " + y(0) + "H320"}
                    stroke="currentColor"
                    opacity=".25"
                  />
                  <polyline
                    fill="none"
                    stroke="var(--green)"
                    strokeWidth="2.5"
                    points={balances
                      .map((n, i) =>
                        [4 + (i * 312) / (balances.length - 1 || 1), y(n)].join(
                          ",",
                        ),
                      )
                      .join(" ")}
                  />
                  {balances.map((n, i) => (
                    <circle
                      key={i}
                      fill="var(--green)"
                      cx={4 + (i * 312) / (balances.length - 1 || 1)}
                      cy={y(n)}
                      r={2.5}
                    >
                      <title>
                        {part[i].date.slice(0, 10)}　{money(n)}
                      </title>
                    </circle>
                  ))}
                </svg>
                <small>
                  {part[0].date.slice(0, 10)} ～{" "}
                  {part.at(-1)!.date.slice(0, 10)}　{money(balances[0])} →{" "}
                  {money(balances.at(-1)!)}
                </small>
              </>
            )}
          </>
        )}
      </section>
      {!(end && start > end) && (
        <section>
          <h3>對帳單</h3>
          <textarea
            readOnly
            rows={12}
            value={text}
            onFocus={(e) => e.target.select()}
          />
          <div className="tools">
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(text);
                  alert("已複製");
                } catch {
                  alert("請點帳單文字手動複製");
                }
              }}
            >
              複製文字
            </button>
            <button
              onClick={() =>
                navigator.share
                  ? navigator.share({ text }).catch(() => {})
                  : alert("此瀏覽器請改用複製文字")
              }
            >
              系統分享
            </button>
            <button
              onClick={() => {
                if (confirm("將帳單文字傳給 LINE 以選擇收件人？"))
                  location.href =
                    "https://line.me/R/share?text=" + encodeURIComponent(text);
              }}
            >
              分享至 LINE
            </button>
            <button onClick={() => download("csv", csv(part))}>匯出 CSV</button>
          </div>
        </section>
      )}
    </>
  );
}
export function Backup({ book }: { book: Book }) {
  const { rows, photos, write } = book;
  const [theme, set] = useState(localStorage.theme || "auto");
  useEffect(() => {
    const media = matchMedia("(prefers-color-scheme: dark)");
    function apply() {
      localStorage.theme = theme;
      document.documentElement.dataset.theme =
        theme === "auto" ? (media.matches ? "dark" : "light") : theme;
    }
    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);
  return (
    <section>
      <label>
        外觀
        <select value={theme} onChange={(e) => set(e.target.value)}>
          <option value="auto">跟隨系統</option>
          <option value="light">淺色</option>
          <option value="dark">深色</option>
        </select>
      </label>
      <h3>備份與還原</h3>
      <p>附件僅存本機，未跨裝置同步。請在原裝置匯出，妥善保管未加密的備份。</p>
      <button
        onClick={async () => {
          try {
            const images: Record<string, string> = {};
            let missing = 0;
            for (const r of rows)
              if (r.pic) {
                const v = await photos.get(r.pic);
                if (v) images[r.pic] = v;
                else missing++;
              }
            if (!missing || confirm("本機缺少 " + missing + " 筆附件，繼續？"))
              download(
                "json",
                JSON.stringify({ version: 1, rows, photos: images }),
              );
          } catch (e) {
            alert(String(e));
          }
        }}
      >
        匯出 JSON 完整備份
      </button>
      <label>
        匯入 JSON（相同編號略過）
        <input
          type="file"
          accept=".json"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            try {
              const data = restore(await f.text(), rows);
              if (
                !confirm(
                  "新增 " +
                    data.batch.length +
                    " 筆，略過 " +
                    data.skipped +
                    " 筆，補回缺少的附件？",
                )
              )
                return;
              for (const [key, v] of Object.entries(data.photos))
                if (!(await photos.get(key))) await photos.put(key, v);
              await write(data.batch);
              alert("匯入完成");
            } catch (err) {
              alert(String(err));
            }
          }}
        />
      </label>
    </section>
  );
}
export function Picture({
  pic,
  photos,
  onChange,
  lock,
}: {
  pic: string;
  photos: Book["photos"];
  onChange: (v: string) => void;
  lock: (v: boolean) => void;
}) {
  const [src, set] = useState(""),
    [large, L] = useState(false);
  useEffect(() => {
    if (pic) photos.get(pic).then((v) => set(v || ""));
    else set("");
  }, [pic]);
  return (
    <>
      <label>
        收據或截圖（僅存本機，未同步）
        <input
          type="file"
          accept="image/*"
          onChange={async (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (!f) return;
            lock(true);
            const url = URL.createObjectURL(f);
            try {
              const img = new Image();
              img.src = url;
              await img.decode();
              const c = document.createElement("canvas"),
                scale = Math.min(1, 1500 / Math.max(img.width, img.height));
              c.width = Math.round(img.width * scale);
              c.height = Math.round(img.height * scale);
              c.getContext("2d")!.drawImage(img, 0, 0, c.width, c.height);
              const id = uid();
              await photos.put(id, c.toDataURL("image/jpeg", 0.78));
              onChange(id);
            } catch {
              alert("無法儲存圖片，請檢查格式及剩餘空間");
            } finally {
              lock(false);
              URL.revokeObjectURL(url);
            }
          }}
        />
      </label>
      {pic && (
        <>
          {src ? (
            <button type="button" onClick={() => L(!large)}>
              <img
                width={large ? "100%" : "100"}
                src={src}
                alt="點擊切換大小"
              />
            </button>
          ) : (
            <small>本裝置沒有此附件</small>
          )}
          <button type="button" onClick={() => onChange("")}>
            移除附件
          </button>
        </>
      )}
    </>
  );
}
