export const statuses = {
  PENDING: "Pending",
  EXECUTED: "Valid · Taken",
  MISSED: "Valid · Missed",
  AVOIDED: "Invalid · Avoided"
};

export const outcomes = { WIN: "Winner", LOSS: "Loser", BREAKEVEN: "Breakeven" };

export const marketClock = new Intl.DateTimeFormat("en-US", {
  timeZone: "America/New_York",
  dateStyle: "medium",
  timeStyle: "short"
});

export const trainingTarget = 90;
export const trainingWindow = 20;

function average(values) {
  const measured = values.filter((value) => value != null);
  return measured.length ? measured.reduce((sum, value) => sum + Number(value), 0) / measured.length : null;
}

function rate(count, total) {
  return total ? count / total * 100 : null;
}

export function hesitationCost({ trade, triggerPrice, entryDelaySeconds }) {
  if (!trade || triggerPrice == null || !(entryDelaySeconds > 0)) return null;
  const difference = Number(trade.entryPrice) - Number(triggerPrice);
  return Math.round((trade.side === "SHORT" ? -difference : difference) * 10000) / 10000;
}

export function measureOpportunities(opportunities) {
  const valid = opportunities.filter(({ status }) => status === "EXECUTED" || status === "MISSED");
  const executed = valid.filter(({ status }) => status === "EXECUTED");
  const missed = valid.filter(({ status }) => status === "MISSED");
  const estimates = missed.filter(({ missedMoveCents }) => missedMoveCents != null).map(({ missedMoveCents }) => Math.round(Number(missedMoveCents) * 100));
  const potentialGains = estimates.reduce((sum, estimate) => sum + Math.max(estimate, 0), 0);
  const potentialLosses = estimates.reduce((sum, estimate) => sum + Math.min(estimate, 0), 0);
  const recent = valid.slice(0, trainingWindow);
  const recentExecuted = recent.filter(({ status }) => status === "EXECUTED").length;
  const adherence = opportunities.map(({ followedPlan }) => followedPlan == null ? null : Number(followedPlan));
  const adherenceAverage = average(adherence);

  return {
    executed: executed.length,
    missed: missed.length,
    valid: valid.length,
    pending: opportunities.filter(({ status }) => status === "PENDING").length,
    avoided: opportunities.filter(({ status }) => status === "AVOIDED").length,
    executionRate: rate(executed.length, valid.length),
    missedRate: rate(missed.length, valid.length),
    recentExecutionRate: rate(recentExecuted, recent.length),
    hesitationRate: rate(missed.filter(({ skipReason }) => skipReason === "FEAR").length, valid.length),
    averageDelay: average(executed.map(({ entryDelaySeconds }) => entryDelaySeconds)),
    averageCost: average(executed.map(hesitationCost)),
    averageFear: average(opportunities.map(({ fearScore }) => fearScore)),
    adherence: adherenceAverage == null ? null : adherenceAverage * 100,
    estimatedCount: estimates.length,
    potentialGains: estimates.length ? potentialGains / 100 : null,
    potentialLosses: estimates.length ? potentialLosses / 100 : null,
    potentialNet: estimates.length ? (potentialGains + potentialLosses) / 100 : null,
    winners: missed.filter(({ missedOutcome }) => missedOutcome === "WIN").length,
    losers: missed.filter(({ missedOutcome }) => missedOutcome === "LOSS").length,
    breakeven: missed.filter(({ missedOutcome }) => missedOutcome === "BREAKEVEN").length,
    unknown: missed.filter(({ missedOutcome }) => !missedOutcome).length
  };
}
