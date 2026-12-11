ALTER TABLE "CrmTaskPipeline" ADD COLUMN "stageOrder" TEXT[] NOT NULL DEFAULT '{}';

UPDATE "CrmTaskPipeline"
SET "stageOrder" = ARRAY(
  SELECT stages.key
  FROM unnest(ARRAY['BACKLOG', 'TODO', 'IN_PROGRESS', 'REVIEW', 'OVERDUE', 'DONE']) AS stages(key)
  WHERE "labels" ? stages.key
);
