CREATE TABLE "CrmAutomationRule" (
  "key" TEXT PRIMARY KEY,
  "isEnabled" BOOLEAN NOT NULL DEFAULT false,
  "updatedById" TEXT,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE "CrmAutomationExecution" (
  "key" TEXT PRIMARY KEY,
  "ruleKey" TEXT NOT NULL,
  "sourceId" TEXT NOT NULL,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE INDEX "CrmAutomationExecution_ruleKey_createdAt_idx" ON "CrmAutomationExecution"("ruleKey", "createdAt");
