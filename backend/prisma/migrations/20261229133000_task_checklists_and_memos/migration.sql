CREATE TABLE "CrmTaskChecklistItem" (
  "id" TEXT NOT NULL,
  "taskId" TEXT NOT NULL,
  "title" TEXT NOT NULL,
  "comment" TEXT NOT NULL DEFAULT '',
  "completed" BOOLEAN NOT NULL DEFAULT false,
  "position" INTEGER NOT NULL DEFAULT 0,
  "completedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CrmTaskChecklistItem_pkey" PRIMARY KEY ("id")
);

INSERT INTO "CrmTaskChecklistItem" ("id", "taskId", "title", "comment", "completed", "position", "completedAt", "createdAt", "updatedAt")
SELECT "id", "parentId", "title", COALESCE("description", ''), "status" = 'DONE', "position",
  CASE WHEN "status" = 'DONE' THEN COALESCE("completedAt", "updatedAt") ELSE NULL END,
  "createdAt", "updatedAt"
FROM "Task" WHERE "parentId" IS NOT NULL AND "status" <> 'CANCELLED';

-- Keep the original records for audit, but retire the legacy task hierarchy from active work.
UPDATE "Task" SET "parentId" = NULL, "status" = 'CANCELLED'
WHERE "parentId" IS NOT NULL AND "status" <> 'CANCELLED';

UPDATE "Task" AS parent SET "progress" = aggregate.progress
FROM (
  SELECT "taskId", (ROUND(100.0 * COUNT(*) FILTER (WHERE "completed") / COUNT(*)))::int AS progress
  FROM "CrmTaskChecklistItem" GROUP BY "taskId"
) AS aggregate
WHERE parent.id = aggregate."taskId";

CREATE TABLE "CrmTaskMemo" (
  "taskId" TEXT NOT NULL,
  "executorId" TEXT NOT NULL,
  "requestKey" TEXT NOT NULL,
  "requestHash" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING_APPROVAL',
  "rejectionReason" TEXT NOT NULL DEFAULT '',
  "version" INTEGER NOT NULL DEFAULT 1,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CrmTaskMemo_pkey" PRIMARY KEY ("taskId"),
  CONSTRAINT "CrmTaskMemo_requestKey_key" UNIQUE ("requestKey")
);

CREATE TABLE "CrmTaskMemoApproval" (
  "id" TEXT NOT NULL,
  "memoId" TEXT NOT NULL,
  "approverId" TEXT NOT NULL,
  "status" TEXT NOT NULL DEFAULT 'PENDING',
  "comment" TEXT NOT NULL DEFAULT '',
  "respondedAt" TIMESTAMP(3),
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "CrmTaskMemoApproval_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CrmTaskMemoApproval_memoId_approverId_key" UNIQUE ("memoId", "approverId")
);

CREATE INDEX "CrmTaskChecklistItem_taskId_position_id_idx" ON "CrmTaskChecklistItem"("taskId", "position", "id");
CREATE INDEX "CrmTaskMemoApproval_approverId_status_idx" ON "CrmTaskMemoApproval"("approverId", "status");

ALTER TABLE "CrmTaskChecklistItem" ADD CONSTRAINT "CrmTaskChecklistItem_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CrmTaskMemo" ADD CONSTRAINT "CrmTaskMemo_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CrmTaskMemo" ADD CONSTRAINT "CrmTaskMemo_executorId_fkey" FOREIGN KEY ("executorId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "CrmTaskMemoApproval" ADD CONSTRAINT "CrmTaskMemoApproval_memoId_fkey" FOREIGN KEY ("memoId") REFERENCES "CrmTaskMemo"("taskId") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "CrmTaskMemoApproval" ADD CONSTRAINT "CrmTaskMemoApproval_approverId_fkey" FOREIGN KEY ("approverId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
