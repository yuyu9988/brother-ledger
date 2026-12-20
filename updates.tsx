import { useState, useEffect } from "react";
const sw = import.meta.env.PROD ? navigator.serviceWorker : undefined;
const initial = sw?.controller;
let changed = false;
function notify() {
  if (!initial || initial === sw?.controller) return;
  changed = true;
  window.dispatchEvent(new Event("ledger-version"));
}
sw?.addEventListener("controllerchange", notify);
const registration = sw
  ?.register("./sw.js", { updateViaCache: "none" })
  .catch(() => undefined);
async function check() {
  const reg = await registration;
  if (!reg || !navigator.onLine) throw Error();
  await reg.update();
  const worker = reg.installing || reg.waiting || reg.active;
  if (!worker) throw Error();
  if (worker.state !== "activated")
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(reject, 20000);
      function update() {
        if (worker!.state === "activated" || worker!.state === "redundant") {
          clearTimeout(timer);
          worker!.removeEventListener("statechange", update);
          if (worker!.state === "activated") resolve();
          else reject();
        }
      }
      worker.addEventListener("statechange", update);
      update();
    });
  notify();
}
let lastCheck = 0;
function checkVisible() {
  if (!document.hidden && Date.now() - lastCheck > 60000) {
    lastCheck = Date.now();
    check().catch(() => {});
  }
}
if (sw) {
  document.addEventListener("visibilitychange", checkVisible);
  window.addEventListener("online", checkVisible);
  window.addEventListener("pageshow", checkVisible);
}
export function UpdateNotice() {
  const [show, set] = useState(changed);
  useEffect(() => {
    const onUpdate = () => set(true);
    window.addEventListener("ledger-version", onUpdate);
    if (changed) onUpdate();
    return () => window.removeEventListener("ledger-version", onUpdate);
  }, []);
  return show ? (
    <section>
      <button onClick={() => location.reload()}>
        新版已下載，點此重新載入
      </button>
    </section>
  ) : null;
}
export function UpdateButton() {
  const [busy, set] = useState(false);
  return (
    <div>
      <small>帳本版本 1.2.1</small>
      <button
        disabled={busy}
        onClick={async () => {
          set(true);
          try {
            await check();
            if (
              confirm(
                changed
                  ? "新版已下載，立即重新載入？"
                  : "更新檢查完成，要重新載入帳本嗎？",
              )
            )
              location.reload();
          } catch {
            alert("無法檢查更新，請確認網路連線後再試。");
          } finally {
            set(false);
          }
        }}
      >
        {busy ? "檢查中…" : "檢查更新"}
      </button>
    </div>
  );
}
