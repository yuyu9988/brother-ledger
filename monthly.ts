import { blank, type Row, uid } from "./model.ts";
export type Schedule = {
  start: string;
  day: number;
  active: boolean;
  end?: string;
  skipThrough?: string;
  scheduled?: boolean;
};
export type Plan = Row & { monthly: Schedule };
export const isPlan = (row: Row): row is Plan =>
  !!row.monthly && row.deleted && row.k === 1;
function validDay(day: string) {
  return (
    typeof day === "string" &&
    /^20\d\d-(0[1-9]|1[012])-(0[1-9]|[12]\d|3[01])$/.test(day) &&
    new Date(day + "T00:00:00Z").toISOString().slice(0, 10) === day
  );
}
// Older clients only check active. Keep bounded schedules off on those versions.
export const enabled = (m: Schedule) => m.active || m.scheduled === true;
export function schedule(
  m: Schedule,
  on: boolean,
  end = "",
  skipThrough = "",
): Schedule {
  const bounded = !!(end || skipThrough);
  return {
    day: m.day,
    start: m.start,
    active: on && !bounded,
    ...(bounded && on ? { scheduled: true } : {}),
    ...(end ? { end } : {}),
    ...(skipThrough ? { skipThrough } : {}),
  };
}
export function stateOf(m: Schedule, now: string) {
  const day = now.slice(0, 10);
  if (m.end && day > m.end) return "已結束";
  if (!enabled(m)) return "已暫停";
  if (m.skipThrough && day <= m.skipThrough) return "暫停至 " + m.skipThrough;
  if (m.start > day.slice(0, 7)) return "尚未開始";
  return "啟用";
}
export function eligible(m: Schedule, day: string) {
  return (
    enabled(m) &&
    day.slice(0, 7) >= m.start &&
    (!m.end || day <= m.end) &&
    (!m.skipThrough || day > m.skipThrough)
  );
}
export const validSchedule = (m: Schedule) =>
  m &&
  typeof m.start === "string" &&
  /^20\d\d-(0[1-9]|1[012])$/.test(m.start) &&
  Number.isInteger(m.day) &&
  m.day >= 1 &&
  m.day <= 31 &&
  typeof m.active === "boolean" &&
  (m.scheduled === undefined || typeof m.scheduled === "boolean") &&
  (m.end === undefined || (validDay(m.end) && m.end >= m.start + "-01")) &&
  (m.skipThrough === undefined || validDay(m.skipThrough));
export function newPlan(today: string): Plan {
  return {
    ...blank(1),
    deleted: true,
    monthly: {
      day: +today.slice(8, 10),
      start: today.slice(0, 7),
      active: true,
    },
  };
}
function next(month: string) {
  return new Date(Date.UTC(+month.slice(0, 4), +month.slice(5), 1))
    .toISOString()
    .slice(0, 7);
}
export function due(plan: Plan, today: string, seen: Set<string>) {
  const m = plan.monthly;
  const result: { id: string; date: string }[] = [];
  if (!validSchedule(m) || !enabled(m)) return result;
  for (let month = m.start; month <= today.slice(0, 7); month = next(month)) {
    const last = new Date(
      Date.UTC(+month.slice(0, 4), +month.slice(5), 0),
    ).getUTCDate();
    const date = month + "-" + String(Math.min(m.day, last)).padStart(2, "0");
    const id = "monthly-" + plan.id + "-" + month;
    if (date <= today.slice(0, 10) && eligible(m, date) && !seen.has(id))
      result.push({ id, date: date + "T00:00" });
  }
  return result;
}
export function expense(plan: Plan, period: { id: string; date: string }): Row {
  return {
    ...blank(1),
    ...period,
    rev: uid(),
    items: plan.items,
    note: "每月固定花費 · " + period.date.slice(0, 7),
  };
}
export async function postOnce(
  plan: Plan,
  period: { id: string; date: string },
  read: (id: string) => Promise<Row | undefined>,
  create: (row: Row) => void,
) {
  const current = await read(plan.id);
  if (
    !current ||
    !isPlan(current) ||
    current.rev !== plan.rev ||
    !eligible(current.monthly, period.date.slice(0, 10)) ||
    (await read(period.id))
  )
    return false;
  create(expense(current, period));
  return true;
}

// Explicit, one-time catch-up for a finished plan. Never change the schedule.
export function backfill(plan: Plan, rows: Row[], today: string) {
  const m = plan.monthly;
  if (!m.end || m.end >= today.slice(0, 10) || !validSchedule(m)) return [];
  const existing = new Map(rows.map((row) => [row.id, row]));
  const periods = due(
    { ...plan, monthly: schedule(m, true, m.end) },
    m.end,
    new Set(),
  );
  return periods
    .filter((period) => {
      const previous = existing.get(period.id);
      if (previous && !previous.deleted) return false;
      return !rows.some(
        (row) =>
          !row.deleted &&
          row.k === 1 &&
          row.date.slice(0, 7) === period.date.slice(0, 7) &&
          row.items.some(
            (i) =>
              i.name.trim().toLowerCase() ===
                plan.items[0].name.trim().toLowerCase() &&
              i.amount === plan.items[0].amount,
          ),
      );
    })
    .map((period) => ({ ...period, previous: existing.get(period.id) }));
}
