import { shiftDayKey } from "../../utils/marketCalendar.js";
import { measureOpportunities } from "./metrics.js";

const marketDate = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York", year: "numeric", month: "2-digit", day: "2-digit"
});

export function getMarketDayKey(date) {
  const parts = Object.fromEntries(marketDate.formatToParts(new Date(date)).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}`;
}

export function groupByTradingDay(opportunities) {
  const byDay = new Map();
  for (const opportunity of opportunities) {
    const day = getMarketDayKey(opportunity.identifiedAt);
    if (!byDay.has(day)) byDay.set(day, []);
    byDay.get(day).push(opportunity);
  }
  return byDay;
}

// Trade history owns the taken count and entry time. A legacy log can supply annotations for its trade.
export function performanceRows(opportunities, trades) {
  const firstOpportunity = opportunities.reduce(
    (first, row) => first == null || row.identifiedAt < first ? row.identifiedAt : first,
    null
  );
  if (firstOpportunity == null) return { startDay: null, rows: [] };
  const startDay = getMarketDayKey(firstOpportunity);
  const manual = [];
  const annotations = new Map();
  for (const row of opportunities) {
    if (row.status !== "EXECUTED") manual.push(row);
    else if (row.trade && !annotations.has(row.trade.id)) annotations.set(row.trade.id, row);
  }
  const taken = trades
    .filter(({ entryDate }) => getMarketDayKey(entryDate) >= startDay)
    .map((trade) => ({
      ...annotations.get(trade.id),
      status: "EXECUTED",
      identifiedAt: trade.entryDate,
      id: trade.id
    }));
  const rows = [...manual, ...taken].sort((a, b) => b.identifiedAt.localeCompare(a.identifiedAt) || b.id.localeCompare(a.id));
  return { startDay, rows };
}

export function monthStart(day) {
  return `${day.slice(0, 7)}-01`;
}

export function shiftMonth(day, offset) {
  const date = new Date(`${monthStart(day)}T00:00:00Z`);
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 10);
}

function weekStart(day) {
  const offset = (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
  return shiftDayKey(day, -offset);
}

export function calendarDays(month) {
  const days = [];
  const nextMonth = shiftMonth(month, 1);
  const lastDay = shiftDayKey(nextMonth, -1);
  const end = shiftDayKey(weekStart(lastDay), 6);
  for (let day = weekStart(month); day <= end; day = shiftDayKey(day, 1)) days.push(day);
  return days;
}

function opportunitiesBetween(byDay, first, last) {
  const rows = [];
  for (let day = last; day >= first; day = shiftDayKey(day, -1)) {
    const entries = byDay.get(day);
    if (entries) rows.push(...entries);
  }
  return rows;
}

export function monthPerformance(byDay, month) {
  return measureOpportunities(opportunitiesBetween(byDay, month, shiftDayKey(shiftMonth(month, 1), -1)));
}

export function performancePeriods(byDay, through, granularity, count = 8) {
  const start = granularity === "monthly" ? monthStart : granularity === "weekly" ? weekStart : (day) => day;
  const shift = granularity === "monthly" ? shiftMonth
    : (day, offset) => shiftDayKey(day, offset * (granularity === "weekly" ? 7 : 1));
  const latest = start(through);

  return Array.from({ length: count }, (_, index) => {
    const first = shift(latest, -index);
    const last = index ? shiftDayKey(shift(first, 1), -1) : through;
    return { first, last, ...measureOpportunities(opportunitiesBetween(byDay, first, last)) };
  });
}
