import { useEffect, useRef, useState } from "react";
import executionPsychologyService from "../../services/executionPsychologyService";
import { createImageThumbnail } from "../../utils/imageThumbnail";
import { marketClock, outcomes } from "./metrics";
import { showCentsPerShare } from "./formatMetrics";
import { opportunityTone, resultTone } from "./opportunityColors";

const pageSize = 8;

function ScreenshotThumbnail({ row, onOpen }) {
  const button = useRef(null);
  const [preview, setPreview] = useState(null);

  useEffect(() => {
    const controller = new AbortController();
    setPreview(null);
    async function load() {
      try {
        const image = await executionPsychologyService.screenshot(row.id, controller.signal);
        if (controller.signal.aborted) return;
        const thumbnail = await createImageThumbnail(new File([image], row.symbol, { type: image.type }), { maxSize: 240 });
        if (!controller.signal.aborted) setPreview(thumbnail);
      } catch {
        if (!controller.signal.aborted) setPreview("");
      }
    }
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        void load();
      }
    }, { rootMargin: "200px" });
    observer.observe(button.current);
    return () => { observer.disconnect(); controller.abort(); };
  }, [row]);

  return (
    <button ref={button} type="button" onClick={onOpen} aria-label={`Open ${row.symbol} screenshot`}
      className="h-16 w-24 shrink-0 overflow-hidden rounded border border-[var(--line)] bg-black text-xs text-mist hover:border-mint">
      {preview ? <img src={preview} alt={`${row.symbol} setup`} className="h-full w-full object-contain" /> :
        preview === null ? "Loading…" : "Open screenshot"}
    </button>
  );
}

export default function MissedOpportunityHistory({ rows, reasons, onPreview, onEdit, title }) {
  const [page, setPage] = useState(0);
  const pages = Math.ceil(rows.length / pageSize);
  const current = Math.max(0, Math.min(page, pages - 1));
  return (
    <section aria-label={title ?? "Missed opportunity history"} className="ui-panel min-w-0 px-4 py-4 sm:px-5">
      <header className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-base font-semibold">{title ?? "Missed opportunity history"}</h2>
        <span className="text-sm text-mist">{!title && "All dates · "}{rows.length} missed</span>
      </header>
      {rows.length ? (
        <ul className="mt-3 divide-y divide-[var(--line)] border-t border-[var(--line)]">
          {rows.slice(current * pageSize, (current + 1) * pageSize).map((row) => (
            <li key={row.id} className="flex items-start gap-3 py-3">
              {row.screenshotType ? <ScreenshotThumbnail row={row} onOpen={() => onPreview(row)} /> :
                <div className="grid h-16 w-24 shrink-0 place-items-center rounded border border-dashed border-[var(--line)] text-xs text-mist">No screenshot</div>}
              <div className="min-w-0 flex-1 text-sm">
                <p><strong className="break-all">{row.symbol}</strong> <span className="text-mist">{marketClock.format(new Date(row.identifiedAt))} ET</span></p>
                <p className="mt-1 break-words">
                  {reasons.MISSED?.[row.skipReason] ?? "Missed setup"} · <span className={opportunityTone[row.missedOutcome] ?? "text-mist"}>{outcomes[row.missedOutcome] ?? "Outcome pending"}</span>
                  {row.missedMoveCents != null && <span className={resultTone(row.missedMoveCents)}> · {showCentsPerShare(row.missedMoveCents)}</span>}
                </p>
                {row.notes && <p className="mt-1 whitespace-pre-wrap break-words text-mist">{row.notes}</p>}
              </div>
              <button type="button" className="ui-button min-h-11 px-3 text-sm" aria-label={`Edit ${row.symbol} opportunity`} onClick={() => onEdit(row)}>Edit</button>
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 text-sm text-mist">No missed opportunities logged.</p>}
      {pages > 1 && <div className="mt-2 flex items-center justify-end gap-3 text-sm">
        <button className="ui-button min-h-11 px-3" disabled={!current} onClick={() => setPage(current - 1)}>Newer</button>
        <span>{current + 1} / {pages}</span>
        <button className="ui-button min-h-11 px-3" disabled={current + 1 >= pages} onClick={() => setPage(current + 1)}>Older</button>
      </div>}
    </section>
  );
}
