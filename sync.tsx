import { stateOf, isPlan, due, postOnce, expense } from "./monthly.ts";
import { now } from "./model.ts";
import { useEffect, useState } from "react";
import { initializeApp } from "firebase/app";
import {
  getAuth,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
} from "firebase/auth";
import {
  getFirestore,
  collection,
  doc,
  onSnapshot,
  runTransaction,
} from "firebase/firestore";
import { openDB } from "idb";
import { type Row, title, delta, uid } from "./model.ts";
import { Wallet } from "lucide-react";
const config = import.meta.env.VITE_FIREBASE_CONFIG;
const settings = config ? JSON.parse(config) : null;
const app = settings?.ownerUid ? initializeApp(settings) : null;
const auth = app && getAuth(app),
  db = app && getFirestore(app);
const demo =
  import.meta.env.DEV &&
  !app &&
  ["localhost", "127.0.0.1"].includes(location.hostname);
export function Gate({
  children,
}: {
  children: (user: string, logout: () => void) => React.ReactNode;
}) {
  const [user, set] = useState(demo ? sessionStorage.demo || "" : ""),
    [error, msg] = useState("");
  useEffect(() => {
    if (auth)
      return onAuthStateChanged(auth, (u) => {
        if (u && u.uid !== settings.ownerUid) {
          msg("此帳號沒有使用權限");
          signOut(auth!);
          set("");
        } else set(u?.uid ?? "");
      });
  }, []);
  if (user)
    return children(user, () => {
      if (auth) signOut(auth);
      else {
        sessionStorage.removeItem("demo");
        set("");
      }
    });
  return (
    <main className="login">
      <section>
        <i>
          <Wallet />
        </i>
        <img width="160" src="./wallet.svg" />
        <h1>哥哥的代購帳本</h1>
        <p>記錄每筆代購，隨時查看餘額</p>
        {auth ? (
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              const data = new FormData(e.currentTarget);
              try {
                await signInWithEmailAndPassword(
                  auth,
                  String(data.get("email")),
                  String(data.get("password")),
                );
              } catch {
                msg("登入失敗，請檢查帳密與網路");
              }
            }}
          >
            <input
              name="email"
              placeholder="電子郵件"
              type="email"
              required
              autoComplete="username"
            />
            <input
              name="password"
              placeholder="密碼"
              type="password"
              required
              autoComplete="current-password"
            />
            <button className="primary">登入</button>
            {error}
          </form>
        ) : demo ? (
          <>
            <button
              className="primary"
              onClick={() => {
                sessionStorage.demo = "demo";
                set("demo");
              }}
            >
              登入本機測試帳號
            </button>
            <p>僅供測試，無密碼保護，請勿輸入真實資料。</p>
          </>
        ) : (
          <p>尚未設定 Firebase，請依 README 完成設定。</p>
        )}
      </section>
    </main>
  );
}
type Entry = { row: Row; base?: string; remote?: Row | null };
export function useBook(user: string) {
  const [entries, set] = useState<Entry[]>([]),
    [status, statusSet] = useState("載入中"),
    [ready, R] = useState(false);
  const store = () =>
    openDB("brother-" + user, 1, {
      upgrade(d) {
        d.createObjectStore("rows");
        d.createObjectStore("photos");
      },
    });
  const [local] = useState(store);
  const photos = {
    get: async (key: string) => (await local).get("photos", key),
    put: async (key: string, value: string) =>
      (await local).put("photos", value, key),
    remove: async (key: string) => (await local).delete("photos", key),
  };
  async function change(fn: (all: Map<string, Entry>) => void) {
    const d = await local,
      t = d.transaction("rows", "readwrite");
    const before: Entry[] = await t.store.getAll();
    const map = new Map(before.map((e) => [e.row.id, e]));
    fn(map);
    for (const e of before)
      if (!map.has(e.row.id)) await t.store.delete(e.row.id);
    const old = new Set(before);
    for (const e of map.values())
      if (!old.has(e)) await t.store.put(e, e.row.id);
    await t.done;
    set((prev) =>
      prev.length === map.size &&
      prev.every((e) => {
        const v = map.get(e.row.id);
        return (
          v &&
          v.row.rev === e.row.rev &&
          v.base === e.base &&
          v.remote?.rev === e.remote?.rev &&
          !!(v.remote === null) === !!(e.remote === null)
        );
      })
        ? prev
        : [...map.values()],
    );
    R(true);
  }
  async function write(batch: Row[], resolve = false) {
    const saved: Row[] = [];
    await change((map) => {
      for (const row of batch) {
        const prev = map.get(row.id);
        if (
          (prev?.row.rev ?? "") !== row.rev ||
          (!resolve && prev?.remote !== undefined)
        )
          throw Error("此紀錄已變更，請關閉後重新確認");
        const next = { ...row, rev: uid() };
        saved.push(next);
        map.set(row.id, {
          row: next,
          base: db
            ? resolve
              ? (prev?.remote?.rev ?? "")
              : (prev?.base ?? row.rev)
            : undefined,
        });
      }
    });
    window.dispatchEvent(new Event("ledger-write"));
    return saved;
  }
  const [retry, tick] = useState(0);
  useEffect(() => {
    let closed = false,
      running = false,
      fresh = false,
      failed = false;
    const col = db && collection(db, "users", user, "rows");
    function fail() {
      failed = true;
      statusSet(navigator.onLine ? "同步失敗" : "離線");
    }
    async function flush() {
      if (running || closed) return;
      if (!db || !col) {
        await change((map) => {
          const seen = new Set(map.keys());
          for (const { row } of [...map.values()])
            if (isPlan(row))
              for (const period of due(row, now(), seen))
                map.set(period.id, { row: expense(row, period) });
        });
        statusSet("測試帳號");
        return;
      }
      if (!navigator.onLine) {
        statusSet("離線");
        return;
      }
      running = true;
      try {
        while (!closed) {
          const all: Entry[] = await (await local).getAll("rows");
          const task = all.find(
            (e) => e.base !== undefined && e.remote === undefined,
          );
          if (!task) {
            // Only process confirmed plans after pending edits and imported rows.
            if (fresh && !failed && !all.some((e) => e.remote !== undefined)) {
              const seen = new Set(all.map((e) => e.row.id));
              for (const { row } of all) {
                if (!isPlan(row)) continue;
                for (const period of due(row, now(), seen)) {
                  if (closed || !navigator.onLine) return;
                  statusSet("同步中");
                  const ref = doc(col, period.id);
                  await runTransaction(db, (tx) =>
                    postOnce(
                      row,
                      period,
                      async (id) =>
                        (await tx.get(doc(col, id))).data() as Row | undefined,
                      (value) => {
                        tx.set(ref, value);
                      },
                    ),
                  );
                }
              }
            }
            statusSet(
              failed
                ? "同步失敗"
                : all.some((e) => e.remote !== undefined)
                  ? "版本衝突"
                  : fresh
                    ? "已同步"
                    : "同步中",
            );
            break;
          }
          statusSet("同步中");
          const ref = doc(col, task.row.id);
          const result = await runTransaction(db, async (tx) => {
            const remote = (await tx.get(ref)).data() as Row | undefined;
            if (remote?.rev === task.row.rev) return true;
            if ((remote?.rev ?? "") !== task.base) return remote ?? null;
            tx.set(ref, task.row);
            return true;
          });
          await change((map) => {
            const latest = map.get(task.row.id);
            if (!latest || latest.base !== task.base) return;
            map.set(
              task.row.id,
              result === true
                ? {
                    row: latest.row,
                    base:
                      latest.row.rev === task.row.rev
                        ? undefined
                        : task.row.rev,
                  }
                : { ...latest, remote: result },
            );
          });
        }
      } catch {
        fail();
      } finally {
        running = false;
      }
    }
    change(() => {})
      .then(flush)
      .catch(fail);
    const unsub =
      col &&
      onSnapshot(
        col,
        { includeMetadataChanges: true },
        (snap) => {
          if (snap.metadata.fromCache || snap.metadata.hasPendingWrites) return;
          fresh = true;
          failed = false;
          change((map) => {
            for (const [key, e] of map)
              if (e.base === undefined) map.delete(key);
            for (const d of snap.docs)
              if (!map.has(d.id)) map.set(d.id, { row: d.data() as Row });
          })
            .then(flush)
            .catch(fail);
        },
        fail,
      );
    const refresh = () => tick((x) => x + 1);
    const timer = setInterval(() => {
      if (failed && navigator.onLine) refresh();
      else if (!document.hidden)
        change(() => {})
          .then(flush)
          .catch(fail);
    }, 5000);
    window.addEventListener("ledger-write", flush);
    window.addEventListener("online", refresh);
    window.addEventListener("offline", refresh);
    return () => {
      closed = true;
      unsub?.();
      clearInterval(timer);
      window.removeEventListener("ledger-write", flush);
      window.removeEventListener("online", refresh);
      window.removeEventListener("offline", refresh);
    };
  }, [retry]);
  const conflict = entries.find((e) => e.remote !== undefined);
  const describe = (r?: Row | null) =>
    r && isPlan(r)
      ? [
          r.items[0].name,
          r.items[0].amount + " 元",
          r.monthly.start + " 起",
          r.monthly.day + " 日",
          stateOf(r.monthly, now()),
          r.monthly.end ? "結束日 " + r.monthly.end : "",
        ].join(" ")
      : !r || r.deleted
        ? "已刪除"
        : [
            title(r),
            delta(r) + " 元",
            r.date.slice(0, 10),
            r.shop,
            r.note,
            r.method,
            r.url,
            r.ref,
            r.pic,
          ].join(" ");
  const warning = conflict && (
    <section>
      <h3>此筆資料有兩個版本</h3>
      <p>本機　{describe(conflict.row)}</p>
      <p>雲端　{describe(conflict.remote)}</p>
      <button onClick={() => write([conflict.row], true).catch(alert)}>
        保留本機版本
      </button>
      <button
        onClick={() =>
          change((map) => {
            if (map.get(conflict.row.id)?.row.rev !== conflict.row.rev) return;
            conflict.remote
              ? map.set(conflict.row.id, { row: conflict.remote })
              : map.delete(conflict.row.id);
          }).catch(alert)
        }
      >
        採用雲端版本
      </button>
    </section>
  );
  return {
    rows: entries.map((e) => e.row),
    write,
    ready,
    photos,
    warning,
    status:
      status === "已同步" && entries.some((e) => e.base !== undefined)
        ? "同步中"
        : status,
  };
}
