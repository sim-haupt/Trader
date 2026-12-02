import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ImageLightbox from "../components/ui/ImageLightbox";
import OpportunityEditor from "../components/executionPsychology/OpportunityEditor";
import {
  hesitationCost, marketClock, measureOpportunities, outcomes, statuses, trainingTarget, trainingWindow
} from "../components/executionPsychology/metrics";
import { useAuth } from "../context/AuthContext";
import executionPsychologyService from "../services/executionPsychologyService";
import { formatDateTimeLocal } from "../utils/formatters";

const percent = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, style: "percent" });
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const priceDifference = new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 4, signDisplay: "exceptZero"
});
const cents = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, signDisplay: "exceptZero" });
const missingValue = "—";

function showPercent(value) {
  return value == null ? missingValue : percent.format(value / 100);
}

function showNumber(value, unit = "") {
  return value == null ? missingValue : `${number.format(value)}${unit}`;
}

function showCost(value) {
  return value == null ? missingValue : `${priceDifference.format(value)} / share`;
}

function showCentsPerShare(value) {
  return value == null ? missingValue : `${cents.format(value)}¢/share`;
}

function TrainingTracker({ opportunities, onLog }) {
  const metrics = measureOpportunities(opportunities ?? []);
  const hasData = Boolean(opportunities);
  const executionRate = metrics.executionRate;
  const diagnostics = [
    ["Hesitation rate", showPercent(metrics.hesitationRate), "Valid setups skipped because of fear"],
    ["Avg. entry delay", showNumber(metrics.averageDelay, " s"), "Time from trigger to execution"],
    ["Avg. hesitation cost", showCost(metrics.averageCost), "Adverse price difference on delayed, linked entries"],
    ["Avg. fear score", showNumber(metrics.averageFear, " / 10"), "Anxiety at the setup"],
    ["Rule adherence", showPercent(metrics.adherence), "Share of recorded decisions that followed the plan"],
    ["Correctly avoided", showNumber(metrics.avoided), "Invalid setups you correctly passed on"]
  ];

  return (
    <section aria-labelledby="training-title" className="ui-panel min-w-0 overflow-hidden">
      <div className="grid gap-5 p-4 sm:p-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:gap-8">
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="training-title" className="text-base font-semibold">Execution performance tracker</h2>
            <button type="button" className="ui-button-solid min-h-11 px-4 text-sm" disabled={!hasData} onClick={onLog}>Log opportunity</button>
          </div>
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="text-sm text-mist">Setup execution rate</p>
              <p className="text-4xl font-semibold tabular-nums">{showPercent(executionRate)}</p>
            </div>
            <p className="text-right text-sm text-mist">Training target <strong className="ml-1 text-white">{trainingTarget}%+</strong></p>
          </div>
          <div className="relative py-1" aria-hidden="true">
            <div className="h-1 overflow-hidden rounded-full bg-white/10">
              <div className="h-full bg-white/70" style={{ width: `${executionRate ?? 0}%` }} />
            </div>
            <div className="absolute inset-y-0 w-px bg-mint" style={{ left: `${trainingTarget}%` }} />
          </div>
          <p className="text-sm text-mist">
            {metrics.valid ? `${metrics.executed} of ${metrics.valid} valid setups taken` : "Classify a valid setup to see your execution rate"}
            {metrics.pending > 0 && ` · ${metrics.pending} pending classification`}
          </p>
          {metrics.valid > trainingWindow && (
            <p className="text-sm text-mist">Last {trainingWindow} valid setups <strong className="ml-1 text-white">{showPercent(metrics.recentExecutionRate)}</strong></p>
          )}
        </div>
        <div className="divide-y divide-[var(--line)] lg:border-l lg:border-[var(--line)] lg:pl-6">
          {[
            ["Valid opportunities", metrics.valid],
            ["Valid setups executed", metrics.executed],
            ["Valid setups missed", metrics.missed]
          ].map(([label, count]) => (
            <div key={label} className="flex items-center justify-between gap-2 py-2.5 text-sm">
              <span className="text-mist">{label}</span>
              <strong className="tabular-nums">{showNumber(hasData ? count : null)}</strong>
            </div>
          ))}
          <p className="pt-3 text-sm text-mist">Build tolerance gradually through repeated, controlled practice. Track execution rate as your primary training metric.</p>
        </div>
      </div>
      <dl className="grid grid-cols-2 gap-y-4 border-t border-[var(--line)] px-4 py-4 sm:grid-cols-3 sm:px-5 2xl:grid-cols-6">
        {diagnostics.map(([label, value, description]) => (
          <div key={label} className="min-w-0 pr-2" title={description}>
            <dt className="text-sm text-mist">{label}</dt>
            <dd className="mt-1 text-base font-semibold tabular-nums">{hasData ? value : missingValue}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-[var(--line)] px-4 py-3 text-sm sm:px-5">
        <h3 className="font-medium">Missed setup outcomes</h3>
        <p className="text-mist tabular-nums">
          {showNumber(hasData ? metrics.winners : null)} winners · {showNumber(hasData ? metrics.losers : null)} losers · {showNumber(hasData ? metrics.breakeven : null)} breakeven · {showNumber(hasData ? metrics.unknown : null)} pending
        </p>
        <p className="text-mist">Record both winners and losers to keep the review balanced.</p>
      </div>
      <div className="grid gap-3 border-t border-[var(--line)] px-4 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:px-5">
        <div>
          <h3 className="text-sm font-medium">Potential win/loss on missed setups</h3>
          {hasData && <p className="text-sm text-mist tabular-nums">{metrics.estimatedCount} of {metrics.missed} missed setups estimated</p>}
        </div>
        <dl className="grid grid-cols-3 gap-2 text-sm">
          {[
            ["Sum of wins", metrics.potentialGains],
            ["Sum of losses", metrics.potentialLosses],
            ["Net estimate", metrics.potentialNet]
          ].map(([label, amount]) => (
            <div key={label} className="min-w-0">
              <dt className="text-mist">{label}</dt>
              <dd className="break-words font-semibold tabular-nums">{showCentsPerShare(amount)}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}

function OpportunityScreenshot({ opportunity, onClose }) {
  const [preview, setPreview] = useState({});

  useEffect(() => {
    const controller = new AbortController();
    let url;
    executionPsychologyService.screenshot(opportunity.id, controller.signal).then(
      (blob) => {
        if (controller.signal.aborted) return;
        url = URL.createObjectURL(blob);
        setPreview({ url });
      },
      () => { if (!controller.signal.aborted) setPreview({ error: true }); }
    );
    return () => {
      controller.abort();
      if (url) URL.revokeObjectURL(url);
    };
  }, [opportunity.id]);

  return <ImageLightbox image={{ id: opportunity.id, originalName: `${opportunity.symbol} setup screenshot` }}
    src={preview.url} error={preview.error} count={1} index={0} onStep={() => {}} onClose={onClose} />;
}

function OpportunityRow({ opportunity, reasons, onEdit, onPreview }) {
  const { symbol, status, skipReason, missedOutcome, identifiedAt, trade, notes, screenshotType } = opportunity;
  const outcome = status === "MISSED" ? outcomes[missedOutcome] ?? "Outcome pending" : null;
  const reason = reasons[status]?.[skipReason];
  const cost = hesitationCost(opportunity);

  return (
    <li className="grid gap-x-4 gap-y-2 py-3 sm:grid-cols-[minmax(8rem,1fr)_minmax(0,2fr)_auto]">
      <div className="min-w-0">
        <p className="break-all font-semibold">{symbol}</p>
        <p className="text-sm text-mist tabular-nums">{marketClock.format(new Date(identifiedAt))} ET</p>
      </div>
      <div className="min-w-0 text-sm">
        <p>{statuses[status]}{reason && ` · ${reason}`}{outcome && ` · ${outcome}`}</p>
        <div className="flex flex-wrap gap-x-3 text-mist tabular-nums">
          {opportunity.missedMoveCents != null && <span>{showCentsPerShare(opportunity.missedMoveCents)} estimated</span>}
          {opportunity.fearScore != null && <span>Fear {opportunity.fearScore}/10</span>}
          {opportunity.followedPlan != null && <span>{opportunity.followedPlan ? "Followed plan" : "Deviated from plan"}</span>}
          {opportunity.entryDelaySeconds != null && <span>{opportunity.entryDelaySeconds} s delay</span>}
          {cost != null && <span>{showCost(cost)} hesitation cost</span>}
        </div>
        {notes && <p className="mt-1 whitespace-pre-wrap break-words text-mist">{notes}</p>}
      </div>
      <div className="flex flex-wrap items-start gap-2 sm:justify-end">
        {trade && <Link className="ui-button inline-flex min-h-11 items-center px-3 text-sm" to={`/trades/${trade.id}`}>Linked trade</Link>}
        {screenshotType && <button className="ui-button min-h-11 px-3 text-sm" onClick={onPreview}>Screenshot</button>}
        <button className="ui-button min-h-11 px-3 text-sm" onClick={onEdit} aria-label={`Edit ${symbol} opportunity`}>Edit</button>
      </div>
    </li>
  );
}

function ExecutionWorkspace({ accountLabel }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");
  const [revision, setRevision] = useState(0);
  const [filter, setFilter] = useState("");
  const [date, setDate] = useState(() => formatDateTimeLocal(new Date()).slice(0, 10));
  const [editor, setEditor] = useState(null);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    let current = true;
    executionPsychologyService.list().then(
      (result) => { if (current) { setData(result); setError(""); } },
      (failure) => { if (current) setError(failure.message); }
    );
    return () => { current = false; };
  }, [revision]);

  const datedOpportunities = data?.opportunities.filter(({ identifiedAt }) =>
    !date || formatDateTimeLocal(identifiedAt).slice(0, 10) === date
  );
  const visible = datedOpportunities?.filter(({ status }) => !filter || status === filter) ?? [];

  function save(row) {
    setData((current) => ({
      ...current,
      opportunities: [row, ...current.opportunities.filter(({ id }) => id !== row.id)]
        .sort((a, b) => b.identifiedAt.localeCompare(a.identifiedAt) || b.id.localeCompare(a.id))
    }));
    setEditor(null);
  }

  function remove(id) {
    setData((current) => ({ ...current, opportunities: current.opportunities.filter((row) => row.id !== id) }));
    setEditor(null);
  }

  function addReason(status, { id, label }) {
    setData((current) => ({
      ...current,
      reasons: { ...current.reasons, [status]: { ...current.reasons[status], [id]: label } }
    }));
  }

  return (
    <div className="min-w-0 space-y-4">
      <div className="flex flex-wrap items-end gap-2">
        <label className="grid gap-1 text-sm text-mist">
          Trading date (ET)
          <input type="date" className="ui-input w-auto" value={date} onChange={(event) => setDate(event.target.value)} />
        </label>
        <button type="button" className="ui-button min-h-11 px-3 text-sm"
          onClick={() => setDate(formatDateTimeLocal(new Date()).slice(0, 10))}>Today</button>
        <button type="button" className="ui-button min-h-11 px-3 text-sm" disabled={!date} onClick={() => setDate("")}>All dates</button>
      </div>
      <TrainingTracker opportunities={datedOpportunities} onLog={() => setEditor({})} />
      <section aria-labelledby="opportunity-log-title" className="ui-panel min-w-0 px-4 py-4 sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="opportunity-log-title" className="text-base font-semibold">Opportunity log</h2>
            <p className="mt-0.5 text-sm text-mist">{accountLabel} account</p>
          </div>
          <select className="ui-input w-auto" aria-label="Filter opportunities by status" value={filter}
            onChange={(event) => setFilter(event.target.value)} disabled={!data}>
            <option value="">All statuses</option>
            {Object.entries(statuses).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </div>
        {error ? (
          <p className="mt-4 text-sm text-coral" role="alert">
            Couldn’t load your opportunities. {error}{" "}
            <button className="ui-button px-3" onClick={() => { setError(""); setRevision((value) => value + 1); }}>Retry</button>
          </p>
        ) : !data ? (
          <p className="mt-4 text-sm text-mist" role="status">Loading opportunities…</p>
        ) : visible.length ? (
          <ul className="mt-4 divide-y divide-[var(--line)] border-t border-[var(--line)]">
            {visible.map((row) => <OpportunityRow key={row.id} opportunity={row} reasons={data.reasons}
              onEdit={() => setEditor(row)} onPreview={() => setPreview(row)} />)}
          </ul>
        ) : (
          <p className="mt-4 rounded-md border border-dashed border-[var(--line)] px-3 py-4 text-sm text-mist">
            {datedOpportunities.length ? "No opportunities match this status."
              : date ? "No opportunities logged for this trading date."
              : "Your log is empty. Capture the next setup you spot, then come back to record what happened."}
          </p>
        )}
      </section>
      {editor && <OpportunityEditor opportunity={editor.id ? editor : null} date={date} reasons={data.reasons}
        onAddReason={addReason} onSave={save} onDelete={remove} onClose={() => setEditor(null)} />}
      {preview && <OpportunityScreenshot opportunity={preview} onClose={() => setPreview(null)} />}
    </div>
  );
}

export default function ExecutionPsychologyPage() {
  const { user } = useAuth();
  const accountLabel = user?.activeAccountScope === "LIVE" ? "Live" : "Simulator";
  return <ExecutionWorkspace key={`${user?.id}:${user?.activeAccountScope}`} accountLabel={accountLabel} />;
}
