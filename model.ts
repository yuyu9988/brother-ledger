import { validSchedule, type Schedule } from "./monthly.ts";
export const names = [
  "哥哥給錢",
  "幫哥哥買東西",
  "商品退款",
  "退還哥哥現金",
  "期初餘額",
];
export type Row = {
  id: string;
  monthly?: Schedule;
  created?: number;
  k: number;
  date: string;
  items: { name: string; amount: number }[];
  shop: string;
  url: string;
  note: string;
  method: string;
  ref: string;
  pic: string;
  rev: string;
  deleted: boolean;
};
export const now = () =>
  new Date(Date.now() + 28800000).toISOString().slice(0, 16);
export const uid = () => crypto.randomUUID();
export const blank = (k: number): Row => ({
  created: Date.now(),
  id: k === 4 ? "opening" : uid(),
  k,
  date: now(),
  items: [{ name: "", amount: 0 }],
  shop: "",
  url: "",
  note: "",
  method: "",
  ref: "",
  pic: "",
  rev: "",
  deleted: false,
});
export const title = (r: Row) =>
  r.k === 1 ? r.items.map((i) => i.name).join("、") : names[r.k];
export const delta = (r: Row) =>
  r.items.reduce((s, i) => s + i.amount, 0) * (r.k % 2 ? -1 : 1);
export function ledger(rows: Row[]) {
  let balance = 0;
  return rows
    .filter((r) => !r.deleted)
    .sort(
      (a, b) =>
        +(b.k === 4) - +(a.k === 4) ||
        a.date.localeCompare(b.date) ||
        (a.created ?? 0) - (b.created ?? 0) ||
        a.id.localeCompare(b.id),
    )
    .map((r) => ({ ...r, value: delta(r), balance: (balance += delta(r)) }));
}
export const sums = (rows: Row[]) =>
  names.map((_, k) =>
    rows.reduce((s, r) => s + (r.k === k ? Math.abs(delta(r)) : 0), 0),
  );
export const money = (n: number) => n.toLocaleString("en-US");
export const signed = (n: number) =>
  (n > 0 ? "＋" : n < 0 ? "−" : "") + money(Math.abs(n));
