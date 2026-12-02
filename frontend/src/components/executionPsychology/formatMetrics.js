const percent = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, style: "percent" });
const number = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const priceDifference = new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", minimumFractionDigits: 2, maximumFractionDigits: 4, signDisplay: "exceptZero"
});
const cents = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2, signDisplay: "exceptZero" });
const dollars = new Intl.NumberFormat("en-US", {
  style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 4
});
export const missingValue = "—";

export function showPercent(value) {
  return value == null ? missingValue : percent.format(value / 100);
}

export function showNumber(value, unit = "") {
  return value == null ? missingValue : `${number.format(value)}${unit}`;
}

export function showCost(value) {
  return value == null ? missingValue : `${priceDifference.format(value)} / share`;
}

export function showCentsPerShare(value) {
  if (value == null) return missingValue;
  return Math.abs(value) >= 100 ? `${dollars.format(Number(value) / 100)}/share` : `${cents.format(value)}¢/share`;
}
