function rows(values) {
  return values.map(([maxStopCents, starter, add]) => ({ maxStopCents, starter, add }));
}

export const defaultPositionSizing = {
  A: { riskBudgetCents: 200, rows: rows([[10, 10, 10], [20, 5, 5], [40, 5, 0]]) },
  "A+": { riskBudgetCents: 300, rows: rows([[10, 15, 15], [15, 10, 10], [20, 5, 10], [30, 5, 5], [40, 5, 0]]) }
};

const dollars = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatRiskBudget(cents) {
  return dollars.format(cents / 100).replace(/\.00$/, "");
}
