import { useEffect, useRef } from "react";
import { defaultPositionSizing, formatRiskBudget } from "../utils/positionSizing";

export default function PositionSizingDialog({ rules = defaultPositionSizing, onDismiss }) {
  const dialog = useRef(null);

  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => element.close();
  }, []);

  function closeDialog() {
    dialog.current.close();
    onDismiss();
  }

  return (
    <dialog
      id="position-sizing-dialog"
      ref={dialog}
      aria-labelledby="position-sizing-title"
      aria-describedby="position-sizing-instructions"
      className="m-auto max-h-[calc(100dvh-1.5rem)] w-[calc(100%-1.5rem)] max-w-3xl overflow-y-auto overscroll-contain rounded-md border border-[var(--line)] bg-[var(--surface-1)] text-white backdrop:bg-black/75"
      onCancel={(event) => {
        event.preventDefault();
        closeDialog();
      }}
    >
      <header className="sticky top-0 z-10 flex items-start justify-between gap-3 border-b border-[var(--line)] bg-[var(--surface-1)] p-4 sm:px-6">
        <div>
          <h2 id="position-sizing-title" className="text-xl font-semibold tracking-tight">Position sizing</h2>
          <p id="position-sizing-instructions" className="mt-1 text-sm text-mist">
            Pick your setup and match the distance from entry to stop. Sizes are in shares.
          </p>
        </div>
        <button type="button" className="ui-button min-h-11 shrink-0 px-3 text-sm" onClick={closeDialog}>Close</button>
      </header>
      <div className="grid gap-5 p-4 sm:grid-cols-2 sm:gap-6 sm:px-6 sm:pb-6">
        {Object.keys(defaultPositionSizing).map((grade) => {
          const { riskBudgetCents, rows } = rules[grade];
          return (
            <section key={grade}>
              <h3 id={`position-sizing-${grade}`} className="text-lg font-semibold">{grade} setup</h3>
              <p className="mt-0.5 text-sm tabular-nums text-mist">
                Max <strong className="font-semibold text-white">{Math.max(...rows.map(({ starter, add }) => starter + add))} shares</strong>
                {" · "}Risk budget <strong className="font-semibold text-white">{formatRiskBudget(riskBudgetCents)}</strong>
              </p>
              <table aria-labelledby={`position-sizing-${grade}`} className="mt-2 w-full table-fixed text-right text-sm tabular-nums">
                <thead className="text-mist">
                  <tr>
                    <th scope="col" className="w-[36%] py-2 text-left font-medium">Stop distance</th>
                    <th scope="col" className="py-2 font-medium">Starter</th>
                    <th scope="col" className="py-2 font-medium">Add</th>
                    <th scope="col" className="py-2 font-medium text-white">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map(({ maxStopCents, starter, add }, index) => (
                    <tr key={maxStopCents} className="border-t border-[var(--line)]">
                      <th scope="row" className="py-2 text-left font-medium">
                        {index ? `${rows[index - 1].maxStopCents + 1}–${maxStopCents}¢` : `≤${maxStopCents}¢`}
                      </th>
                      <td>{starter}</td>
                      <td className={add === 0 ? "text-mist" : undefined}>{add}</td>
                      <td className="text-base font-semibold text-mint">{starter + add}</td>
                    </tr>
                  ))}
                  <tr className="border-t border-[var(--line)]">
                    <th scope="row" className="py-2 text-left font-medium">Over {rows.at(-1).maxStopCents}¢</th>
                    <td className="text-mist">—</td>
                    <td className="text-mist">—</td>
                    <td className="font-semibold text-coral">Skip</td>
                  </tr>
                </tbody>
              </table>
            </section>
          );
        })}
      </div>
    </dialog>
  );
}
