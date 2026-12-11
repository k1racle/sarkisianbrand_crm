ALTER TABLE "CrmTaskPipeline" ADD COLUMN "sortOrder" INTEGER NOT NULL DEFAULT 0;

WITH ordered AS (
  SELECT id, ROW_NUMBER() OVER (ORDER BY "createdAt", id) - 1 AS position
  FROM "CrmTaskPipeline"
)
UPDATE "CrmTaskPipeline" AS pipeline
SET "sortOrder" = ordered.position
FROM ordered
WHERE ordered.id = pipeline.id;

CREATE INDEX "CrmTaskPipeline_sortOrder_idx" ON "CrmTaskPipeline"("sortOrder");
