import { useState } from "react";
import { showPercent } from "./formatMetrics";
import { measureOpportunities } from "./metrics";
import { calendarDays, monthPerformance, monthStart, shiftMonth } from "./performance";
import { opportunityTone } from "./opportunityColors";
import SetupMixBar from "./SetupMixBar";

const weekdayLabels = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const monthLabel = new Intl.DateTimeFormat("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
const dateLabel = new Intl.DateTimeFormat("en-US", { dateStyle: "full", timeZone: "UTC" });

export default function ExecutionCalendar({ byDay, date, today, onSelectDate, onOpenLog }) {
  const [month, setMonth] = useState(() => monthStart(date || today));
  const monthStats = monthPerformance(byDay, month);
  const selected = date.startsWith(month.slice(0, 7)) ? date : "";
  const dayStats = selected ? measureOpportunities(byDay.get(selected) ?? []) : null;

  return (
    <section aria-labelledby="execution-calendar-title" className="ui-panel p-4 sm:p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 id="execution-calendar-title" className="text-base font-semibold">Execution calendar</h2>
          <p className="mt-1 text-sm text-mist tabular-nums">
            {monthStats.valid ? `${showPercent(monthStats.executionRate)} executed · ${monthStats.executed} of ${monthStats.valid} valid setups` : "No classified valid setups this month"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" className="ui-button min-h-11 px-3 text-sm"
            onClick={() => { setMonth(monthStart(today)); onSelectDate(today); }}>Today</button>
          <button type="button" className="ui-button h-11 w-11 p-0" aria-label="Previous month"
            onClick={() => setMonth((value) => shiftMonth(value, -1))}>‹</button>
          <button type="button" className="ui-button h-11 w-11 p-0" aria-label="Next month"
            onClick={() => setMonth((value) => shiftMonth(value, 1))}>›</button>
        </div>
      </div>
      <h3 className="mt-4 text-sm font-semibold" aria-live="polite">{monthLabel.format(new Date(`${month}T00:00:00Z`))} <span className="font-normal text-mist">· ET</span></h3>
      <div className="mt-2 grid grid-cols-7 border-b border-l border-[var(--line)]">
        {weekdayLabels.map((label) => <div key={label} className="border-r border-t border-[var(--line)] py-2 text-center text-xs text-mist">{label}</div>)}
        {calendarDays(month).map((day) => {
          const inMonth = day.startsWith(month.slice(0, 7));
          if (!inMonth) return <div key={day} aria-hidden="true" className="border-r border-t border-[var(--line)] bg-white/[0.02]" />;
          const opportunities = byDay.get(day) ?? [];
          const stats = measureOpportunities(opportunities);
          const details = stats.valid ? `${showPercent(stats.executionRate)} executed, ${stats.executed} taken, ${stats.missed} missed`
            : opportunities.length ? `${opportunities.length} logged, no classified valid setups` : "No opportunities";
          return (
            <button type="button" key={day} aria-pressed={day === selected} aria-current={day === today ? "date" : undefined}
              aria-label={`${dateLabel.format(new Date(`${day}T00:00:00Z`))}, ${details}`}
              onClick={() => onSelectDate(day)}
              className={`relative flex min-h-16 min-w-0 flex-col items-center border-r border-t border-[var(--line)] px-0.5 py-1 tabular-nums hover:bg-white/5 focus-visible:z-10 sm:items-start sm:px-2
                ${day === selected ? "bg-white/[0.06] after:absolute after:inset-x-0 after:bottom-0 after:h-px after:bg-mint" : ""}`}>
              <span className={`block text-xs ${day === today ? "font-bold text-mint" : ""}`}>{Number(day.slice(-2))}</span>
              {stats.valid ? (
                <>
                  <span className="mt-1 block text-xs font-semibold sm:text-sm">{Math.round(stats.executionRate)}%</span>
                  <span className="block text-xs text-mist">{stats.executed}/{stats.valid}</span>
                  <SetupMixBar className="mt-1 w-full" executionRate={stats.executionRate} />
                </>
              ) : opportunities.length > 0 && <span className="mt-1 block text-xs text-mist">{opportunities.length} logged</span>}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-xs text-mist">
        Each day shows its execution rate and taken / valid count. Bars show{" "}
        <span className={opportunityTone.EXECUTED}>taken</span> and <span className={opportunityTone.MISSED}>missed</span> setups.
      </p>
      {dayStats && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-4">
          <div>
            <h3 className="text-sm font-semibold">{dateLabel.format(new Date(`${selected}T00:00:00Z`))}</h3>
            <p className="mt-1 text-sm text-mist tabular-nums">
              <span className={dayStats.executed ? opportunityTone.EXECUTED : undefined}>{dayStats.executed} taken</span>
              {" · "}<span className={dayStats.missed ? opportunityTone.MISSED : undefined}>{dayStats.missed} missed</span>
              {` · ${dayStats.avoided} avoided · ${dayStats.pending} pending`}
            </p>
            {dayStats.missed > 0 && (
              <p className="mt-1 text-sm text-mist tabular-nums">
                Missed outcomes · <span className={dayStats.winners ? opportunityTone.WIN : undefined}>{dayStats.winners} {dayStats.winners === 1 ? "winner" : "winners"}</span>
                {" · "}<span className={dayStats.losers ? opportunityTone.LOSS : undefined}>{dayStats.losers} {dayStats.losers === 1 ? "loser" : "losers"}</span>
                {` · ${dayStats.breakeven} breakeven · ${dayStats.unknown} unknown`}
              </p>
            )}
          </div>
          <button type="button" className="ui-button min-h-11 px-3 text-sm" onClick={() => onOpenLog(selected)}>Open day in log</button>
        </div>
      )}
    </section>
  );
}
