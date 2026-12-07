import { useState } from "react";
import { showPercent } from "./formatMetrics";
import { measureOpportunities } from "./metrics";
import { calendarDays, monthPerformance, monthStart, shiftMonth } from "./performance";
import MissedOpportunityHistory from "./MissedOpportunityHistory";

const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthLabel = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const dateLabel = new Intl.DateTimeFormat("en-US", { dateStyle: "full", timeZone: "UTC" });

export default function ExecutionCalendar({ byDay, date, today, onSelectDate, reasons, onPreview, onEdit }) {
  const [month, setMonth] = useState(() => monthStart(date || today));
  const monthStats = monthPerformance(byDay, month);
  const selected = date.startsWith(month.slice(0, 7)) ? date : "";
  const days = calendarDays(month);
  const displayedDays = selected ? [selected] : days.filter((day) => day.startsWith(month.slice(0, 7))).reverse();
  const displayedMisses = displayedDays.flatMap((day) => (byDay.get(day) ?? []).filter((row) => row.status === "MISSED"));
  const monthName = monthLabel.format(new Date(`${month}T00:00:00Z`));

  function moveMonth(offset) {
    setMonth((value) => shiftMonth(value, offset));
    onSelectDate("");
  }

  return (
    <div className="space-y-4">
      <section aria-labelledby="execution-calendar-title" className="ui-panel p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="execution-calendar-title" className="text-base font-semibold">Execution calendar</h2>
            <p className="mt-1 text-sm text-mist tabular-nums">
              {monthStats.valid ? `${showPercent(monthStats.executionRate)} taken · ${monthStats.executed} of ${monthStats.valid} valid setups · ${monthStats.missed} missed` : "No classified valid setups this month"}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="ui-button min-h-11 px-3 text-sm"
              onClick={() => { setMonth(monthStart(today)); onSelectDate(today); }}>Today</button>
            <button type="button" className="ui-button h-11 w-11 p-0" aria-label="Previous month"
              onClick={() => moveMonth(-1)}>‹</button>
            <button type="button" className="ui-button h-11 w-11 p-0" aria-label="Next month"
              onClick={() => moveMonth(1)}>›</button>
          </div>
        </div>
        <h3 className="mt-4 text-sm font-semibold" aria-live="polite">{monthName} <span className="font-normal text-mist">· ET</span></h3>
        <div className="mt-2 grid grid-cols-7 border-b border-l border-[var(--line)]">
          {weekdayLabels.map((label) => <div key={label} className="border-r border-t border-[var(--line)] py-2 text-center text-xs text-mist">{label}</div>)}
          {days.map((day) => {
            const inMonth = day.startsWith(month.slice(0, 7));
            if (!inMonth) return <div key={day} aria-hidden="true" className="border-r border-t border-[var(--line)] bg-white/[0.02]" />;
            const opportunities = byDay.get(day) ?? [];
            const stats = measureOpportunities(opportunities);
            const details = stats.missed ? `${stats.missed} missed, ${showPercent(stats.executionRate)} taken` : "No missed opportunities";
            return (
              <button type="button" key={day} aria-pressed={day === selected} aria-current={day === today ? "date" : undefined}
                aria-label={`${dateLabel.format(new Date(`${day}T00:00:00Z`))}, ${details}`}
                onClick={() => onSelectDate(day === selected ? "" : day)}
                className={`relative flex min-h-16 min-w-0 flex-col items-center border-r border-t border-[var(--line)] px-0.5 py-1 tabular-nums hover:bg-white/5 focus-visible:z-10 sm:items-start sm:px-2
                  ${day === selected ? "bg-white/[0.06] after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-mint" : ""}`}>
                <span className={`block text-xs ${day === today ? "font-bold text-mint" : ""}`}>{Number(day.slice(-2))}</span>
                {stats.missed > 0 && (
                  <>
                    <span className="mt-1 text-xs font-semibold text-amber sm:text-sm">{stats.missed} missed</span>
                    <span className="text-xs text-mint">{Math.round(stats.executionRate)}%</span>
                  </>
                )}
              </button>
            );
          })}
        </div>
        <p className="mt-2 text-xs text-mist">
          Percentages show the share of valid setups taken that day.
        </p>
      </section>
      <MissedOpportunityHistory key={selected || month} rows={displayedMisses} reasons={reasons} onEdit={onEdit} onPreview={onPreview}
        title={selected ? `Missed on ${dateLabel.format(new Date(`${selected}T00:00:00Z`))}` : `Missed in ${monthName}`} />
    </div>
  );
}
