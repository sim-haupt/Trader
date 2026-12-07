import { useEffect, useId, useRef, useState } from "react";
import executionPsychologyService from "../../services/executionPsychologyService";
import { formatDateTimeLocal, toMarketISOString } from "../../utils/formatters";
import { outcomes, statuses, marketClock } from "./metrics";
import { showCentsPerShare } from "./formatMetrics";
import { resultTone } from "./opportunityColors";

function Field({ label, children, className = "" }) {
  return (
    <label className={`grid min-w-0 content-start gap-1.5 text-sm ${className}`}>
      <span>{label}</span>
      {children}
    </label>
  );
}

function TradePicker({ symbol, trade, tradeId, onChange }) {
  const [results, setResults] = useState(null);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!symbol || symbol.length > 20) return;
    const controller = new AbortController();
    const timeout = setTimeout(() => {
      executionPsychologyService.trades(symbol, controller.signal).then(
        (trades) => { if (!controller.signal.aborted) setResults({ symbol, revision, trades }); },
        (error) => { if (!controller.signal.aborted) setResults({ symbol, revision, error: error.message }); }
      );
    }, 250);
    return () => {
      clearTimeout(timeout);
      controller.abort();
    };
  }, [symbol, revision]);

  const result = results?.symbol === symbol && results.revision === revision ? results : null;
  const trades = result?.trades ?? [];
  const linkedTrade = tradeId === trade?.id ? trade : null;
  const options = linkedTrade && !trades.some(({ id }) => id === linkedTrade.id) ? [linkedTrade, ...trades] : trades;

  return (
    <div className="sm:col-span-2">
      <Field label="Link an existing trade">
        <select className="ui-input" value={tradeId} onChange={(event) => onChange(event.target.value)} disabled={!options.length}>
          <option value="">Link later</option>
          {options.map((item) => (
            <option key={item.id} value={item.id}>
              {item.symbol} · {item.side === "LONG" ? "Long" : "Short"} · {marketClock.format(new Date(item.entryDate))} ET · ${item.entryPrice}
            </option>
          ))}
        </select>
      </Field>
      {result?.error ? (
        <p role="status" className="mt-1 text-sm text-coral">
          {result.error} <button type="button" className="underline" onClick={() => setRevision((value) => value + 1)}>Retry</button>
        </p>
      ) : (
        <p className="mt-1 text-sm text-mist" aria-live="polite">
          {!symbol ? "Enter the ticker to find matching trades."
            : !result ? "Looking up trades…"
            : options.length ? "You can link the trade after importing it."
            : "No trades found for this ticker. You can link one after importing it."}
        </p>
      )}
    </div>
  );
}

