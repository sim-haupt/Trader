BEGIN;

CREATE TYPE "OpportunityStatus" AS ENUM ('PENDING', 'EXECUTED', 'MISSED', 'AVOIDED');
CREATE TYPE "OpportunityOutcome" AS ENUM ('WIN', 'LOSS', 'BREAKEVEN');

CREATE TABLE "ExecutionOpportunity" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "accountScope" "AccountScope" NOT NULL,
  "symbol" TEXT NOT NULL,
  "identifiedAt" TIMESTAMP(3) NOT NULL,
  "status" "OpportunityStatus" NOT NULL,
  "tradeId" TEXT REFERENCES "Trade"("id") ON DELETE SET NULL ON UPDATE CASCADE,
  "skipReason" TEXT,
  "missedOutcome" "OpportunityOutcome",
  "missedMoveCents" DECIMAL(14,2),
  "fearScore" INTEGER CHECK ("fearScore" BETWEEN 1 AND 10),
  "followedPlan" BOOLEAN,
  "entryDelaySeconds" INTEGER CHECK ("entryDelaySeconds" >= 0),
  "triggerPrice" DECIMAL(18,4) CHECK ("triggerPrice" > 0),
  "notes" TEXT NOT NULL DEFAULT '',
  "screenshotType" TEXT,
  "screenshot" BYTEA
);

CREATE INDEX "ExecutionOpportunity_userId_accountScope_identifiedAt_idx"
  ON "ExecutionOpportunity"("userId", "accountScope", "identifiedAt");
CREATE INDEX "ExecutionOpportunity_tradeId_idx" ON "ExecutionOpportunity"("tradeId");

CREATE TABLE "OpportunityReasonPreset" (
  "id" TEXT PRIMARY KEY,
  "userId" TEXT NOT NULL REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "status" "OpportunityStatus" NOT NULL CHECK ("status" IN ('MISSED', 'AVOIDED')),
  "label" TEXT NOT NULL,
  "nameKey" TEXT NOT NULL
);

CREATE UNIQUE INDEX "OpportunityReasonPreset_userId_status_nameKey_key"
  ON "OpportunityReasonPreset"("userId", "status", "nameKey");

COMMIT;
