import assert from "node:assert/strict";
import { measureOpportunities } from "../frontend/src/components/executionPsychology/metrics.js";
import { groupByTradingDay, performancePeriods, performanceRows } from "../frontend/src/components/executionPsychology/performance.js";

const monday = "2026-12-07T15:00:00.000Z";
const sunday = "2026-12-07T04:30:00.000Z"; // Sunday evening in New York
const trades = [
  { id: "one", entryDate: monday },
  { id: "two", entryDate: monday },
  { id: "three", entryDate: "2026-12-06T15:00:00.000Z" }, // Earlier on the first trading day
  { id: "old", entryDate: "2026-12-06T04:30:00.000Z" } // Saturday in New York
];
const annotations = { status: "EXECUTED", identifiedAt: sunday, trade: { id: "one" } };
const logs = [
  { ...annotations, id: "newer", entryDelaySeconds: 2 },
  { ...annotations, id: "duplicate", entryDelaySeconds: 9 },
  { id: "unlinked", status: "EXECUTED", identifiedAt: monday },
  { id: "miss", status: "MISSED", identifiedAt: monday },
  { id: "pending", status: "PENDING", identifiedAt: monday },
  { id: "avoided", status: "AVOIDED", identifiedAt: monday }
];

const { startDay, rows } = performanceRows(logs, trades);
assert.equal(startDay, "2026-12-06");
const total = measureOpportunities(rows);
assert.equal(total.executed, 3);
assert.equal(total.missed, 1);
assert.equal(total.executionRate, 75);
assert.equal(total.missedRate, 25);
assert.equal(total.averageDelay, 2);
const byDay = groupByTradingDay(rows);
const [current, previous] = performancePeriods(byDay, "2026-12-07", "weekly", 2);
assert.equal(current.executed, 2);
assert.equal(current.missed, 1);
assert.equal(previous.executed, 1);
assert.equal(previous.missedRate, 0);
assert.equal(measureOpportunities(performanceRows(logs, []).rows).missedRate, 100);
assert.deepEqual(performanceRows([], trades), { startDay: null, rows: [] });
console.log("Execution history counts and ET period boundaries passed.");