export default function OpportunityEditor({ opportunity, date, reasons, onAddReason, onSave, onDelete, onClose }) {
  const dialog = useRef(null);
  const titleId = useId();
  const [originalTime] = useState(() => opportunity?.identifiedAt ?? new Date().toISOString());
  const [fields, setFields] = useState(() => ({
    symbol: opportunity?.symbol ?? "",
    identifiedAt: !opportunity && date ? date + formatDateTimeLocal(originalTime).slice(10) : formatDateTimeLocal(originalTime),
    status: opportunity?.status ?? "MISSED",
    tradeId: opportunity?.trade?.id ?? "",
    skipReason: opportunity?.skipReason ?? "",
    missedOutcome: opportunity?.missedOutcome ?? "",
    missedMoveCents: opportunity?.missedMoveCents ?? "",
    fearScore: opportunity?.fearScore ?? "",
    followedPlan: opportunity?.followedPlan == null ? "" : String(opportunity.followedPlan),
    entryDelaySeconds: opportunity?.entryDelaySeconds ?? "",
    triggerPrice: opportunity?.triggerPrice ?? "",
    notes: opportunity?.notes ?? ""
  }));
  const [screenshot, setScreenshot] = useState(null);
  const [draggingScreenshot, setDraggingScreenshot] = useState(false);
  const [removeScreenshot, setRemoveScreenshot] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [customReason, setCustomReason] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const appliedReasons = reasons[fields.status];
  const estimatedOutcome = fields.missedMoveCents === "" ? "" : Number(fields.missedMoveCents) > 0
    ? "WIN" : Number(fields.missedMoveCents) < 0 ? "LOSS" : "BREAKEVEN";

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  function change(name, value) {
    setFields((current) => ({ ...current, [name]: value }));
  }

  function chooseScreenshot(files) {
    if (!files.length) return;
    if (files.length > 1) {
      setError("Choose one screenshot per opportunity.");
      return;
    }
    const [file] = files;
    if (!/\.(png|jpe?g|gif|webp)$/i.test(file.name) && !/^image\/(png|jpeg|gif|webp)$/.test(file.type)) {
      setError("Choose a PNG, JPEG, GIF, or WebP screenshot.");
      return;
    }
    if (file.size > 12 * 1024 * 1024) {
      setError("Choose a screenshot up to 12 MB.");
      return;
    }
    setError("");
    setScreenshot(file);
    setRemoveScreenshot(false);
  }

  async function save(event) {
    event.preventDefault();
    const identifiedAt = fields.identifiedAt === formatDateTimeLocal(originalTime)
      ? originalTime
      : toMarketISOString(fields.identifiedAt);
    if (!identifiedAt) {
      setError("Enter a valid time in New York time.");
      return;
    }
    const { tradeId, entryDelaySeconds, triggerPrice, skipReason, missedOutcome, missedMoveCents, ...details } = fields;
    const executed = fields.status === "EXECUTED";

    setBusy(true);
    setError("");
    try {
      const row = await executionPsychologyService.save(opportunity?.id, {
        ...details,
        identifiedAt,
        ...(executed && { tradeId, entryDelaySeconds, triggerPrice }),
        ...(appliedReasons && { skipReason }),
        ...(fields.status === "MISSED" && {
          missedOutcome: estimatedOutcome || missedOutcome,
          missedMoveCents: missedMoveCents === "" ? "" : Number(missedMoveCents).toFixed(2)
        }),
        ...(removeScreenshot && { removeScreenshot: "true" })
      }, screenshot);
      onSave(row);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function addReason() {
    if (!customReason?.trim()) return;
    setBusy(true);
    setError("");
    try {
      const preset = await executionPsychologyService.addReason(fields.status, customReason);
      onAddReason(fields.status, preset);
      change("skipReason", preset.id);
      setCustomReason(null);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  async function remove() {
    setBusy(true);
    setError("");
    try {
      await executionPsychologyService.remove(opportunity.id);
      onDelete(opportunity.id);
    } catch (error) {
      setError(error.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <dialog
      ref={dialog}
      aria-labelledby={titleId}
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-2xl overflow-y-auto rounded-[6px] border border-[var(--line)] bg-[var(--surface-1)] p-5 text-white backdrop:bg-black/75"
      onCancel={(event) => { event.preventDefault(); if (!busy) onClose(); }}
    >
      <h2 id={titleId} className="mb-5 text-lg font-semibold">{opportunity ? "Edit opportunity" : "Log opportunity"}</h2>
      <form onSubmit={save} className="space-y-5">
        <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
          <Field label="Ticker">
            <input autoFocus required maxLength={20} autoComplete="off" className="ui-input uppercase" value={fields.symbol}
              onChange={(event) => setFields((current) => ({
                ...current,
                symbol: event.target.value,
                tradeId: event.target.value.trim().toUpperCase() === current.symbol.trim().toUpperCase() ? current.tradeId : ""
              }))} />
          </Field>
          <Field label="Identified at (ET)">
            <input type="datetime-local" step="1" required className="ui-input" value={fields.identifiedAt}
              onChange={(event) => change("identifiedAt", event.target.value)} />
          </Field>
          <Field label="What happened?">
            <select className="ui-input" value={fields.status}
              onChange={(event) => {
                setCustomReason(null);
                setFields((current) => ({ ...current, status: event.target.value, skipReason: "" }));
              }}>
              {Object.entries(statuses).filter(([value]) => value !== "EXECUTED" || opportunity?.status === "EXECUTED")
                .map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </Field>
          <Field label="Fear score (1–10)">
            <input type="number" min="1" max="10" inputMode="numeric" placeholder="Optional" className="ui-input"
              value={fields.fearScore} onChange={(event) => change("fearScore", event.target.value)} />
          </Field>
          {fields.status === "EXECUTED" && (
            <>
              <TradePicker symbol={fields.symbol.trim().toUpperCase()} trade={opportunity?.trade} tradeId={fields.tradeId}
                onChange={(value) => change("tradeId", value)} />
              <Field label="Entry delay (seconds)">
                <input type="number" min="0" max="2147483647" inputMode="numeric" placeholder="Optional" className="ui-input"
                  value={fields.entryDelaySeconds} onChange={(event) => change("entryDelaySeconds", event.target.value)} />
              </Field>
              <Field label="Price at trigger">
                <input type="number" min="0.0001" max="99999999999999.9999" step="0.0001" inputMode="decimal" placeholder="Optional"
                  title="Compared with the linked trade’s entry price" className="ui-input"
                  value={fields.triggerPrice} onChange={(event) => change("triggerPrice", event.target.value)} />
              </Field>
            </>
          )}
          {appliedReasons && (
            <div className="space-y-2 sm:col-span-2">
              <Field label="Reason for passing">
                <select required className="ui-input" value={fields.skipReason} onChange={(event) => change("skipReason", event.target.value)}>
                  <option value="">Choose a reason</option>
                  {Object.entries(appliedReasons).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </Field>
              {customReason == null ? (
                <button type="button" className="ui-button px-3 text-sm" onClick={() => setCustomReason("")}>Add reason preset</button>
              ) : (
                <div className="flex flex-wrap items-end gap-2">
                  <Field label="New reason" className="flex-1 basis-44">
                    <input className="ui-input" maxLength={80} value={customReason} onChange={(event) => setCustomReason(event.target.value)}
                      onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); void addReason(); } }} />
                  </Field>
                  <button type="button" className="ui-button px-3 text-sm" onClick={() => setCustomReason(null)}>Cancel preset</button>
                  <button type="button" className="ui-button px-3 text-sm" onClick={addReason} disabled={!customReason.trim()}>Save preset</button>
                </div>
              )}
            </div>
          )}
          {fields.status === "MISSED" && (
            <>
              <Field label="Potential win/loss (¢/share)">
                <input type="number" step="0.01" min="-999999999999.99" max="999999999999.99" placeholder="e.g. -50 or 120"
                  className="ui-input" value={fields.missedMoveCents} onChange={(event) => change("missedMoveCents", event.target.value)} />
                <span className="text-sm text-mist">Use your planned entry and exit. Enter wins as positive and losses as negative.</span>
                {Math.abs(fields.missedMoveCents) >= 100 &&
                  <span className={`text-sm tabular-nums ${resultTone(fields.missedMoveCents)}`}>{showCentsPerShare(fields.missedMoveCents)}</span>}
              </Field>
              <Field label="Missed setup outcome">
                <select className="ui-input" value={estimatedOutcome || fields.missedOutcome} disabled={Boolean(estimatedOutcome)}
                  onChange={(event) => change("missedOutcome", event.target.value)}>
                  <option value="">Pending / unknown</option>
                  {Object.entries(outcomes).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </Field>
            </>
          )}
          <Field label="Followed your plan?">
            <select className="ui-input" value={fields.followedPlan} onChange={(event) => change("followedPlan", event.target.value)}>
              <option value="">Not recorded</option>
              <option value="true">Yes</option>
              <option value="false">No</option>
            </select>
          </Field>
          <div className="min-w-0 space-y-2 sm:col-span-2">
            <label
              className={`grid cursor-pointer gap-1 rounded-md border border-dashed px-3 py-4 text-sm focus-within:ring-2 focus-within:ring-mint
                ${draggingScreenshot ? "border-mint bg-white/10" : "border-[var(--line)] hover:bg-white/5"}`}
              onDragOver={(event) => {
                if (!event.dataTransfer.types.includes("Files")) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = busy ? "none" : "copy";
                if (!busy) setDraggingScreenshot(true);
              }}
              onDragLeave={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) setDraggingScreenshot(false);
              }}
              onDrop={(event) => {
                event.preventDefault();
                setDraggingScreenshot(false);
                if (!busy) chooseScreenshot(event.dataTransfer.files);
              }}
            >
              <span className="font-medium">Screenshot (optional)</span>
              <span className="text-mist">Drop an image here or browse files</span>
              <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only"
                onChange={(event) => {
                  chooseScreenshot(event.target.files);
                  event.target.value = "";
                }} />
            </label>
            {screenshot && (
              <div className="flex items-center justify-between gap-2 text-sm" aria-live="polite">
                <span className="min-w-0 break-all text-mist">{screenshot.name}</span>
                <button type="button" className="ui-button shrink-0 px-3" onClick={() => setScreenshot(null)}>Clear selection</button>
              </div>
            )}
          </div>
          {opportunity?.screenshotType && !screenshot && (
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input type="checkbox" checked={removeScreenshot} onChange={(event) => setRemoveScreenshot(event.target.checked)} />
              Remove saved screenshot
            </label>
          )}
          <Field label="Notes" className="sm:col-span-2">
            <textarea className="ui-input" rows="3" maxLength={20000} value={fields.notes}
              onChange={(event) => change("notes", event.target.value)} />
          </Field>
        </fieldset>
        {error && <p className="text-sm text-coral" role="alert">{error}</p>}
        {confirmDelete ? (
          <div className="flex flex-wrap items-center justify-end gap-2">
            <p className="mr-auto text-sm">Delete this opportunity and its screenshot?</p>
            <button type="button" className="ui-button px-3" disabled={busy} onClick={() => setConfirmDelete(false)}>Keep</button>
            <button type="button" className="ui-button px-3 text-coral" disabled={busy} onClick={remove}>Delete opportunity</button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-end gap-2">
            {opportunity && <button type="button" className="ui-button mr-auto px-3" disabled={busy} onClick={() => setConfirmDelete(true)}>Delete</button>}
            <button type="button" className="ui-button px-3" disabled={busy} onClick={onClose}>Cancel</button>
            <button type="submit" className="ui-button-solid px-3" disabled={busy}>{busy ? "Saving…" : "Save opportunity"}</button>
          </div>
        )}
      </form>
    </dialog>
  );
}
