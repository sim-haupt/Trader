import { useState } from "react";
import { showCentsPerShare, showNumber, showPercent } from "./formatMetrics";
import { measureOpportunities, trainingTarget } from "./metrics";
import { performancePeriods } from "./performance";
import { opportunityTone, resultTone } from "./opportunityColors";
import SetupMixBar from "./SetupMixBar";

const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const fullDate = new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeZone: "UTC" });
const monthLabel = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const granularities = [["daily", "Daily"], ["weekly", "Weekly"], ["monthly", "Monthly"]];

function periodLabel(period, granularity) {
  const first = new Date(`${period.first}T00:00:00Z`);
  if (granularity === "monthly") return monthLabel.format(first);
  const last = new Date(`${period.last}T00:00:00Z`);
  return shortDate.formatRange(first, last);
}

function ExecutionSummary({ id, title, detail, opportunities }) {
  const metrics = measureOpportunities(opportunities);

  return (
    <section aria-labelledby={id} className="ui-panel min-w-0 p-4 sm:p-5">
      <h2 id={id} className="text-base font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-mist">{detail}</p>
      <div className="mt-4">
        <p className="text-sm text-mist">Setup execution rate · {trainingTarget}% target</p>
        <p className="mt-1 text-4xl font-semibold tabular-nums">{showPercent(metrics.executionRate)}</p>
        <SetupMixBar className="my-2" executionRate={metrics.executionRate} showTarget />
        <p className="text-sm text-mist">
          {metrics.valid ? `${metrics.executed} taken from trade history · ${metrics.missed} missed (${showPercent(metrics.missedRate)})` : "No trades or missed setups in this period."}
        </p>
      </div>
      <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-[var(--line)] pt-3 sm:grid-cols-3">
        {[
          ["Hesitation rate", showPercent(metrics.hesitationRate)],
          ["Missed setups", showNumber(metrics.missed)],
          ["Missed winners", showNumber(metrics.winners), metrics.winners ? opportunityTone.WIN : ""],
          ["Missed losers", showNumber(metrics.losers), metrics.losers ? opportunityTone.LOSS : ""],
          ["Outcome pending", showNumber(metrics.unknown)],
          ["Missed setup net estimate", showCentsPerShare(metrics.potentialNet), resultTone(metrics.potentialNet)]
        ].map(([label, value, tone]) => (
          <div key={label} className="min-w-0">
            <dt className="text-sm text-mist">{label}</dt>
            <dd className={`mt-1 break-words font-semibold tabular-nums ${tone ?? ""}`}>{value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export default function ExecutionDashboard({ byDay, opportunities, today, startDay, children }) {
  const [granularity, setGranularity] = useState("weekly");
  const [selectedThrough, setThrough] = useState("");
  const through = selectedThrough >= (startDay ?? today) ? selectedThrough : today;
  const periods = startDay ? performancePeriods(byDay, through, granularity).filter((period) => period.last >= startDay) : [];
  const formatDay = (day) => shortDate.format(new Date(`${day}T00:00:00Z`));

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <ExecutionSummary id="execution-all-title" title="All time"
          detail={startDay ? `Tracking since ${fullDate.format(new Date(`${startDay}T00:00:00Z`))} ET` : "Tracking starts on your first logged trading date."}
          opportunities={opportunities} />
        <ExecutionSummary id="execution-today-title" title="Today"
          detail={`${formatDay(today)} ET`} opportunities={byDay.get(today) ?? []} />
      </div>

      {children}
      {periods.length > 0 && <section aria-labelledby="execution-trend-title" className="ui-panel px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <h2 id="execution-trend-title" className="text-base font-semibold">Missed opportunities over time</h2>
          <div className="flex flex-wrap items-end gap-3">
            <div className="analysis-tabs" role="group" aria-label="Performance interval">
              {granularities.map(([key, label]) => (
                <button key={key} type="button" aria-pressed={key === granularity} onClick={() => setGranularity(key)}>{label}</button>
              ))}
            </div>
            <label className="grid gap-1 text-sm text-mist">
              Through (ET)
              <input type="date" className="ui-input w-auto" min={startDay} max={today} value={through}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value >= startDay && value <= today) setThrough(value);
                }} />
            </label>
          </div>
        </div>
        <table className="mt-3 w-full table-fixed text-sm">
          <thead className="text-mist">
            <tr>
              <th scope="col" className="w-[36%] py-2 text-left font-medium sm:w-1/4">Period</th>
              <th scope="col" className="py-2 text-right font-medium">Missed rate</th>
              <th scope="col" className="w-[28%] py-2 text-right font-medium sm:w-1/4">Missed / valid</th>
            </tr>
          </thead>
          <tbody className="tabular-nums">
            {periods.map((period) => (
              <tr key={period.first} className="border-t border-[var(--line)]">
                <th scope="row" className="py-2 pr-2 text-left font-medium">{periodLabel(period, granularity)}</th>
                <td className="py-2 text-right">
                  <div className="flex items-center justify-end gap-2 sm:gap-3">
                    <div className="hidden h-1 w-full bg-white/10 min-[360px]:block" aria-hidden="true">
                      <div className="h-full bg-amber/65" style={{ width: `${period.missedRate ?? 0}%` }} />
                    </div>
                    <span className="min-w-[4rem] shrink-0">{showPercent(period.missedRate)}</span>
                  </div>
                </td>
                <td className="py-2 text-right text-mist">{period.missed} / {period.valid}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>}
    </div>
  );
}
