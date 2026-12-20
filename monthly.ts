import { blank, type Row, uid } from "./model.ts";
export type Schedule = { start: string; day: number; active: boolean };
export type Plan = Row & { monthly: Schedule };
export const isPlan = (row: Row): row is Plan =>
  !!row.monthly && row.deleted && row.k === 1;
export const validSchedule = (m: Schedule) =>
  m &&
  typeof m.start === "string" &&
  /^20\d\d-(0[1-9]|1[012])$/.test(m.start) &&
  Number.isInteger(m.day) &&
  m.day >= 1 &&
  m.day <= 31 &&
  typeof m.active === "boolean";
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
  if (!validSchedule(m) || !m.active) return result;
  for (let month = m.start; month <= today.slice(0, 7); month = next(month)) {
    const last = new Date(
      Date.UTC(+month.slice(0, 4), +month.slice(5), 0),
    ).getUTCDate();
    const date = month + "-" + String(Math.min(m.day, last)).padStart(2, "0");
    const id = "monthly-" + plan.id + "-" + month;
    if (date <= today.slice(0, 10) && !seen.has(id))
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
    !current.monthly.active ||
    (await read(period.id))
  )
    return false;
  create(expense(current, period));
  return true;
}
