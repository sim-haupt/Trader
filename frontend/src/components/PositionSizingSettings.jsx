import { useState } from "react";
import Card from "./ui/Card";
import { useAuth } from "../context/AuthContext";
import { useNotifications } from "../context/NotificationContext";
import { defaultPositionSizing } from "../utils/positionSizing";

const rowFields = [
  { key: "maxStopCents", label: "Max stop (¢)", min: 1 },
  { key: "starter", label: "Starter", min: 1 },
  { key: "add", label: "Add", min: 0 }
];

export default function PositionSizingSettings({ savedRules }) {
  const { updateSettings } = useAuth();
  const { notify } = useNotifications();
  const [rules, setRules] = useState(savedRules);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function updateRule(grade, key, value) {
    setRules((current) => ({ ...current, [grade]: { ...current[grade], [key]: value } }));
    setError("");
  }

  async function save(event) {
    event.preventDefault();
    for (const [grade, { rows }] of Object.entries(rules)) {
      if (rows.some((row, index) => index > 0 && row.maxStopCents <= rows[index - 1].maxStopCents)) {
        setError(`${grade} setup stop limits must increase from one row to the next.`);
        return;
      }
    }

    setSaving(true);
    setError("");
    try {
      await updateSettings({ positionSizing: rules });
      notify({ title: "Position sizing saved", tone: "success" });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card title="Position sizing">
      <form className="space-y-4" onSubmit={save}>
        <p className="text-sm text-mist">
          Enter each row’s maximum stop distance in cents and its starter and add sizes in shares.
          Stops above the last row show as Skip.
        </p>
        <fieldset disabled={saving} className="min-w-0 space-y-5">
          {Object.keys(defaultPositionSizing).map((grade) => {
            const { riskBudgetCents, rows } = rules[grade];
            return (
              <section key={grade} className="space-y-3 border-t border-[var(--line)] pt-4">
                <h3 className="font-semibold">{grade} setup</h3>
                <label className="grid w-fit gap-1 text-sm">
                  Risk budget (¢)
                  <input aria-label={`${grade} risk budget in cents`} className="ui-input w-32" type="number" min={1} required
                    value={riskBudgetCents} onChange={(event) => updateRule(grade, "riskBudgetCents", event.target.valueAsNumber || "")} />
                </label>
                <table aria-label={`${grade} setup sizing rules`} className="w-full max-w-xl table-fixed text-left text-sm">
                  <thead>
                    <tr className="text-mist">
                      {rowFields.map(({ key, label }) => <th key={key} scope="col" className="pb-1 pr-1 font-medium">{label}</th>)}
                      <th scope="col" className="w-12 pb-1 text-center font-medium">Total</th>
                      <th scope="col" className="w-11"><span className="sr-only">Remove row</span></th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((row, index) => (
                      <tr key={index}>
                        {rowFields.map(({ key, label, min }) => (
                          <td key={key} className="py-1 pr-1 sm:pr-2">
                            <input type="number" min={min} required value={row[key]} className="ui-input w-full min-w-0 px-1 sm:px-2"
                              aria-label={`${grade} row ${index + 1} ${label}`}
                              onChange={(event) => {
                                const value = Number.isNaN(event.target.valueAsNumber) ? "" : event.target.valueAsNumber;
                                updateRule(grade, "rows", rows.map((item, rowIndex) => rowIndex === index ? { ...item, [key]: value } : item));
                              }} />
                          </td>
                        ))}
                        <td className="text-center font-semibold tabular-nums text-mint">
                          {row.starter === "" || row.add === "" ? "—" : row.starter + row.add}
                        </td>
                        <td>
                          <button type="button" className="ui-button h-11 w-11 p-0 text-lg" disabled={rows.length === 1}
                            aria-label={`Remove ${grade} row ${index + 1}`}
                            onClick={() => updateRule(grade, "rows", rows.filter((_, rowIndex) => index !== rowIndex))}>×</button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <button type="button" className="ui-button min-h-11 px-3 text-sm" aria-label={`Add ${grade} stop range`}
                  onClick={() => updateRule(grade, "rows", [...rows, { maxStopCents: "", starter: "", add: 0 }])}>Add range</button>
              </section>
            );
          })}
        </fieldset>
        {error && <p role="alert" className="text-sm text-coral">{error}</p>}
        <button type="submit" className="ui-button-solid min-h-11 px-4 text-sm" disabled={saving}>
          {saving ? "Saving…" : "Save position sizing"}
        </button>
      </form>
    </Card>
  );
}
