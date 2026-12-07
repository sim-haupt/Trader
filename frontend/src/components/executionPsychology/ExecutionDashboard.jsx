import { useState } from "react";
import { showCentsPerShare, showNumber, showPercent } from "./formatMetrics";
import { trainingTarget } from "./metrics";
import { performancePeriods } from "./performance";
import { opportunityTone, resultTone } from "./opportunityColors";


const shortDate = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", timeZone: "UTC" });
const monthLabel = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const signed = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, signDisplay: "exceptZero" });
const granularities = [["daily", "Daily"], ["weekly", "Weekly"], ["monthly", "Monthly"]];

function periodLabel(period, granularity) {
  const first = new Date(`${period.first}T00:00:00Z`);
  if (granularity === "monthly") return monthLabel.format(first);
  const last = new Date(`${period.last}T00:00:00Z`);
  return shortDate.formatRange(first, last);
}

export default function ExecutionDashboard({ byDay, today, children }) {
  const [granularity, setGranularity] = useState("weekly");
  const [through, setThrough] = useState(today);
  const periods = performancePeriods(byDay, through, granularity);
  const [current, previous] = periods;
  const change = current.executionRate == null || previous.executionRate == null
    ? null
    : current.executionRate - previous.executionRate;

  return (
    <div className="space-y-4">
      <section aria-labelledby="execution-dashboard-title" className="ui-panel p-4 sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="execution-dashboard-title" className="text-base font-semibold">Execution dashboard</h2>
            <p className="mt-1 text-sm text-mist">{periodLabel(current, granularity)} · Through {shortDate.format(new Date(`${through}T00:00:00Z`))} ET</p>
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <div className="analysis-tabs" role="group" aria-label="Performance interval">
              {granularities.map(([key, label]) => (
                <button key={key} type="button" aria-pressed={key === granularity} onClick={() => setGranularity(key)}>{label}</button>
              ))}
            </div>
            <label className="grid gap-1 text-sm text-mist">
              Through (ET)
              <input type="date" className="ui-input w-auto" min="1900-01-01" max={today} value={through}
                onChange={(event) => {
                  const value = event.target.value;
                  if (value >= "1900-01-01" && value <= today) setThrough(value);
                }} />
            </label>
          </div>
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
          <div>
            <p className="text-sm text-mist">Setup execution rate · {trainingTarget}% target</p>
            <p className="mt-1 text-4xl font-semibold tabular-nums">{showPercent(current.executionRate)}</p>
            <p className="mt-2 text-sm text-mist">
              {current.valid ? `${current.executed} taken from trade history · ${current.missed} missed (${showPercent(current.missedRate)})` : "No trades or missed setups in this period."}
            </p>
            {change != null && (
              <p className="mt-1 text-sm tabular-nums">
                {signed.format(change)} pp vs. {periodLabel(previous, granularity)} ({showPercent(previous.executionRate)})
              </p>
            )}
          </div>
          <dl className="grid grid-cols-2 gap-3 border-t border-[var(--line)] pt-3 sm:grid-cols-3 sm:border-l sm:border-t-0 sm:pl-4 sm:pt-0">
            {[
              ["Hesitation rate", showPercent(current.hesitationRate)],
              ["Missed setups", showNumber(current.missed)],
              ["Missed winners", showNumber(current.winners), current.winners ? opportunityTone.WIN : ""],
              ["Missed losers", showNumber(current.losers), current.losers ? opportunityTone.LOSS : ""],
              ["Outcome pending", showNumber(current.unknown)],
              ["Missed setup net estimate", showCentsPerShare(current.potentialNet), resultTone(current.potentialNet)]
            ].map(([label, value, tone]) => (
              <div key={label} className="min-w-0">
                <dt className="text-sm text-mist">{label}</dt>
                <dd className={`mt-1 break-words font-semibold tabular-nums ${tone ?? ""}`}>{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      {children}
      <section aria-labelledby="execution-trend-title" className="ui-panel px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 id="execution-trend-title" className="text-base font-semibold">Missed opportunities over time</h2>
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
      </section>
    </div>
  );
}