export function report(rows: Row[], month: string, start: string, end: string) {
  const data = ledger(rows);
  const from = month ? month + "-01" : start,
    to = month
      ? month +
        "-" +
        new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 0)).getUTCDate()
      : end;
  const opening =
    data.filter((r) => r.k === 4 || r.date < from).at(-1)?.balance ?? 0;
  const part = data.filter(
    (r) => r.k !== 4 && r.date >= from && (!to || r.date.slice(0, 10) <= to),
  );
  const [a, b, c, d] = sums(part);
  const text = [
    "【哥哥的代購帳本】",
    "期間：" + (from || "最早") + " ～ " + (to || "至今"),
    "期初餘額：" + money(opening) + " 元",
    "",
    ...part.map(
      (r) =>
        r.date.slice(0, 10).replaceAll("-", "/") +
        " " +
        title(r) +
        " " +
        signed(r.value) +
        " 元",
    ),
    "",
    "本期收到：" + money(a) + " 元",
    "商品退款：" + money(c) + " 元",
    "本期支出：" + money(b + d) + " 元（含退現 " + money(d) + " 元）",
    "期末餘額：" + money(opening + a + c - b - d) + " 元",
  ].join("\n");
  return { part, text };
}
export function csv(rows: ReturnType<typeof ledger>) {
  return (
    "\uFEFF" +
    [
      [
        "日期",
        "類型",
        "名稱",
        "金額",
        "餘額",
        "店家",
        "備註",
        "方式",
        "網址",
        "商品清單",
        "編號",
        "關聯",
        "附件",
      ],
      ...rows.map((r) => [
        r.date.slice(0, 10),
        names[r.k],
        title(r),
        r.value,
        r.balance,
        r.shop,
        r.note,
        r.method,
        r.url,
        JSON.stringify(r.items),
        r.id,
        r.ref,
        r.pic ? "有" : "無",
      ]),
    ]
      .map((line) =>
        line
          .map((v) =>
            typeof v === "number"
              ? v
              : '"' +
                (/^[\s]*[=+@-]/.test(v) ? "'" : "") +
                v.replaceAll('"', '""') +
                '"',
          )
          .join(","),
      )
      .join("\r\n")
  );
}
export function restore(raw: string, old: Row[]) {
  const { version, rows, photos } = JSON.parse(raw);
  const fail = () => {
    throw Error("備份格式或內容無效");
  };
  if (
    version !== 1 ||
    !Array.isArray(rows) ||
    !photos ||
    typeof photos !== "object" ||
    Array.isArray(photos)
  )
    fail();
  const seen = new Set(old.map((r) => r.id)),
    batch: Row[] = [];
  const valid = (id: string) =>
    typeof id === "string" &&
    /^(?:[a-f0-9-]{36}|monthly-[a-f0-9-]{36}-20[0-9]{2}-(?:0[1-9]|1[012]))$/.test(
      id,
    );
  for (const r of rows as Row[]) {
    if (
      !r ||
      ![0, 1, 2, 3, 4].includes(r.k) ||
      (r.k === 4 ? r.id !== "opening" : !valid(r.id)) ||
      typeof r.deleted !== "boolean" ||
      ![r.date, r.shop, r.note, r.url, r.method, r.pic, r.ref, r.rev].every(
        (x) => typeof x === "string" && x.length <= 1500,
      ) ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(r.date) ||
      new Date(r.date + "Z").toISOString().slice(0, 16) !== r.date ||
      (r.pic && !valid(r.pic)) ||
      (r.ref && !valid(r.ref)) ||
      (r.url && !/^https?:\/\//.test(r.url)) ||
      !Array.isArray(r.items) ||
      !r.items.length ||
      r.items.length > (r.k === 1 ? 50 : 1) ||
      r.items.some(
        (i) =>
          !i ||
          typeof i.name !== "string" ||
          i.name.length > 80 ||
          (r.k === 1 && !i.name.trim()) ||
          !Number.isSafeInteger(i.amount) ||
          Math.abs(i.amount) > 999999999 ||
          (r.k !== 4 && i.amount <= 0),
      )
    )
      fail();
    if (
      r.monthly !== undefined &&
      (!validSchedule(r.monthly) ||
        !r.deleted ||
        r.k !== 1 ||
        r.items.length !== 1 ||
        r.id.startsWith("monthly-"))
    )
      fail();
    if (seen.has(r.id)) continue;
    seen.add(r.id);
    const { id, k, date, shop, note, url, method, pic, ref, deleted } = r;
    batch.push({
      ...(r.monthly
        ? {
            monthly: {
              start: r.monthly.start,
              day: r.monthly.day,
              active: r.monthly.active,
              ...(r.monthly.scheduled ? { scheduled: true } : {}),
              ...(r.monthly.end ? { end: r.monthly.end } : {}),
              ...(r.monthly.skipThrough
                ? { skipThrough: r.monthly.skipThrough }
                : {}),
            },
          }
        : {}),
      ...(Number.isSafeInteger(r.created) ? { created: r.created } : {}),
      id,
      k,
      date,
      shop,
      note,
      url,
      method,
      pic,
      ref,
      deleted,
      items: r.items.map(({ name, amount }) => ({ name, amount })),
      rev: "",
    });
  }
  for (const [key, v] of Object.entries(photos))
    if (
      !valid(key) ||
      typeof v !== "string" ||
      v.length > 5000000 ||
      !/^data:image\/jpeg;base64,\/9j\/[a-z0-9+/=]+$/i.test(v) ||
      !rows.some((r: Row) => r.pic === key)
    )
      fail();
  return {
    batch,
    photos: photos as Record<string, string>,
    skipped: rows.length - batch.length,
  };
}

export function frequent(rows: Row[]) {
  const counts = new Map<string, number>();
  for (const r of [...rows].reverse()) {
    if (r.deleted || r.k !== 1 || r.id.startsWith("monthly-")) continue;
    for (const item of r.items) {
      const name = item.name.trim();
      if (name && name !== "早餐")
        counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  const popular = [...counts]
    .filter(([, count]) => count >= 2)
    .sort((a, b) => b[1] - a[1])
    .map(([name]) => name);
  return [...new Set(["飲料", ...popular, "便當", "零食", "生活用品"])].slice(
    0,
    8,
  );
}
